import { beforeAll, describe, expect, it, vi } from "vitest";
import { newId, newToken } from "../random";
import { createSupabaseWorkshop } from "../workshop-supabase";
import { createTestDb, type Who } from "./test-db";
import { testClient } from "./workshop-test-client";

/* Real routes and the real schema on PGlite. Only the HTTP hop to Supabase is replaced. */

const { db, run, addUser } = await createTestDb();
const server: Who = { role: "service_role" };
vi.mock("@supabase/supabase-js", () => ({ createClient: () => testClient(run, server) }));
vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "publishable");
vi.stubEnv("SUPABASE_SECRET_KEY", "secret");
const demoRequests = await import("@/app/api/demo-requests/route");
const sites = await import("@/app/api/makers/[slug]/site/route");

const [userA, userB, owner] = [newId(), newId(), newId()];
const asUser = (user: string): Who => ({ role: "authenticated", user });
const workshop = (user: string) => createSupabaseWorkshop(async () => testClient(run, asUser(user)));
const denied = /permission denied/;
let makerA = "";
let makerB = "";

beforeAll(async () => {
  makerA = await addUser(userA);
  makerB = await addUser(userB);
  await addUser(owner);
  await db.query("insert into public.site_owners (user_id) values ($1)", [owner]);
  await run(server, "update public.makers set slug = 'usta-a' where id = $1", [makerA]);
  await run(server, "update public.makers set slug = 'usta-b' where id = $1", [makerB]);
});

const remnant = { material: "hdf", a: 500, b: 300, qty: 1, note: "" } as const;
const event = { kind: "delivery", date: "2027-01-10", time: null, orderId: null, title: "Yetkazish", note: "", done: false } as const;
const site = { headline: "A usta", about: "", accent: "#2b59e0", logo: null, samples: [], workHours: "", telegram: "" };

describe("one maker and another", () => {
  it("never sees, changes or deletes the other's rows", async () => {
    const mine = await workshop(userA).saveRemnant(remnant);
    const day = await workshop(userA).saveEvent(event);
    const b = workshop(userB);
    expect(await b.listRemnants()).toEqual([]);
    expect(await b.listEvents("2027-01-01", "2027-12-31")).toEqual([]);
    await expect(b.saveRemnant({ ...remnant, id: mine.id, qty: 9 })).rejects.toMatchObject({ code: "not-found" });
    await b.deleteRemnant(mine.id);
    await b.deleteEvent(day.id);
    expect(await workshop(userA).listRemnants()).toEqual([mine]);
    expect(await workshop(userA).listEvents("2027-01-10", "2027-01-10")).toEqual([day]);
  });

  it("cannot write a row in the other's name", async () => {
    const sql = "insert into public.remnants (maker_id, material, a, b, qty) values ($1, 'hdf', 1, 1, 1)";
    await expect(run(asUser(userA), sql, [makerB])).rejects.toThrow(denied);
    await expect(run(asUser(userA), "update public.remnants set maker_id = $1", [makerB])).rejects.toThrow(denied);
  });

  it("cannot tie an event to the other's order", async () => {
    const orderOf = async (maker: string) => {
      const id = newId();
      await run(server, "select public.create_order($1,$2,$3,'f',$4,'{}','{}','{}','{}','{}','[]',true)", [id, maker, newId(), newToken()]);
      return id;
    };
    const [own, other] = [await orderOf(makerA), await orderOf(makerB)];
    expect((await workshop(userA).saveEvent({ ...event, orderId: own })).orderId).toBe(own);
    await expect(workshop(userA).saveEvent({ ...event, orderId: other })).rejects.toMatchObject({ code: "invalid" });
    await expect(workshop(userA).saveEvent({ ...event, orderId: "x" })).rejects.toMatchObject({ code: "invalid" });
  });

  it("gives nothing to visitors and to accounts without a maker", async () => {
    for (const table of ["remnants", "calendar_events", "maker_sites", "demo_requests", "site_owners"])
      await expect(run({ role: "anon" }, `select * from public.${table}`), table).rejects.toThrow(denied);
    const stranger = workshop(newId());
    expect(await stranger.listRemnants()).toEqual([]);
    await expect(stranger.saveRemnant(remnant)).rejects.toBeInstanceOf(Error);
  });
});

let ip = 0;
const headers = () => ({ "Content-Type": "application/json", "x-forwarded-for": `10.1.0.${ip}` });
const send = (body: unknown) =>
  demoRequests.POST(new Request("http://localhost/api/demo-requests", { method: "POST", headers: headers(), body: JSON.stringify(body) }));
const request = { name: "Akmal", phone: "901234567", city: "Toshkent", note: "Oshxona yasayman" };

describe("demo requests", () => {
  it("are saved once and shown only to the site owner", async () => {
    ip++;
    expect((await send(request)).status).toBe(201);
    expect((await send(request)).status).toBe(201);
    const list = await workshop(owner).listDemoRequests();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ phone: "+998901234567", status: "new" });
    expect(await workshop(userA).listDemoRequests()).toEqual([]);
    await expect(workshop(userA).setDemoRequestStatus(list[0]!.id, "closed")).rejects.toMatchObject({ code: "not-found" });
    await workshop(owner).setDemoRequestStatus(list[0]!.id, "called");
    expect((await workshop(owner).listDemoRequests())[0]!.status).toBe("called");
    await expect(run(asUser(owner), "update public.demo_requests set phone = '+998900000000'")).rejects.toThrow(denied);
  });

  it("are refused when wrong or too many", async () => {
    ip++;
    const answer = await send({ ...request, phone: "123" });
    expect(answer.status).toBe(400);
    expect(((await answer.json()) as { error: { message: string } }).error.message).toMatch(/Telefon/);
    const statuses = [];
    for (let i = 0; i < 5; i++) statuses.push((await send({})).status);
    expect(statuses).toEqual([400, 400, 400, 400, 429]);
  });
});

describe("site owner's list of makers", () => {
  it("has names only, and only for the owner", async () => {
    const list = await workshop(owner).listMakers();
    expect(list.map((maker) => maker.slug)).toEqual(expect.arrayContaining(["usta-a", "usta-b"]));
    expect(Object.keys(list[0]!).sort()).toEqual(["city", "createdAt", "id", "name", "slug"]);
    expect(await workshop(userA).listMakers()).toEqual([]);
  });
});

describe("GET /api/makers/[slug]/site", () => {
  const get = async (slug: string) => {
    ip++;
    const answer = await sites.GET(new Request("http://localhost/api", { headers: headers() }), { params: Promise.resolve({ slug }) });
    return { status: answer.status, body: (await answer.json()) as unknown };
  };

  it("shows a maker's own shop, null without one, 404 for an unknown maker", async () => {
    await workshop(userA).saveSite(site);
    expect(await get("usta-a")).toEqual({ status: 200, body: site });
    expect(await get("usta-b")).toEqual({ status: 200, body: null });
    expect((await get("yoq-usta")).status).toBe(404);
  });
});
