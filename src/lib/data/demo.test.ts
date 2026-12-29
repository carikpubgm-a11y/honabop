import { beforeEach, describe, expect, it } from "vitest";
import { DataError, type OrderDraft, type Repository } from "@/lib/contracts";
import { DEMO_MAKER_SLUG } from "@/lib/site";
import { createDemoRepository } from "./demo";
import { draft, MemoryStorage } from "./test-helpers";

let storage: MemoryStorage;
let repo: Repository;

beforeEach(() => {
  storage = new MemoryStorage();
  repo = createDemoRepository(() => storage);
});

const code = (promise: Promise<unknown>) =>
  promise.then(
    () => "resolved",
    (error: unknown) => (error instanceof DataError ? error.code : error),
  );

describe("maker", () => {
  it("is seeded with sample prices and no orders", async () => {
    const maker = await repo.getPublicMaker(DEMO_MAKER_SLUG);
    expect(maker?.priceList.confirmed).toBe(false);
    expect(await repo.listOrders()).toEqual([]);
    expect(await repo.getPublicMaker("boshqa-usta")).toBeNull();
  });

  it("does not tell customers the phone or the suppliers", async () => {
    const { priceList } = (await repo.getCurrentMaker())!;
    const rail = { ...priceList.rail, supplier: "Maxfiy ombor" };
    await repo.saveMaker({ phone: "+998901234567", priceList: { ...priceList, rail } });
    const seen = JSON.stringify(await repo.getPublicMaker(DEMO_MAKER_SLUG));
    expect(seen).not.toContain("901234567");
    expect(seen).not.toContain("Maxfiy ombor");
    expect((await repo.getCurrentMaker())!.priceList.rail.supplier).toBe("Maxfiy ombor");
  });

  it("keeps /demo working after the link is renamed", async () => {
    await repo.saveMaker({ slug: "akmal-mebel" });
    expect((await repo.getPublicMaker("akmal-mebel"))?.slug).toBe("akmal-mebel");
    expect((await repo.getPublicMaker(DEMO_MAKER_SLUG))?.slug).toBe("akmal-mebel");
  });

  it("rejects a bad link name and a bad price", async () => {
    expect(await code(repo.saveMaker({ slug: "Akmal Mebel" }))).toBe("invalid");
    const { priceList } = (await repo.getCurrentMaker())!;
    const rail = { ...priceList.rail, amount: -5 };
    expect(await code(repo.saveMaker({ priceList: { ...priceList, rail } }))).toBe("invalid");
  });
});

describe("createOrder", () => {
  it("ignores prices sent by the browser", async () => {
    const honest = await repo.createOrder(draft());
    const tampered = { ...draft(), quote: { ...honest.quote, total: 1 }, total: 1, status: "installed", siteMeasured: true };
    const order = await repo.createOrder(tampered as OrderDraft);
    expect(order.quote).toEqual(honest.quote);
    expect(order.quote.total).toBeGreaterThan(1);
    expect(order.status).toBe("new");
  });

  it("uses the stored price list and queue", async () => {
    const before = await repo.createOrder(draft());
    const maker = (await repo.getCurrentMaker())!;
    const delivery = { ...maker.priceList.delivery, amount: maker.priceList.delivery.amount + 777 };
    await repo.saveMaker({ queueDays: 5, priceList: { ...maker.priceList, delivery, confirmed: true } });
    const after = await repo.createOrder(draft());
    expect(after.quote.total).toBe(before.quote.total + 777);
    expect(after.quote.leadDays).toBe(before.quote.leadDays + 5);
    expect(after.quote.isSample).toBe(false);
    expect((await repo.getOrder(before.id))!.quote).toEqual(before.quote);
  });

  it("creates one order for one key", async () => {
    const same = draft();
    const first = await repo.createOrder(same);
    const second = await repo.createOrder(same);
    expect(second).toEqual(first);
    expect(await repo.listOrders()).toHaveLength(1);
  });

  it("numbers orders in sequence and hides internals from the customer", async () => {
    const first = await repo.createOrder(draft());
    const second = await repo.createOrder(draft());
    expect([first.number, second.number]).toEqual(["X-1001", "X-1002"]);
    expect(first).not.toHaveProperty("makerId");
    expect(first).not.toHaveProperty("idempotencyKey");
    expect(first.token.length).toBeGreaterThanOrEqual(32);
    expect((await repo.getOrderByToken(first.token))?.number).toBe("X-1001");
    expect(await repo.getOrderByToken("nope")).toBeNull();
  });

  it.each([
    ["phone", { customer: { ...draft().customer, phone: "123" } }],
    ["past date", { customer: { ...draft().customer, preferredDate: "2020-01-01" } }],
    ["too wide for the room", { spec: { ...draft().spec, width: 2500 } }],
    ["cannot be built", { spec: { ...draft().spec, width: 500, sections: Array(6).fill("shelves") } }],
    ["unconfirmed", { measurementsConfirmed: false }],
  ])("rejects: %s", async (_name, change) => {
    const error = await repo.createOrder({ ...draft(), ...change } as OrderDraft).catch((e: unknown) => e);
    expect(error).toMatchObject({ code: "invalid" });
    expect((error as Error).message.length).toBeGreaterThan(10);
    expect(await repo.listOrders()).toEqual([]);
  });

  it("returns not-found for an unknown maker", async () => {
    expect(await code(repo.createOrder(draft({ makerSlug: "boshqa-usta" })))).toBe("not-found");
  });
});

describe("status", () => {
  it("moves one step at a time and can step back", async () => {
    const { id } = await repo.createOrder(draft());
    expect(await code(repo.setOrderStatus(id, "cut"))).toBe("invalid");
    await repo.setOrderStatus(id, "accepted");
    const cut = await repo.setOrderStatus(id, "cut");
    expect(cut.history.map((h) => h.status)).toEqual(["new", "accepted", "cut"]);
    const undone = await repo.setOrderStatus(id, "accepted");
    expect(undone.history.map((h) => h.status)).toEqual(["new", "accepted"]);
    expect(await code(repo.setOrderStatus("missing", "accepted"))).toBe("not-found");
  });
});

describe("wall-to-wall", () => {
  const wall = () => {
    const base = draft();
    // The spec claims "freestanding": the room must win.
    return { ...base, room: { ...base.room, mount: "wall-to-wall" as const } };
  };

  it("cannot be cut before it is measured on site", async () => {
    const { id, siteMeasured, spec } = await repo.createOrder(wall());
    expect(siteMeasured).toBe(false);
    expect(spec.mount).toBe("wall-to-wall");
    await repo.setOrderStatus(id, "accepted");
    expect(await code(repo.setOrderStatus(id, "cut"))).toBe("invalid");

    const order = (await repo.getOrder(id))!;
    const measured = await repo.saveSiteMeasurement(id, { ...order.room, widths: [1790, 1795, 1792] }, { ...order.spec, width: 1790 });
    expect(measured.siteMeasured).toBe(true);
    expect(measured.spec.width).toBe(1790);
    expect((await repo.setOrderStatus(id, "cut")).status).toBe("cut");
    expect(await code(repo.saveSiteMeasurement(id, order.room, order.spec))).toBe("invalid");
  });

  it("keeps the agreed price when the size did not change, and rejects a size that does not fit", async () => {
    const { id } = await repo.createOrder(wall());
    const order = (await repo.getOrder(id))!;
    const { priceList } = (await repo.getCurrentMaker())!;
    await repo.saveMaker({ priceList: { ...priceList, delivery: { ...priceList.delivery, amount: 1 } } });
    expect((await repo.saveSiteMeasurement(id, order.room, order.spec)).quote).toEqual(order.quote);
    expect(await code(repo.saveSiteMeasurement(id, { ...order.room, widths: [900, 900, 900] }, order.spec))).toBe("invalid");
  });
});

describe("damaged storage", () => {
  it("survives garbage and keeps unreadable orders", async () => {
    storage.setItem("xonabop.demo.maker", "{oops");
    storage.setItem("xonabop.demo.orders", JSON.stringify([{ id: 1 }, null, "x"]));
    expect((await repo.getCurrentMaker())?.slug).toBe(DEMO_MAKER_SLUG);
    expect(await repo.listOrders()).toEqual([]);
    await repo.createOrder(draft());
    expect(await repo.listOrders()).toHaveLength(1);
    expect(JSON.parse(storage.getItem("xonabop.demo.orders")!)).toHaveLength(4);
  });

  it("says so when storage is full", async () => {
    storage.limit = 100;
    expect(await code(repo.createOrder(draft()))).toBe("storage-full");
  });

  it("can be browsed but not written to when storage is forbidden", async () => {
    const blocked = createDemoRepository(() => {
      throw new Error("SecurityError");
    });
    expect((await blocked.getPublicMaker(DEMO_MAKER_SLUG))?.slug).toBe(DEMO_MAKER_SLUG);
    expect(await code(blocked.createOrder(draft()))).toBe("storage-full");
  });
});
