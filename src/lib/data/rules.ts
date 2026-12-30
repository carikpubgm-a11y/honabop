import {
  DEFAULT_HARDWARE_RULES,
  DataError,
  ORDER_STATUSES,
  TIERS,
  makerSchema,
  orderDraftSchema,
  roomInputSchema,
  variantSchema,
  furnitureSpecSchema,
  type HardwareRules,
  type Issue,
  type Maker,
  type Order,
  type OrderDraft,
  type OrderStatus,
  type PriceList,
  type PublicMaker,
  type PublicOrder,
  type PublicQuote,
  type Quote,
  type RoomInput,
  type TierSelection,
  type FurnitureSpec,
} from "@/lib/contracts";
import { todayIso } from "@/lib/format";
import { t } from "@/lib/i18n";
import { buildFurniture, checkFit, quote, specForSelection } from "@/lib/engine";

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
export function parseDraft(input: unknown): OrderDraft {
  const result = orderDraftSchema.safeParse(input);
  if (!result.success) {
    const path = result.error.issues[0]?.path ?? [];
    throw invalid(DRAFT_MESSAGES[path.slice(0, 2).join(".")] ?? DRAFT_MESSAGES[String(path[0])] ?? text.badDraft);
  }
  if (!result.data.images.every((image) => IMAGE_DATA_URL.test(image.url))) throw invalid(text.badImages);
  return result.data;
}

/**
 * Tells a repeated tap from a different order with the same key. Not a security
 * hash: whoever sends the key also wrote the content.
 */
export function fingerprint(draft: OrderDraft): string {
  const { idempotencyKey: _key, ...content } = draft;
  const json = JSON.stringify(content);
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < json.length; i++) {
    const code = json.charCodeAt(i);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  return `${json.length}-${(a >>> 0).toString(16)}-${(b >>> 0).toString(16)}`;
}

export function assertSameOrder(storedFingerprint: string, draft: OrderDraft) {
  if (storedFingerprint !== fingerprint(draft)) throw new DataError("conflict", text.conflict);
}

export interface Pricing {
  priceList: PriceList;
  queueDays: number;
  /** The hinges, runners and legs of the price must be the ones on the maker's list. */
  hardwareRules?: HardwareRules;
}

/** The only place where the size and price of a stored order come from. */
export function priceOrder(
  room: RoomInput,
  requested: FurnitureSpec,
  selection: TierSelection,
  { priceList, queueDays, hardwareRules }: Pricing,
): { spec: FurnitureSpec; quote: Quote } {
  // The room decides how it is mounted, so the cutting lock cannot be bypassed.
  const spec = specForSelection({ ...requested, mount: room.mount }, selection);
  const build = buildFurniture(spec, hardwareRules);
  const problem = build.errors[0] ?? checkFit(room, spec).errors[0];
  if (problem) throw invalid(issueText(problem));
  if (!build.ok) throw invalid(text.cannotBuild);
  return { spec, quote: quote(build, priceList, selection, queueDays) };
}

/** A new order at today's prices, only if they are the ones the customer agreed to. */
export function priceDraft(draft: OrderDraft, pricing: Pricing, today: string = todayIso()) {
  if (draft.customer.preferredDate < today) throw invalid(text.pastDate);
  const priced = priceOrder(draft.room, draft.spec, draft.selection, pricing);
  if (priced.quote.total !== draft.expectedTotal) throw new DataError("price-changed", text.priceChanged);
  return priced;
}

const toPublicQuote = ({ selection, total, leadDays, isSample }: Quote): PublicQuote => ({
  selection,
  total,
  leadDays,
  isSample,
});

export function quoteVariants(input: unknown, { priceList, queueDays, hardwareRules }: Pricing): PublicQuote[] {
  const spec = furnitureSpecSchema.safeParse(input);
  if (!spec.success) throw invalid(text.badSize);
  const build = buildFurniture(spec.data, hardwareRules);
  if (!build.ok) throw invalid(build.errors[0] ? issueText(build.errors[0]) : text.cannotBuild);
  return TIERS.flatMap((tier) =>
    variantSchema.options.map(({ value: variant }) => toPublicQuote(quote(build, priceList, { tier, variant }, queueDays))),
  );
}

/** Final sizes after measuring on site. The price changes only if the wardrobe does. */
export function remeasure(order: Order, roomInput: unknown, specInput: unknown, pricing: Pricing) {
  if (ORDER_STATUSES.indexOf(order.status) >= ORDER_STATUSES.indexOf("cut")) throw invalid(text.alreadyCut);
  const room = roomInputSchema.safeParse(roomInput);
  const requested = furnitureSpecSchema.safeParse(specInput);
  if (!room.success || !requested.success) throw invalid(text.badSize);
  const next = priceOrder(room.data, requested.data, order.selection, pricing);
  // Through the schema: a jsonb column does not keep the order of keys.
  const canonical = (spec: FurnitureSpec) => JSON.stringify(furnitureSpecSchema.parse(spec));
  const sameSpec = canonical(order.spec) === canonical(next.spec);
  // Nothing can be printed before the first measurement, so that one is still the first copy.
  const again = order.siteMeasured && !sameSpec;
  return {
    room: room.data,
    spec: next.spec,
    quote: sameSpec ? order.quote : next.quote,
    siteMeasured: true,
    ...(order.revision !== undefined && { revision: order.revision + (again ? 1 : 0) }),
  };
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

/** An order keeps the rules it is cut by. Taken back from "cut", it follows the maker's rules again. */
export function rulesAfterMove(from: OrderStatus, to: OrderStatus, current: HardwareRules = DEFAULT_HARDWARE_RULES): Pick<Order, "cutRules"> {
  if (from === "accepted" && to === "cut") return { cutRules: current };
  return from === "cut" && to === "accepted" ? { cutRules: undefined } : {};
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

/* What leaves for customers is listed field by field: purchase prices, labour percent and quote lines stay here. */

export const toPublicMaker = ({ id, slug, name, city }: PublicMaker): PublicMaker => ({ id, slug, name, city });

export function toPublicOrder(order: Order, makerName: string): PublicOrder {
  const { makerId: _makerId, images: _images, cutRules: _cutRules, quote, ...rest } = order;
  return { ...rest, quote: toPublicQuote(quote), makerName };
}
