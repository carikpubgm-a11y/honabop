import type { CalendarEvent, Order } from "@/lib/contracts";

/** Something the maker has to do. The desk, the calendar and the badge on the menu all read this one list. */
export type TaskKind = "late" | "event" | "answer" | "measure" | "cut" | "deliver";

export interface Task {
  kind: TaskKind;
  /** Empty only for an event that belongs to no order. */
  orders: Order[];
  event?: CalendarEvent;
  /** Days past the wanted date. */
  daysLate?: number;
}

const DAY = 86_400_000;
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY);
export const addDays = (iso: string, days: number) => new Date(Date.parse(iso) + days * DAY).toISOString().slice(0, 10);
/** 0 for Monday. */
export const weekdayOf = (iso: string) => (new Date(iso).getUTCDay() + 6) % 7;
export const mondayOf = (iso: string) => addDays(iso, -weekdayOf(iso));

/** Days late, 0 when there is still time or the work is finished. */
export const lateDays = ({ status, customer }: Pick<Order, "status" | "customer">, today: string) =>
  status === "installed" ? 0 : Math.max(0, daysBetween(customer.preferredDate, today));

const byWantedDate = (a: Order, b: Order) => a.customer.preferredDate.localeCompare(b.customer.preferredDate) || a.number.localeCompare(b.number);
export const byTime = (a: CalendarEvent, b: CalendarEvent) =>
  a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? "") || a.title.localeCompare(b.title);

/** Has this order an open day of this kind, today or later? */
const isPlanned = (events: CalendarEvent[], order: Order, kinds: CalendarEvent["kind"][], today: string) =>
  events.some((e) => e.orderId === order.id && !e.done && e.date >= today && kinds.includes(e.kind));

/** What needs a day in the calendar and has none yet. */
export function waitingForDay(orders: Order[], events: CalendarEvent[], today: string): { order: Order; kind: "measure" | "delivery" }[] {
  return [...orders].sort(byWantedDate).flatMap((order): { order: Order; kind: "measure" | "delivery" }[] => {
    if (order.status === "accepted" && !order.siteMeasured) return isPlanned(events, order, ["measure"], today) ? [] : [{ order, kind: "measure" }];
    if (order.status === "accepted" || order.status === "cut" || order.status === "assembled")
      return isPlanned(events, order, ["delivery", "install"], today) ? [] : [{ order, kind: "delivery" }];
    return [];
  });
}

/** One order is one task: the most pressing one. Orders that can be cut now are one task together. */
export function todaysTasks(orders: Order[], events: CalendarEvent[], today: string): Task[] {
  const open = orders.filter((order) => order.status !== "installed").sort(byWantedDate);
  const taken = new Set<string>();
  const take = (list: Order[]) => {
    list.forEach((order) => taken.add(order.id));
    return list;
  };
  const free = (list: Order[]) => list.filter((order) => !taken.has(order.id));

  const late = take(open.filter((order) => lateDays(order, today) > 0)).map((order): Task => ({ kind: "late", orders: [order], daysLate: lateDays(order, today) }));
  const todays = events
    .filter((event) => event.date === today && !event.done)
    .sort(byTime)
    .flatMap((event): Task[] => {
      const order = open.find(({ id }) => id === event.orderId);
      // Already on the list as late: its row says so, and the day still shows in the week.
      if (order && taken.has(order.id)) return [];
      return [{ kind: "event", orders: order ? take([order]) : [], event }];
    });
  const answers = take(free(open.filter((order) => order.status === "new"))).map((order): Task => ({ kind: "answer", orders: [order] }));
  const waiting = waitingForDay(open, events, today);
  const measures = take(free(waiting.filter(({ kind }) => kind === "measure").map(({ order }) => order))).map((order): Task => ({ kind: "measure", orders: [order] }));
  const ready = take(free(open.filter((order) => order.status === "accepted" && order.siteMeasured)));
  const deliveries = take(free(waiting.filter(({ kind, order }) => kind === "delivery" && order.status === "assembled").map(({ order }) => order))).map(
    (order): Task => ({ kind: "deliver", orders: [order] }),
  );
  return [...late, ...todays, ...answers, ...measures, ...(ready.length ? [{ kind: "cut", orders: ready } as Task] : []), ...deliveries];
}

/** Everything standing in the shop, the most pressing first: the same order as the task list. */
export function shopFloor(orders: Order[], tasks: Task[]): Order[] {
  const first = tasks.flatMap((task) => task.orders);
  const ids = new Set(first.map(({ id }) => id));
  return [...first, ...orders.filter((order) => order.status !== "installed" && !ids.has(order.id)).sort(byWantedDate)];
}

/** What is promised or planned on one day. */
export function dayPlan(day: string, orders: Order[], events: CalendarEvent[]) {
  const ofDay = events.filter((event) => event.date === day).sort(byTime);
  const due = orders.filter((order) => order.status !== "installed" && order.customer.preferredDate === day).sort(byWantedDate);
  return { events: ofDay, due };
}
