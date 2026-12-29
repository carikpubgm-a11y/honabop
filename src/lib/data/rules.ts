import {
  DataError,
  ORDER_STATUSES,
  makerSchema,
  orderDraftSchema,
  roomInputSchema,
  wardrobeSpecSchema,
  type Issue,
  type Maker,
  type Order,
  type OrderDraft,
  type OrderStatus,
  type PriceList,
  type PublicMaker,
  type PublicOrder,
  type Quote,
  type RoomInput,
  type TierSelection,
  type WardrobeSpec,
} from "@/lib/contracts";
import { todayIso } from "@/lib/format";
import { t } from "@/lib/i18n";
import { buildWardrobe, checkFit, quote, specForSelection } from "@/lib/engine";

/* What both storages must agree on. Pure, runs in the browser and on the server. */

const text = t.maker.data;

const invalid = (message: string) => new DataError("invalid", message);
/** Engine messages come without a full stop. */
export const issueText = (issue: Issue) =>
  [issue.message, issue.fix].flatMap((part) => (part ? [`${part.replace(/\.$/, "")}.`] : [])).join(" ");

const DRAFT_MESSAGES: Record<string, string> = {
  "customer.name": text.badName,
  "customer.phone": text.badPhone,
  "customer.address": text.badAddress,
  "customer.floor": text.badFloor,
  "customer.preferredDate": text.badDate,
  "customer.note": text.badNote,
  images: text.badImages,
  measurementsConfirmed: text.notConfirmed,
  room: text.badSize,
  spec: text.badSize,
};

const IMAGE_DATA_URL = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

/** Untrusted input to a draft, or a DataError the customer understands. */
export function parseDraft(input: unknown, today: string = todayIso()): OrderDraft {
  const result = orderDraftSchema.safeParse(input);
  if (!result.success) {
    const path = result.error.issues[0]?.path ?? [];
    throw invalid(DRAFT_MESSAGES[path.slice(0, 2).join(".")] ?? DRAFT_MESSAGES[String(path[0])] ?? text.badDraft);
  }
  if (!result.data.images.every((image) => IMAGE_DATA_URL.test(image.url))) throw invalid(text.badImages);
  if (result.data.customer.preferredDate < today) throw invalid(text.pastDate);
  return result.data;
}

interface Pricing {
  priceList: PriceList;
  queueDays: number;
}

/** The only place where the size and price of a stored order come from. */
export function priceOrder(
  room: RoomInput,
  requested: WardrobeSpec,
  selection: TierSelection,
  { priceList, queueDays }: Pricing,
): { spec: WardrobeSpec; quote: Quote } {
  // The room decides how it is mounted, so the cutting lock cannot be bypassed.
  const spec = specForSelection({ ...requested, mount: room.mount }, selection);
  const build = buildWardrobe(spec);
  const problem = build.errors[0] ?? checkFit(room, spec).errors[0];
  if (problem) throw invalid(issueText(problem));
  if (!build.ok) throw invalid(text.cannotBuild);
  return { spec, quote: quote(build, priceList, selection, queueDays) };
}

/** Final sizes after measuring on site. The price changes only if the wardrobe does. */
export function remeasure(order: Order, roomInput: unknown, specInput: unknown, pricing: Pricing) {
  if (ORDER_STATUSES.indexOf(order.status) >= ORDER_STATUSES.indexOf("cut")) throw invalid(text.alreadyCut);
  const room = roomInputSchema.safeParse(roomInput);
  const requested = wardrobeSpecSchema.safeParse(specInput);
  if (!room.success || !requested.success) throw invalid(text.badSize);
  const next = priceOrder(room.data, requested.data, order.selection, pricing);
  // Through the schema: a jsonb column does not keep the order of keys.
  const fingerprint = (spec: WardrobeSpec) => JSON.stringify(wardrobeSpecSchema.parse(spec));
  const sameSpec = fingerprint(order.spec) === fingerprint(next.spec);
  return { room: room.data, spec: next.spec, quote: sameSpec ? order.quote : next.quote, siteMeasured: true };
}

export const nextStatus = (status: OrderStatus): OrderStatus | null =>
  ORDER_STATUSES[ORDER_STATUSES.indexOf(status) + 1] ?? null;
export const previousStatus = (status: OrderStatus): OrderStatus | null =>
  ORDER_STATUSES[ORDER_STATUSES.indexOf(status) - 1] ?? null;

/** One step forward adds to the history, one step back removes the last entry. */
export function moveStatus(order: Order, status: OrderStatus, at: string): Pick<Order, "status" | "history"> {
  if (status === order.status) return { status, history: order.history };
  if (status === previousStatus(order.status)) return { status, history: order.history.slice(0, -1) };
  if (status !== nextStatus(order.status)) throw invalid(text.badStep);
  if (status === "cut" && !order.siteMeasured) throw invalid(text.measureFirst);
  return { status, history: [...order.history, { status, at }] };
}

export type MakerPatch = Partial<Omit<Maker, "id">>;

const MAKER_MESSAGES: Record<string, string> = {
  slug: text.badSlug,
  name: text.badName,
  phone: text.badPhone,
  city: text.badCity,
  queueDays: text.badQueue,
  priceList: text.badPrice,
};

export function applyMakerPatch(maker: Maker, patch: MakerPatch): Maker {
  const result = makerSchema.safeParse({ ...maker, ...patch, id: maker.id });
  if (!result.success) throw invalid(MAKER_MESSAGES[String(result.error.issues[0]?.path[0])] ?? text.badDraft);
  return result.data;
}

/** Customers need the amounts for live quotes, not who the maker buys from. */
export function toPublicMaker({ id, slug, name, city, queueDays, priceList }: Maker): PublicMaker {
  const hide = <T,>(value: T): T => {
    if (value === null || typeof value !== "object") return value;
    return Object.fromEntries(
      Object.entries(value).map(([key, inner]) => [key, key === "supplier" ? "" : hide(inner)]),
    ) as T;
  };
  return { id, slug, name, city, queueDays, priceList: hide(priceList) };
}

export function toPublicOrder(order: Order, makerName: string): PublicOrder {
  const { makerId: _makerId, images: _images, ...rest } = order;
  return { ...rest, makerName };
}
