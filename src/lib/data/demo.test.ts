import { beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_HARDWARE_RULES, DataError, type OrderDraft, type Repository } from "@/lib/contracts";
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
    expect((await repo.getCurrentMaker())?.priceList.confirmed).toBe(false);
    expect(await repo.listOrders()).toEqual([]);
    expect(await repo.getPublicMaker("boshqa-usta")).toBeNull();
  });

  it("tells customers neither the phone nor what the wardrobe costs the maker", async () => {
    await repo.saveMaker({ phone: "+998901234567" });
    const maker = (await repo.getPublicMaker(DEMO_MAKER_SLUG))!;
    expect(Object.keys(maker).sort()).toEqual(["city", "id", "name", "slug"]);
    const order = await repo.createOrder(draft());
    for (const quote of [order.quote, (await repo.getOrderByToken(order.token))!.quote, (await repo.getQuotes(DEMO_MAKER_SLUG, draft().spec))[0]!])
      expect(Object.keys(quote).sort()).toEqual(["isSample", "leadDays", "selection", "total"]);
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

describe("getQuotes", () => {
  it("gives nine totals in order, equal to what an order costs", async () => {
    await repo.saveMaker({ queueDays: 4 });
    const { spec } = draft();
    const quotes = await repo.getQuotes(DEMO_MAKER_SLUG, spec);
    expect(quotes.map(({ selection }) => `${selection.tier}${selection.variant}`)).toEqual([
      "economy1", "economy2", "economy3", "medium1", "medium2", "medium3", "premium1", "premium2", "premium3",
    ]);
    for (const { selection, ...seen } of quotes) {
      const { quote } = await repo.createOrder(draft({ selection, expectedTotal: seen.total }));
      expect(quote).toEqual({ selection, ...seen });
    }
  });
  it("refuses an unknown maker and a wardrobe that cannot be built", async () => {
    const { spec } = draft();
    expect(await code(repo.getQuotes("boshqa-usta", spec))).toBe("not-found");
    expect(await code(repo.getQuotes(DEMO_MAKER_SLUG, { ...spec, width: 99_999 }))).toBe("invalid");
    expect(await code(repo.getQuotes(DEMO_MAKER_SLUG, { ...spec, width: 500, sections: Array(6).fill("shelves") }))).toBe("invalid");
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
    // Still the old total: nothing may be saved behind the customer's back.
    const refused = await repo.createOrder(draft()).catch((e: unknown) => e);
    expect(refused).toMatchObject({ code: "price-changed", message: expect.stringMatching(/narx/i) });
    expect(await repo.listOrders()).toHaveLength(1);

    const after = await repo.createOrder(draft({ expectedTotal: before.quote.total + 777 }));
    expect(after.quote.total).toBe(before.quote.total + 777);
    expect(after.quote.leadDays).toBe(before.quote.leadDays + 5);
    expect(after.quote.isSample).toBe(false);
    expect((await repo.getOrder(before.id))!.quote.total).toBe(before.quote.total);
  });

  it("creates one order for one key", async () => {
    const same = draft();
    const first = await repo.createOrder(same);
    const second = await repo.createOrder(same);
    expect(second).toEqual(first);
    expect(await repo.listOrders()).toHaveLength(1);
  });

  it.each([
    ["another size", { spec: { ...draft().spec, width: 1500 } }],
    ["another phone", { customer: { ...draft().customer, phone: "+998935554433" } }],
    ["another photo", { images: [{ id: "1", type: "image/png" as const, url: "data:image/png;base64,AAAA" }] }],
  ])("does not pass off an old order as a new one with %s", async (_name, change) => {
    const { idempotencyKey } = await sent();
    expect(await code(repo.createOrder(draft({ ...change, idempotencyKey })))).toBe("conflict");
    expect(await repo.listOrders()).toHaveLength(1);
  });

  it("finds the same order again after the maker measured it", async () => {
    const same = await sent();
    const [order] = await repo.listOrders();
    await repo.saveSiteMeasurement(order!.id, order!.room, { ...order!.spec, width: 1700 });
    expect((await repo.createOrder(same)).id).toBe(order!.id);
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

async function sent() {
  const order = draft();
  await repo.createOrder(order);
  return order;
}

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

  it("keeps the fastener rules of the day it was cut, until it is taken back", async () => {
    const [was, later] = [{ ...DEFAULT_HARDWARE_RULES, confirmed: true }, { ...DEFAULT_HARDWARE_RULES, nails: { stepMm: 60, endMm: 20 }, confirmed: true }];
    await repo.saveMaker({ hardwareRules: was });
    const { id, token } = await repo.createOrder(draft());
    expect(await repo.setOrderStatus(id, "accepted")).not.toHaveProperty("cutRules");
    expect((await repo.setOrderStatus(id, "cut")).cutRules).toEqual(was);
    await repo.saveMaker({ hardwareRules: later });
    expect((await repo.setOrderStatus(id, "assembled")).cutRules).toEqual(was);
    // The customer sees neither these rules nor that there are any.
    expect(await repo.getOrderByToken(token)).not.toHaveProperty("cutRules");
    await repo.setOrderStatus(id, "cut");
    expect((await repo.setOrderStatus(id, "accepted")).cutRules).toBeUndefined();
    expect((await repo.getOrder(id))!.cutRules).toBeUndefined();
    expect((await repo.setOrderStatus(id, "cut")).cutRules).toEqual(later);
  });

  it("writes down the defaults when the maker never saved rules", async () => {
    const { id } = await repo.createOrder(draft());
    await repo.setOrderStatus(id, "accepted");
    expect((await repo.setOrderStatus(id, "cut")).cutRules).toEqual(DEFAULT_HARDWARE_RULES);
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

describe("the number of changes on the drawings", () => {
  const resize = async (id: string, width: number) => {
    const { room, spec } = (await repo.getOrder(id))!;
    return repo.saveSiteMeasurement(id, room, { ...spec, width });
  };

  it("starts at 0 and grows only when the furniture changes", async () => {
    const { id, spec } = await repo.createOrder(draft());
    expect((await repo.getOrder(id))!.revision).toBe(0);
    expect((await resize(id, spec.width)).revision).toBe(0);
    expect((await resize(id, spec.width - 100)).revision).toBe(1);
    expect((await resize(id, spec.width - 100)).revision).toBe(1);
    // Back to the old size is a change as well: two copies are out there.
    expect((await resize(id, spec.width)).revision).toBe(2);
  });

  it("does not count the first measurement of a wall-to-wall order: nothing could be printed before", async () => {
    const base = draft();
    const { id, spec } = await repo.createOrder({ ...base, room: { ...base.room, mount: "wall-to-wall" } });
    expect((await resize(id, spec.width - 10)).revision).toBe(0);
    expect((await resize(id, spec.width - 20)).revision).toBe(1);
  });

  it("cannot be sent with an order or a measurement", async () => {
    const { id } = await repo.createOrder({ ...draft(), revision: 7 } as OrderDraft);
    const order = (await repo.getOrder(id))!;
    expect(order.revision).toBe(0);
    const spec = { ...order.spec, width: order.spec.width - 100, revision: 9 };
    expect((await repo.saveSiteMeasurement(id, order.room, spec)).revision).toBe(1);
  });

  it("stays unknown for an order from before it was counted", async () => {
    const { id, spec } = await repo.createOrder(draft());
    const [saved] = JSON.parse(storage.getItem("xonabop.demo.orders")!);
    delete saved.revision;
    storage.setItem("xonabop.demo.orders", JSON.stringify([saved]));
    expect(await repo.getOrder(id)).not.toHaveProperty("revision");
    expect(await resize(id, spec.width - 100)).not.toHaveProperty("revision");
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
