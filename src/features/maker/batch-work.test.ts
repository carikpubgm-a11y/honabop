import { describe, expect, it } from "vitest";
import type { Order, Remnant } from "@/lib/contracts";
import { samples } from "@/content/samples";
import { specForSelection } from "@/lib/engine";
import { batchOf, batchSheets, isStale, letterOf, withShelf } from "./batch-work";
import { workOf } from "./order-work";

const orderOf = (slug: string, i: number) => {
  const { spec, selection } = samples.find((item) => item.slug === slug)!;
  return { id: `o${i}`, number: `X-${1001 + i}`, status: "accepted", siteMeasured: true, selection, spec: specForSelection(spec, selection) } as unknown as Order;
};
const orders = ["eman-yotoqxona-shkafi", "mat-yashil-shkaf", "bolalar-shkafi"].map(orderOf);
const shelf: Remnant[] = [
  { id: "r1", material: "ldsp-white", a: 1400, b: 900, qty: 3, note: "", createdAt: "2026-12-01T00:00:00.000Z" },
  { id: "r2", material: "ldsp-oak", a: 2300, b: 800, qty: 1, note: "", createdAt: "2026-12-01T00:00:00.000Z" },
];

describe("the joint job", () => {
  for (const count of [1, 2, 3])
    it(`knows the number of every piece of ${count} order(s), as in the order's own list`, () => {
      const chosen = orders.slice(0, count);
      const batch = batchOf(chosen);
      for (const plans of [batch.plans, withShelf(batch, shelf).plans]) {
        const seen = new Map<string, number>();
        for (const { placements } of batchSheets(plans.map((plan) => ({ fromShelf: [], sheetsWithout: 0, ...plan }))))
          for (const { id } of placements) {
            const piece = batch.pieces.get(id);
            expect(piece, id).toBeDefined();
            const key = `${piece!.order.id}/${piece!.no}`;
            seen.set(key, (seen.get(key) ?? 0) + 1);
          }
        const wanted = new Map(chosen.flatMap((order) => workOf(order).rows.filter((row) => row.onPlan).map(({ no, item }) => [`${order.id}/${no}`, item.qty] as const)));
        expect([...seen].toSorted()).toEqual([...wanted].toSorted());
      }
    });
  it("names orders like columns of a table", () => {
    expect([0, 25, 26, 27, 52].map(letterOf)).toEqual(["A", "Z", "AA", "AB", "BA"]);
  });
  it("notices what another window changed", () => {
    const used = [shelf[0]!, shelf[0]!, shelf[1]!];
    expect(isStale(orders, used, orders, shelf)).toBeNull();
    expect(isStale(orders, used, orders.with(0, { ...orders[0]!, status: "cut" }), shelf)).toBe("orders");
    expect(isStale(orders, used, orders.slice(1), shelf)).toBe("orders");
    expect(isStale(orders, used, orders, [{ ...shelf[0]!, qty: 1 }, shelf[1]!])).toBe("shelf");
    expect(isStale(orders, used, orders, [shelf[0]!])).toBe("shelf");
  });
});
