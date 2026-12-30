import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { DEFAULT_HARDWARE_RULES, priceListSchema } from "@/lib/contracts";
import { samplePriceList } from "@/lib/engine";
import { orderRowSchema, rowToOrder } from "../rows";
import { newId, newToken } from "../random";
import { draft } from "../test-helpers";
import { createTestDb, type Who } from "./test-db";

const { db, run, addUser } = await createTestDb();
const userA = newId();
const userB = newId();
const asA: Who = { role: "authenticated", user: userA };
const asB: Who = { role: "authenticated", user: userB };
const anon: Who = { role: "anon" };
const server: Who = { role: "service_role" };
let makerA = "";
let makerB = "";
let orderA = "";
let orderB = "";

async function createOrder(maker: string, key = newId(), measured = true) {
  const d = draft();
  const [row] = await run(server, "select * from public.create_order($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)", [
    newId(), maker, key, "f", newToken(), d.room, d.spec, d.selection,
    { selection: d.selection, lines: [], total: 0, leadDays: 1, sheetCount: 1, isSample: true },
    d.customer, [], measured,
  ]);
  return row!;
}

beforeAll(async () => {
  makerA = await addUser(userA);
  makerB = await addUser(userB);
  orderA = (await createOrder(makerA)).id as string;
  orderB = (await createOrder(makerB)).id as string;
});

describe("anon", () => {
  it.each(["makers", "orders", "rate_limits"])("cannot read %s", async (table) => {
    await expect(run(anon, `select * from public.${table}`)).rejects.toThrow(/permission denied/);
  });
  it("cannot write or call any of our functions", async () => {
    await expect(run(anon, "update public.orders set status = 'cut'")).rejects.toThrow(/permission denied/);
    await expect(run(anon, "insert into public.makers (slug, name) values ('hack', 'Hack')")).rejects.toThrow(/permission denied/);
    await expect(run(anon, "select public.set_order_status($1, 'accepted')", [orderA])).rejects.toThrow(/permission denied/);
    await expect(run(anon, "select public.hit_rate_limit('x', 1, 1)")).rejects.toThrow(/permission denied/);
  });
});

describe("maker A", () => {
  it("reads only their own orders and profile", async () => {
    expect((await run(asA, "select id from public.orders")).map((r) => r.id)).toEqual([orderA]);
    expect(await run(asA, "select id from public.orders where id = $1", [orderB])).toEqual([]);
    expect((await run(asA, "select id from public.makers")).map((r) => r.id)).toEqual([makerA]);
  });

  it("cannot change maker B's orders", async () => {
    await expect(run(asA, "select public.set_order_status($1, 'accepted')", [orderB])).rejects.toThrow(/not found/);
    await expect(run(asA, "update public.orders set status = 'accepted' where id = $1", [orderB])).rejects.toThrow(/permission denied/);
    await expect(run(asA, "delete from public.orders where id = $1", [orderB])).rejects.toThrow(/permission denied/);
    const [b] = await run(server, "select status from public.orders where id = $1", [orderB]);
    expect(b!.status).toBe("new");
  });

  it("cannot rewrite the price of even their own order", async () => {
    await expect(run(asA, "update public.orders set quote = '{}' where id = $1", [orderA])).rejects.toThrow(/permission denied/);
  });

  it("cannot say how often their order changed", async () => {
    await expect(run(asA, "update public.orders set revision = 0 where id = $1", [orderA])).rejects.toThrow(/permission denied/);
    expect(await run(server, "select revision from public.orders where id = $1", [orderA])).toEqual([{ revision: 0 }]);
  });

  it("edits only their own profile, and never its owner or order counter", async () => {
    expect(await run(asA, "update public.makers set name = 'Akmal' where id = $1 returning id", [makerA])).toHaveLength(1);
    expect(await run(asA, "update public.makers set name = 'Hack' where id = $1 returning id", [makerB])).toEqual([]);
    await expect(run(asA, "update public.makers set user_id = $1", [userB])).rejects.toThrow(/permission denied/);
    await expect(run(asA, "update public.makers set last_order_no = 0")).rejects.toThrow(/permission denied/);
  });

  it("cannot store a price list the app would fail to read", async () => {
    const save = (list: unknown) => run(asA, "update public.makers set price_list = $1 where id = $2 returning id", [list, makerA]);
    const good = samplePriceList();
    expect(await save({ ...good, confirmed: true, rail: { amount: 1, updatedAt: "2026-12-30", supplier: "Bozor" } })).toHaveLength(1);
    const { rail: _rail, ...withoutRail } = good;
    const bad: unknown[] = [
      {}, [], 5, withoutRail,
      { ...good, laborPercent: 301 }, { ...good, laborPercent: "40" }, { ...good, confirmed: "yes" },
      ...[-1, 1.5, "5", 2e9, null].map((amount) => ({ ...good, rail: { ...good.rail, amount } })),
      { ...good, rail: { ...good.rail, updatedAt: "yesterday" } },
      { ...good, materials: { ...good.materials, mirror: undefined } },
    ];
    for (const list of bad) {
      expect(priceListSchema.safeParse(list).success).toBe(false);
      await expect(save(list), JSON.stringify(list).slice(-60)).rejects.toThrow(/check constraint/);
    }
  });

  it("cannot forge orders or reset the rate limiter", async () => {
    await expect(createOrderAs(asA)).rejects.toThrow(/permission denied/);
    await expect(run(asA, "delete from public.rate_limits")).rejects.toThrow(/permission denied/);
  });

  it("sees photos of their own orders only", async () => {
    await db.query("insert into storage.objects (bucket_id, name) values ('order-photos', $1), ('order-photos', $2)", [
      `${makerA}/${orderA}/1.jpg`,
      `${makerB}/${orderB}/1.jpg`,
    ]);
    expect((await run(asA, "select name from storage.objects")).map((r) => r.name)).toEqual([`${makerA}/${orderA}/1.jpg`]);
    expect(await run(anon, "select name from storage.objects")).toEqual([]);
  });
});

const createOrderAs = (who: Who) =>
  run(who, "select public.create_order($1,$2,$3,'f',$4,'{}','{}','{}','{}','{}','[]',true)", [newId(), makerA, newId(), newToken()]);

describe("a signed-in user without a maker profile", () => {
  it("sees nothing", async () => {
    const stranger: Who = { role: "authenticated", user: newId() };
    expect(await run(stranger, "select id from public.orders")).toEqual([]);
    expect(await run(stranger, "select id from public.makers")).toEqual([]);
  });
});

describe("set_order_status", () => {
  it("follows the same rules as the app", async () => {
    const move = (id: string, status: string) =>
      run(asB, "select * from public.set_order_status($1, $2)", [id, status]).then((rows) => rowToOrder(orderRowSchema.parse(rows[0])));
    await expect(move(orderB, "cut")).rejects.toThrow(/not allowed/);
    await expect(move(orderB, "nonsense")).rejects.toThrow(/not allowed/);
    expect((await move(orderB, "accepted")).history.map((h) => h.status)).toEqual(["new", "accepted"]);
    expect((await move(orderB, "cut")).status).toBe("cut");
    expect((await move(orderB, "accepted")).history.map((h) => h.status)).toEqual(["new", "accepted"]);

    const unmeasured = (await createOrder(makerB, newId(), false)).id as string;
    await move(unmeasured, "accepted");
    await expect(move(unmeasured, "cut")).rejects.toThrow(/not allowed/);
  });
});

describe("the rules an order is cut by", () => {
  const move = (id: string, status: string) => run(asA, "select * from public.set_order_status($1, $2)", [id, status]).then((rows) => rowToOrder(orderRowSchema.parse(rows[0])));

  it("are copied by the database, stay when the maker changes them, and go when it is taken back", async () => {
    const id = (await createOrder(makerA)).id as string;
    const save = (rules: unknown) => run(asA, "update public.makers set hardware_rules = $1 where id = $2", [rules, makerA]);
    const later = { ...DEFAULT_HARDWARE_RULES, nails: { stepMm: 60, endMm: 20 }, confirmed: true };
    expect(await move(id, "accepted")).not.toHaveProperty("cutRules");
    // Never saved any: the defaults of the app, word for word.
    expect((await move(id, "cut")).cutRules).toEqual(DEFAULT_HARDWARE_RULES);
    await save(later);
    expect((await move(id, "assembled")).cutRules).toEqual(DEFAULT_HARDWARE_RULES);
    await move(id, "cut");
    expect(await move(id, "accepted")).not.toHaveProperty("cutRules");
    expect((await move(id, "cut")).cutRules).toEqual(later);
    await save(null);
  });

  it("cannot be written by a browser", async () => {
    await expect(run(asA, "update public.orders set cut_rules = '{}' where id = $1", [orderA])).rejects.toThrow(/permission denied/);
    await expect(run(asA, "select public.default_hardware_rules()")).rejects.toThrow(/permission denied/);
  });

  it("do not hide the order when they cannot be read", async () => {
    const [row] = await run(server, "select * from public.orders where id = $1", [orderA]);
    expect(rowToOrder(orderRowSchema.parse({ ...row, cut_rules: { nonsense: 1 } }))).not.toHaveProperty("cutRules");
  });
});

describe("create_order", () => {
  it("numbers orders per maker and honours the idempotency key", async () => {
    const key = newId();
    const first = await createOrder(makerA, key);
    const again = await createOrder(makerA, key);
    expect(again.id).toBe(first.id);
    const next = await createOrder(makerA);
    expect(next.number).toBe((first.number as number) + 1);
  });
  it("refuses the open sample maker", async () => {
    const [sample] = await run(server, "select id from public.makers where slug = 'namuna-usta'");
    await expect(createOrder(sample!.id as string)).rejects.toThrow(/maker not found/);
  });
});

describe("hit_rate_limit", () => {
  it("stops after the limit, separately for each key", async () => {
    const hit = async (key: string) => (await run(server, "select public.hit_rate_limit($1, 2, 3600) as ok", [key]))[0]!.ok;
    expect([await hit("a"), await hit("a"), await hit("a"), await hit("b")]).toEqual([true, true, false, true]);
  });
});

describe("orders placed before changes were counted", () => {
  it("keep an empty number when the column arrives, new ones start at 0", async () => {
    await db.exec("alter table public.orders drop column revision, drop column cut_rules; drop function public.default_hardware_rules()");
    const old = (await createOrder(makerA)).id;
    await db.exec(readFileSync(join(process.cwd(), "supabase/migrations/20261230000002_order_revision_and_rules.sql"), "utf8"));
    const fresh = await createOrder(makerA);
    expect(fresh.revision).toBe(0);
    const [row] = await run(server, "select * from public.orders where id = $1", [old]);
    expect(row!.revision).toBeNull();
    expect(rowToOrder(orderRowSchema.parse(row))).not.toHaveProperty("revision");
    expect(rowToOrder(orderRowSchema.parse(row))).not.toHaveProperty("cutRules");
  });
});
