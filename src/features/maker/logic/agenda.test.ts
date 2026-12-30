import { describe, expect, it } from "vitest";
import type { CalendarEvent, Order, OrderStatus } from "@/lib/contracts";
import { addDays, dayPlan, daysBetween, lateDays, mondayOf, shopFloor, todaysTasks, waitingForDay, weekdayOf } from "./agenda";

const TODAY = "2026-12-30";
const order = (number: string, status: OrderStatus, preferredDate = "2027-01-20", siteMeasured = true) =>
  ({ id: number, number, status, siteMeasured, customer: { preferredDate } }) as Order;
const event = (id: string, date: string, orderId: string | null, kind: CalendarEvent["kind"] = "delivery", done = false): CalendarEvent => ({
  id, date, orderId, kind, done, time: "10:00", title: id, note: "",
});

describe("days", () => {
  it("counts over a year end and finds Monday", () => {
    expect(daysBetween("2026-12-30", "2027-01-02")).toBe(3);
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(weekdayOf("2026-12-30")).toBe(2);
    expect(mondayOf("2027-01-03")).toBe("2026-12-28");
    expect(mondayOf("2026-12-28")).toBe("2026-12-28");
  });
  it("is late from the day after, never once installed", () => {
    expect(lateDays(order("a", "cut", TODAY), TODAY)).toBe(0);
    expect(lateDays(order("a", "cut", "2026-12-28"), TODAY)).toBe(2);
    expect(lateDays(order("a", "installed", "2026-12-01"), TODAY)).toBe(0);
  });
});

describe("tasks of the day", () => {
  it("has every open order at most once, late first, and leaves finished work out", () => {
    const orders = [
      order("late", "cut", "2026-12-28"),
      order("new", "new"),
      order("unmeasured", "accepted", "2027-01-20", false),
      order("ready-1", "accepted"),
      order("ready-2", "accepted"),
      order("visit", "delivering"),
      order("assembled", "assembled"),
      order("done", "installed", "2026-12-01"),
    ];
    const events = [event("e1", TODAY, "visit"), event("e2", TODAY, null, "other"), event("e3", TODAY, "ready-1", "other", true), event("e4", TODAY, "late")];
    const tasks = todaysTasks(orders, events, TODAY);
    expect(tasks.map(({ kind, orders: list, event: e }) => [kind, ...list.map(({ id }) => id), e?.id].filter(Boolean).join(" "))).toEqual([
      "late late", "event visit e1", "event e2", "answer new", "measure unmeasured", "cut ready-1 ready-2", "deliver assembled",
    ]);
    const seen = tasks.flatMap((task) => task.orders.map(({ id }) => id));
    expect(new Set(seen).size).toBe(seen.length);
    expect(shopFloor(orders, tasks).map(({ id }) => id)).toEqual([...seen]);
  });
});

describe("the calendar", () => {
  it("asks for a day until one is planned, a passed or finished visit does not count", () => {
    const orders = [order("m", "accepted", "2027-01-05", false), order("d", "assembled", "2027-01-03")];
    expect(waitingForDay(orders, [], TODAY).map(({ order: o, kind }) => `${o.id} ${kind}`)).toEqual(["d delivery", "m measure"]);
    expect(waitingForDay(orders, [event("1", "2026-12-29", "m", "measure"), event("2", "2026-12-31", "d", "delivery", true)], TODAY)).toHaveLength(2);
    expect(waitingForDay(orders, [event("1", TODAY, "m", "measure"), event("2", "2026-12-31", "d", "install")], TODAY)).toEqual([]);
  });
  it("shows visits and promises of a day", () => {
    const plan = dayPlan("2027-01-03", [order("d", "assembled", "2027-01-03"), order("x", "installed", "2027-01-03")], [event("1", "2027-01-03", "d")]);
    expect(plan.events.map(({ id }) => id)).toEqual(["1"]);
    expect(plan.due.map(({ id }) => id)).toEqual(["d"]);
  });
});
