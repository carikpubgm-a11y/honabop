import { describe, expect, it } from "vitest";
import type { Order, OrderStatus } from "@/lib/contracts";
import { customersOf, findCustomers, monthlyReport, monthsForChart, sumOf } from "./report";

let n = 0;
const order = (createdAt: string, total: number, labor: number, phone = "+998901234567", name = "Gʻulom", status: OrderStatus = "accepted") => {
  n += 1;
  return {
    id: String(n), number: `X-${1000 + n}`, status, createdAt, customer: { phone, name, address: "Chilonzor" },
    quote: { total, lines: [{ key: "sheets", amount: total - labor }, { key: "labor", amount: labor }] },
  } as Order;
};
/** Steady pseudo-random numbers. */
const random = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

describe("report", () => {
  it("adds up to exactly the orders, for any set of orders", () => {
    const r = random(7);
    for (let round = 0; round < 50; round++) {
      const orders = Array.from({ length: Math.floor(r() * 40) }, () => {
        const total = Math.floor(r() * 2e7);
        return order(new Date(Date.UTC(2026, Math.floor(r() * 14), 1 + Math.floor(r() * 28), Math.floor(r() * 24))).toISOString(), total, Math.floor(total * r() * 0.5), undefined, undefined, r() > 0.5 ? "installed" : "cut");
      });
      const sum = sumOf(monthlyReport(orders));
      expect(sum.orders).toBe(orders.length);
      expect(sum.installed).toBe(orders.filter((o) => o.status === "installed").length);
      expect(sum.total).toBe(orders.reduce((s, o) => s + o.quote.total, 0));
      expect(sum.labor).toBe(orders.reduce((s, o) => s + o.quote.lines.find((l) => l.key === "labor")!.amount, 0));
      expect(customersOf(orders).reduce((s, c) => s + c.total, 0)).toBe(sum.total);
    }
  });
  it("puts a late evening order into the month of Tashkent", () => {
    expect(monthlyReport([order("2026-12-31T20:00:00.000Z", 5, 1)])[0]!.month).toBe("2027-01");
  });
  it("draws months without orders as zero", () => {
    const rows = monthsForChart(monthlyReport([order("2026-11-10T08:00:00.000Z", 5, 1)]), "2027-01-15", 4);
    expect(rows.map(({ month, total }) => [month, total])).toEqual([["2026-10", 0], ["2026-11", 5], ["2026-12", 0], ["2027-01", 0]]);
  });
});

describe("customers", () => {
  const people = customersOf([
    order("2026-12-01T08:00:00.000Z", 5, 1, "+998901112233", "Gʻulom eski"),
    order("2026-12-05T08:00:00.000Z", 7, 1, "+998901112233", "Gʻulom Oʻktamov"),
    order("2026-12-03T08:00:00.000Z", 9, 1, "+998935556677", "Nodira"),
  ]);
  it("takes one phone for one person, with the latest name", () => {
    expect(people.map(({ name, orders, total }) => [name, orders.length, total])).toEqual([["Gʻulom Oʻktamov", 2, 12], ["Nodira", 1, 9]]);
  });
  it("finds by any apostrophe, part of a phone or the order number", () => {
    expect(findCustomers(people, "g'ulom o'k")).toHaveLength(1);
    expect(findCustomers(people, "555 66")).toHaveLength(1);
    expect(findCustomers(people, people[1]!.orders[0]!.number.toLowerCase())).toEqual([people[1]]);
    expect(findCustomers(people, "yoʻq odam")).toEqual([]);
    expect(findCustomers(people, " ")).toHaveLength(2);
  });
});
