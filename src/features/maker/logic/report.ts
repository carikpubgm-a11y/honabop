import type { CustomerRecord, Order } from "@/lib/contracts";

/** Months and people, added up from the orders themselves. Nothing is estimated. */
export interface MonthRow {
  /** YYYY-MM */
  month: string;
  orders: number;
  installed: number;
  total: number;
  /** The maker's own pay inside the price. */
  labor: number;
}

/** The calendar day in Tashkent. */
const localMonth = (iso: string) => new Date(Date.parse(iso) + 5 * 3_600_000).toISOString().slice(0, 7);
const laborOf = ({ quote }: Order) => quote.lines.filter(({ key }) => key === "labor").reduce((sum, { amount }) => sum + amount, 0);

export function monthlyReport(orders: Order[]): MonthRow[] {
  const months = new Map<string, MonthRow>();
  for (const order of orders) {
    const month = localMonth(order.createdAt);
    const row = months.get(month) ?? { month, orders: 0, installed: 0, total: 0, labor: 0 };
    row.orders += 1;
    row.installed += order.status === "installed" ? 1 : 0;
    row.total += order.quote.total;
    row.labor += laborOf(order);
    months.set(month, row);
  }
  return [...months.values()].sort((a, b) => b.month.localeCompare(a.month));
}

/** The last `count` months without holes, oldest first, for the chart. */
export function monthsForChart(rows: MonthRow[], today: string, count = 6): MonthRow[] {
  const [year, month] = today.split("-").map(Number) as [number, number];
  return Array.from({ length: count }, (_, i) => {
    const key = new Date(Date.UTC(year, month - 1 - (count - 1 - i), 1)).toISOString().slice(0, 7);
    return rows.find((row) => row.month === key) ?? { month: key, orders: 0, installed: 0, total: 0, labor: 0 };
  });
}

export function sumOf(rows: MonthRow[]): Omit<MonthRow, "month"> {
  return rows.reduce((sum, r) => ({ orders: sum.orders + r.orders, installed: sum.installed + r.installed, total: sum.total + r.total, labor: sum.labor + r.labor }), {
    orders: 0, installed: 0, total: 0, labor: 0,
  });
}

/** The same phone is the same person. Name and address come from their latest order. */
export function customersOf(orders: Order[]): CustomerRecord[] {
  const people = new Map<string, CustomerRecord>();
  for (const { id, number, status, quote, createdAt, customer } of [...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt))) {
    const person = people.get(customer.phone) ?? { phone: customer.phone, name: customer.name, address: customer.address, orders: [], total: 0 };
    person.orders.push({ id, number, status, total: quote.total, createdAt });
    person.total += quote.total;
    people.set(customer.phone, person);
  }
  return [...people.values()];
}

/** Finds by name, address, order number or any part of the phone number, whatever apostrophe was typed. */
export function findCustomers(people: CustomerRecord[], query: string): CustomerRecord[] {
  const plain = (text: string) => text.toLowerCase().replace(/[ʻʼ‘’'`]/g, "");
  const wanted = plain(query.trim());
  if (!wanted) return people;
  const digits = /^[\d\s+()-]+$/.test(query) ? query.replace(/\D/g, "") : "";
  return people.filter(
    ({ name, address, phone, orders }) =>
      plain(name).includes(wanted) || plain(address).includes(wanted) || orders.some(({ number }) => plain(number).includes(wanted)) || (digits !== "" && phone.includes(digits)),
  );
}
