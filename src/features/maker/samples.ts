import { samples } from "@/content/samples";
import { kindOf, type Order, type OrderStatus, type Repository, type TierSelection } from "@/lib/contracts";
import { getWorkshop } from "@/lib/data/workshop";
import { specForSelection } from "@/lib/engine";
import { todayIso } from "@/lib/format";
import { t } from "@/lib/i18n";
import { addDays } from "./logic/agenda";
import { stepsBetween } from "./logic/board";

/*
 * Pretend orders for a maker who wants to see the cabinet full. Demo mode only,
 * added by a button, marked in the name and the note, removed by another button.
 */

const text = t.maker.desk.samples;

interface SampleOrder {
  slug: string;
  name: string;
  status: OrderStatus;
  /** Wanted in so many days. */
  due: number;
  event?: { kind: "measure" | "delivery" | "install"; inDays: number; time: string };
}

const SAMPLE_ORDERS: SampleOrder[] = [
  { slug: "bolalar-shkafi", name: "Malika", status: "delivering", due: 0, event: { kind: "install", inDays: 0, time: "15:00" } },
  { slug: "kozguli-yolak-shkafi", name: "Zulfiya", status: "assembled", due: 5, event: { kind: "delivery", inDays: 3, time: "09:00" } },
  { slug: "mat-yashil-shkaf", name: "Jahongir", status: "accepted", due: 10 },
  { slug: "eman-yotoqxona-shkafi", name: "Nodira", status: "accepted", due: 8 },
  { slug: "devordan-devorgacha-oq", name: "Sherzod", status: "accepted", due: 12, event: { kind: "measure", inDays: 0, time: "10:00" } },
  { slug: "shpon-kechki-shkaf", name: "Gʻulom", status: "new", due: 16 },
];

export const isSampleOrder = ({ customer }: Order) => customer.note === text.note;

export async function addSamples(repo: Repository, makerSlug: string): Promise<void> {
  if (repo.mode !== "demo") return;
  const today = todayIso();
  const workshop = getWorkshop();
  for (const [i, { slug, name, status, due, event }] of SAMPLE_ORDERS.entries()) {
    const sample = samples.find((item) => item.slug === slug);
    if (!sample || kindOf(sample.spec) !== "wardrobe") continue;
    const selection: TierSelection = sample.selection;
    const spec = specForSelection(sample.spec, selection);
    const wall = spec.mount === "wall-to-wall";
    const width = spec.width + (wall ? 20 : 200);
    const height = spec.height + (wall ? 50 : 200);
    const quotes = await repo.getQuotes(makerSlug, spec);
    const { token } = await repo.createOrder({
      makerSlug,
      room: {
        widths: [width, width, width],
        heights: [height, height, height],
        depth: spec.depth + 20,
        ceiling: Math.max(2700, height),
        mount: spec.mount,
        sections: "sections" in spec ? spec.sections : ["shelves"],
        doors: "doors" in spec ? spec.doors : true,
      },
      spec,
      selection,
      expectedTotal: quotes.find((quote) => quote.selection.tier === selection.tier && quote.selection.variant === selection.variant)!.total,
      customer: { name: text.person(name), phone: `+99890000000${i + 1}`, address: text.address, floor: i + 1, hasLift: false, preferredDate: addDays(today, due), note: text.note },
      images: [],
      measurementsConfirmed: true,
      idempotencyKey: crypto.randomUUID(),
    });
    const order = (await repo.listOrders()).find((item) => item.token === token)!;
    for (const step of stepsBetween("new", status)) await repo.setOrderStatus(order.id, step);
    if (event) {
      const { kind, inDays, time } = event;
      await workshop.saveEvent({ kind, date: addDays(today, inDays), time, orderId: order.id, title: `${t.maker.eventKinds[kind]}, ${order.number}`, note: text.note, done: false });
    }
  }
}

/** The repository never deletes an order, so the demo storage of this browser is edited directly. */
export async function removeSamples(): Promise<void> {
  const edit = (key: string, keep: (item: { id?: string; orderId?: string; customer?: { note?: string } }) => boolean) => {
    const list: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    if (Array.isArray(list)) localStorage.setItem(key, JSON.stringify(list.filter(keep)));
    return Array.isArray(list) ? list.filter((item) => !keep(item)) : [];
  };
  const gone = new Set(edit("xonabop.demo.orders", (item) => item.customer?.note !== text.note).map(({ id }) => id));
  edit("xonabop.demo.events", (item) => !item.orderId || !gone.has(item.orderId));
}
