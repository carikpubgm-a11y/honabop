import { describe, expect, it } from "vitest";
import { ORDER_STATUSES, type Order, type OrderStatus } from "@/lib/contracts";
import { moveStatus } from "@/lib/data/rules";
import { canMove, moveOrder, stepsBetween } from "./board";

/** The rules of the real storage, without the storage. */
function storeWith(status: OrderStatus, siteMeasured = true) {
  let order = { id: "1", number: "X-1", status, siteMeasured, history: ORDER_STATUSES.slice(0, ORDER_STATUSES.indexOf(status) + 1).map((s) => ({ status: s, at: "2026-12-30T00:00:00.000Z" })) } as Order;
  return {
    get order() { return order; },
    async getOrder(id: string) { return id === "1" ? order : null; },
    async setOrderStatus(_id: string, to: OrderStatus) { return (order = { ...order, ...moveStatus(order, to, "2026-12-30T01:00:00.000Z") }); },
  };
}

describe("moving on the board", () => {
  it("goes through every stage in between, both ways, and the history stays whole", async () => {
    for (const from of ORDER_STATUSES)
      for (const to of ORDER_STATUSES) {
        const store = storeWith(from);
        if (from === to) expect(canMove(store.order, to)).toBe(false);
        else {
          await moveOrder(store, "1", from, to);
          expect(store.order.status).toBe(to);
          expect(store.order.history.map((entry) => entry.status)).toEqual(ORDER_STATUSES.slice(0, ORDER_STATUSES.indexOf(to) + 1));
        }
      }
  });
  it("lists the stages between", () => {
    expect(stepsBetween("new", "assembled")).toEqual(["accepted", "cut", "assembled"]);
    expect(stepsBetween("assembled", "new")).toEqual(["cut", "accepted", "new"]);
  });
  it("does not cut what is not measured", async () => {
    const store = storeWith("accepted", false);
    for (const to of ["cut", "assembled", "installed"] as const) await expect(moveOrder(store, "1", "accepted", to)).rejects.toMatchObject({ code: "invalid" });
    expect(store.order.status).toBe("accepted");
    await moveOrder(store, "1", "accepted", "new");
    expect(store.order.status).toBe("new");
  });
  it("never overwrites what another window did", async () => {
    const store = storeWith("accepted");
    await moveOrder(store, "1", "accepted", "assembled");
    await expect(moveOrder(store, "1", "accepted", "new")).rejects.toMatchObject({ code: "conflict", message: expect.stringContaining("Yigʻildi") });
    expect(store.order.status).toBe("assembled");
  });
  it("says when the order is gone", async () => {
    await expect(moveOrder(storeWith("new"), "2", "new", "accepted")).rejects.toMatchObject({ code: "not-found" });
  });
});
