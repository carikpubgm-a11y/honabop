import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Order, PublicMaker, PublicOrder, PublicQuote } from "@/lib/contracts";
import { samplePriceList } from "@/lib/engine";
import { newId } from "../random";
import { draft } from "../test-helpers";
import { createTestDb, type Row, type Who } from "./test-db";

/*
 * The real route handlers and the real schema. Only the HTTP hop to Supabase is
 * replaced: a small stand-in for supabase-js runs the same queries on PGlite.
 */

const { db, run, addUser } = await createTestDb();
const photos = new Map<string, Buffer>();
const identifier = (name: string) => `"${name.replaceAll('"', "")}"`;

function fakeClient(_url: string, key: string, options?: { global?: { headers?: { Authorization?: string } } }) {
  const bearer = options?.global?.headers?.Authorization?.replace("Bearer ", "");
  const who: Who = bearer ? { role: "authenticated", user: bearer } : { role: key === "secret" ? "service_role" : "anon" };

  const answer = async (sql: string, params: unknown[]) => {
    try {
      const rows = await run(who, sql, params);
      return { data: rows[0] ?? null, error: null };
    } catch (error) {
      return { data: null, error: error as { code?: string } };
    }
  };

  const from = (table: string) => {
    const where: string[] = [];
    const params: unknown[] = [];
    let head = `select * from public.${identifier(table)}`;
    const query = {
      select: () => query,
      match(by: Row) {
        for (const [column, value] of Object.entries(by)) query.eq(column, value);
        return query;
      },
      eq(column: string, value: unknown) {
        where.push(`${identifier(column)} = $${params.push(value)}`);
        return query;
      },
      in(column: string, values: unknown[]) {
        where.push(`${identifier(column)} = any($${params.push(values)})`);
        return query;
      },
      update(patch: Row) {
        const sets = Object.entries(patch).map(([column, value]) => `${identifier(column)} = $${params.push(value)}`);
        head = `update public.${identifier(table)} set ${sets.join(", ")}`;
        return query;
      },
      maybeSingle: () =>
        answer(`${head} where ${where.join(" and ")}${head.startsWith("update") ? " returning *" : ""}`, params),
    };
    return query;
  };

  const rpc = (name: string, args: Row) => {
    const list = Object.keys(args).map((arg, i) => `${identifier(arg)} => $${i + 1}`);
    const result = answer(`select * from public.${identifier(name)}(${list.join(", ")})`, Object.values(args));
    // PostgREST returns a scalar for scalar functions.
    const scalar = result.then(({ data, error }) => ({ data: data ? Object.values(data)[0] : null, error }));
    return Object.assign(scalar, { single: () => result });
  };

  const storage = {
    from: () => ({
      upload: async (path: string, bytes: Buffer) => (photos.set(path, bytes), { error: null }),
      remove: async (paths: string[]) => paths.forEach((path) => photos.delete(path)),
    }),
  };
  return { from, rpc, storage };
}

vi.mock("@supabase/supabase-js", () => ({ createClient: fakeClient }));
vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "publishable");
vi.stubEnv("SUPABASE_SECRET_KEY", "secret");

const orders = await import("@/app/api/orders/route");
const measurement = await import("@/app/api/orders/[id]/measurement/route");
const makers = await import("@/app/api/makers/[slug]/route");
const quotes = await import("@/app/api/makers/[slug]/quotes/route");
const track = await import("@/app/api/track/[token]/route");

const userA = newId();
const userB = newId();
const server: Who = { role: "service_role" };
let ip = 0;

beforeAll(async () => {
  await addUser(userA);
  await addUser(userB);
  await run(server, "update public.makers set slug = 'usta-a', phone = '+998935554433' where user_id = $1", [userA]);
});
beforeEach(() => {
  ip += 1;
  photos.clear();
});

const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("http://localhost/api", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": `10.0.0.${ip}`, ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
const get = () => new Request("http://localhost/api", { headers: { "x-forwarded-for": `10.0.0.${ip}` } });
const with_ = <T extends object>(params: T) => ({ params: Promise.resolve(params) });

const forA = (change = {}) => draft({ makerSlug: "usta-a", ...change });
const place = async (body: unknown) => {
  const response = await orders.POST(post(body));
  return { status: response.status, body: (await response.json()) as PublicOrder & { error?: { code: string; message: string } } };
};
const orderCount = async () => Number((await run(server, "select count(*) as n from public.orders"))[0]!.n);

const png = (size = 100) => {
  const bytes = Buffer.alloc(size);
  Buffer.from("\x89PNG\r\n\x1a\n", "latin1").copy(bytes);
  return { id: "1", type: "image/png" as const, url: `data:image/png;base64,${bytes.toString("base64")}` };
};

describe("POST /api/orders", () => {
  it("saves an order, prices it on the server and shows it by token", async () => {
    const { status, body } = await place({ ...forA(), quote: { total: 1 }, siteMeasured: true, status: "installed" });
    expect(status).toBe(201);
    expect(body.status).toBe("new");
    expect(body.quote.total).toBeGreaterThan(1000);
    expect(body).not.toHaveProperty("makerId");
    expect(Object.keys(body.quote).sort()).toEqual(["isSample", "leadDays", "selection", "total"]);

    const seen = await track.GET(get(), with_({ token: body.token }));
    expect(((await seen.json()) as PublicOrder).number).toBe(body.number);
    expect(seen.headers.get("cache-control")).toBe("no-store");
  });

  it("returns the first order for a repeated key", async () => {
    const same = forA({ images: [png()] });
    const first = await place(same);
    const count = await orderCount();
    const second = await place(same);
    expect(second.body.id).toBe(first.body.id);
    expect(await orderCount()).toBe(count);
    expect(photos.size).toBe(1);
  });

  it("answers 409 when the key was used for another order, and keeps no photo of it", async () => {
    const first = forA();
    await place(first);
    const count = await orderCount();
    const other = { ...first, images: [png()], customer: { ...first.customer, name: "Boshqa Mijoz" } };
    const answer = await place(other);
    expect([answer.status, answer.body.error?.code]).toEqual([409, "conflict"]);
    expect(await orderCount()).toBe(count);
    expect(photos.size).toBe(0);
  });

  it("answers 409 when the total is not the one the customer saw", async () => {
    const count = await orderCount();
    const answer = await place(forA({ expectedTotal: 1, images: [png()] }));
    expect([answer.status, answer.body.error?.code]).toEqual([409, "price-changed"]);
    expect(await orderCount()).toBe(count);
    expect(photos.size).toBe(0);
  });

  it.each([
    ["not JSON", "{oops"],
    ["empty object", {}],
    ["bad phone", { ...forA(), customer: { ...forA().customer, phone: "call me" } }],
    ["does not fit", { ...forA(), spec: { ...forA().spec, width: 2700 } }],
    ["the open sample maker", draft()],
    ["wrong file inside", forA({ images: [{ ...png(), url: `data:image/png;base64,${btoa("<script>")}` }] })],
    ["photo from another site", forA({ images: [{ ...png(), url: "https://evil.example/x.png" }] })],
    ["photo too big", forA({ images: [png(600_001)] })],
    ["body too big", { ...forA(), junk: "x".repeat(2_600_000) }],
  ])("rejects %s and saves nothing", async (_name, body) => {
    const count = await orderCount();
    const answer = await place(body);
    expect(answer.status).toBe(400);
    expect(answer.body.error?.code).toBe("invalid");
    expect(await orderCount()).toBe(count);
    expect(photos.size).toBe(0);
  });

  it("answers 404 for an unknown maker", async () => {
    expect((await place(draft({ makerSlug: "yoq-usta" }))).status).toBe(404);
  });

  it("limits the number of requests per address", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) statuses.push((await place({})).status);
    expect(statuses.slice(0, 10).every((s) => s === 400)).toBe(true);
    expect(statuses[10]).toBe(429);
  });

  it("never logs customer data", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    // Postgres will quote the whole failing row, phone number included.
    await db.exec("alter table public.orders add constraint broken check (number < 0) not valid");
    const answer = await place(forA({ images: [png()] }));
    await db.exec("alter table public.orders drop constraint broken");
    expect(answer.status).toBe(503);
    expect(photos.size).toBe(0);
    expect(log).toHaveBeenCalled();
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/998|Test Mijoz|Chilonzor/);
    expect(JSON.stringify(answer.body)).not.toMatch(/998|Test Mijoz|constraint/);
    log.mockRestore();
  });
});

describe("GET /api/makers/[slug]", () => {
  it("returns the maker without phone and owner", async () => {
    const response = await makers.GET(get(), with_({ slug: "usta-a" }));
    const maker = (await response.json()) as PublicMaker;
    expect(maker.slug).toBe("usta-a");
    expect(Object.keys(maker).sort()).toEqual(["city", "id", "name", "slug"]);
  });
  it.each(["yoq-usta", "../x", "%27"])("answers 404 for %s", async (slug) => {
    expect((await makers.GET(get(), with_({ slug }))).status).toBe(404);
  });
});

describe("POST /api/makers/[slug]/quotes", () => {
  const ask = async (spec: unknown, slug = "usta-a") => {
    const response = await quotes.POST(post(spec), with_({ slug }));
    return { status: response.status, body: (await response.json()) as PublicQuote[] & { error?: { code: string; message: string } } };
  };

  it("gives nine totals and nothing about costs", async () => {
    const { status, body } = await ask(draft().spec);
    expect(status).toBe(200);
    expect(body).toHaveLength(9);
    for (const quote of body) expect(Object.keys(quote).sort()).toEqual(["isSample", "leadDays", "selection", "total"]);
    expect(body[3]!.total).toBe(draft().expectedTotal);
  });
  it("refuses nonsense", async () => {
    expect((await ask({})).status).toBe(400);
    expect((await ask("{oops")).status).toBe(400);
    expect((await ask({ ...draft().spec, width: 1e9 })).status).toBe(400);
    expect((await ask(draft().spec, "yoq-usta")).status).toBe(404);
  });
  it("explains when the saved prices cannot be read", async () => {
    const list = samplePriceList();
    // Passes the database check, but there is no such day.
    const damaged = { ...list, rail: { ...list.rail, updatedAt: "2026-02-31" } };
    await run(server, "update public.makers set price_list = $1 where user_id = $2", [damaged, userA]);
    const answers = [await ask(draft().spec), await place(forA())];
    const page = await makers.GET(get(), with_({ slug: "usta-a" }));
    await run(server, "update public.makers set price_list = null where user_id = $1", [userA]);
    for (const { status, body } of answers) {
      expect(status).toBe(400);
      expect(body.error?.message).toMatch(/narxlar roʻyxatida xato/);
    }
    expect(page.status).toBe(200);
  });
});

describe("GET /api/track/[token]", () => {
  it.each(["x", "a".repeat(32)])("answers 404 for a wrong token", async (token) => {
    expect((await track.GET(get(), with_({ token }))).status).toBe(404);
  });
});

describe("POST /api/orders/[id]/measurement", () => {
  const wall = () => forA({ room: { ...draft().room, mount: "wall-to-wall" as const } });
  const save = async (id: string, body: unknown, user?: string) => {
    const response = await measurement.POST(post(body, user ? { Authorization: `Bearer ${user}` } : {}), with_({ id }));
    return { status: response.status, body: (await response.json()) as Order };
  };

  it("lets only the owner save it, and rebuilds the wardrobe", async () => {
    const { body: order } = await place(wall());
    expect(order.siteMeasured).toBe(false);
    const change = { room: { ...order.room, widths: [1700, 1705, 1701] }, spec: { ...order.spec, width: 1700 } };

    expect((await save(order.id, change)).status).toBe(401);
    expect((await save(order.id, change, userB)).status).toBe(404);
    expect((await save(order.id, { ...change, spec: order.spec }, userA)).status).toBe(400);
    const saved = await save(order.id, change, userA);
    expect(saved.status).toBe(200);
    expect(saved.body.siteMeasured).toBe(true);
    expect(saved.body.spec.width).toBe(1700);
  });

  it("counts the changes itself, by the same rule as the demo", async () => {
    const { body: placed } = await place(wall());
    const to = async (width: number, more = {}) =>
      (await save(placed.id, { room: placed.room, spec: { ...placed.spec, width }, ...more }, userA)).body.revision;
    const { width } = placed.spec;
    expect(await to(width - 10)).toBe(0);
    expect(await to(width - 10)).toBe(0);
    expect(await to(width - 20, { revision: 40 })).toBe(1);
    expect(await to(width - 30)).toBe(2);

    const { body: standing } = await place(forA());
    const change = { room: standing.room, spec: { ...standing.spec, width: standing.spec.width - 100 } };
    expect((await save(standing.id, change, userA)).body.revision).toBe(1);
  });

  it("gives two windows two numbers", async () => {
    const { body: order } = await place(forA());
    const change = (less: number) => ({ room: order.room, spec: { ...order.spec, width: order.spec.width - less } });
    const saved = await Promise.all([save(order.id, change(100), userA), save(order.id, change(200), userA)]);
    expect(saved.map(({ body }) => body.revision).sort()).toEqual([1, 2]);
  });

  it("knows nothing about an order from before it was counted", async () => {
    const { body: order } = await place(forA());
    await run(server, "update public.orders set revision = null where id = $1", [order.id]);
    const saved = await save(order.id, { room: order.room, spec: { ...order.spec, width: order.spec.width - 100 } }, userA);
    expect(saved.status).toBe(200);
    expect(saved.body).not.toHaveProperty("revision");
  });
});
