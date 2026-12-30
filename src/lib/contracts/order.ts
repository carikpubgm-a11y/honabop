import { z } from "zod";
import { roomInputSchema } from "./wardrobe";
import { furnitureSpecSchema } from "./furniture";
import { hardwareRulesSchema } from "./hardware";
import { tierSelectionSchema } from "./materials";
import { priceListSchema, quoteSchema, type Quote } from "./pricing";

export const orderStatusSchema = z.enum(["new", "accepted", "cut", "assembled", "delivering", "installed"]);
export type OrderStatus = z.infer<typeof orderStatusSchema>;
/** In the order they happen. */
export const ORDER_STATUSES = orderStatusSchema.options;

/**
 * Stored as +998XXXXXXXXX. Nine digits are a local number. A number typed with
 * "+" must be complete and Uzbek: guessing would save a wrong contact.
 * No Uzbek area or operator code starts with 0 or 1.
 */
export const phoneSchema = z
  .string()
  .transform((v) => v.replace(/[\s().-]/g, ""))
  .transform((v) => (/^\d{9}$/.test(v) ? `+998${v}` : /^998\d{9}$/.test(v) ? `+${v}` : v))
  .pipe(z.string().regex(/^\+998[2-9]\d{8}$/));

export const customerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: phoneSchema,
  address: z.string().trim().min(5).max(300),
  floor: z.number().int().min(0).max(60),
  hasLift: z.boolean(),
  /** YYYY-MM-DD */
  preferredDate: z.iso.date(),
  note: z.string().trim().max(1000),
});
export type Customer = z.infer<typeof customerSchema>;

export const IMAGE_LIMITS = {
  types: ["image/jpeg", "image/png", "image/webp"],
  /** Per image, after the browser has downscaled it. */
  maxBytes: 600_000,
  maxCount: 3,
} as const;

export const imageRefSchema = z.object({
  id: z.string().max(100),
  type: z.enum(IMAGE_LIMITS.types),
  /** data: URL in demo mode, signed https URL with Supabase. */
  url: z.string().max(900_000),
});
export type ImageRef = z.infer<typeof imageRefSchema>;

/** What the customer sends. The price is always recalculated on receipt. */
export const orderDraftSchema = z.object({
  makerSlug: z.string().min(1).max(60),
  room: roomInputSchema,
  spec: furnitureSpecSchema,
  selection: tierSelectionSchema,
  customer: customerSchema,
  images: z.array(imageRefSchema).max(IMAGE_LIMITS.maxCount),
  measurementsConfirmed: z.literal(true),
  /**
   * The total the customer agreed to. Never stored: if the recalculated total
   * differs, the order is refused with "price-changed" and nothing is saved.
   */
  expectedTotal: z.number().int().min(0),
  /**
   * Same key, same content: the order that already exists, so a double tap does
   * not create two. Same key, other content: "conflict".
   */
  idempotencyKey: z.uuid(),
});
export type OrderDraft = z.infer<typeof orderDraftSchema>;

export const orderSchema = z.object({
  id: z.string(),
  /** Human-readable, e.g. X-1042. */
  number: z.string(),
  makerId: z.string(),
  /** Secret part of the customer's link /b/[token]. */
  token: z.string(),
  status: orderStatusSchema,
  history: z.array(z.object({ status: orderStatusSchema, at: z.iso.datetime() })),
  createdAt: z.iso.datetime(),
  room: roomInputSchema,
  spec: furnitureSpecSchema,
  selection: tierSelectionSchema,
  /** Snapshot at the moment of ordering. */
  quote: quoteSchema,
  customer: customerSchema,
  images: z.array(imageRefSchema),
  /**
   * Wall-to-wall orders: the cutting plan stays locked until the maker has
   * measured on site and saved the final spec. Always true for freestanding.
   */
  siteMeasured: z.boolean(),
  /**
   * How many times the furniture changed after its drawings could be printed: 0
   * for the first copy. Counted where the measurement is saved, never sent by a
   * browser. Absent: an order from before this was counted, so nobody knows.
   */
  revision: z.number().int().min(0).optional(),
  /**
   * The maker's fastener rules at the moment the order was cut: its holes are
   * drilled by them, whatever the maker changes later. Written where the status
   * is saved, never sent by a browser. Absent: not cut yet, or cut before rules
   * were kept, and then the rules of today are used.
   */
  cutRules: hardwareRulesSchema.optional(),
});
export type Order = z.infer<typeof orderSchema>;

export const makerSchema = z.object({
  id: z.string(),
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).min(3).max(40),
  name: z.string().trim().min(2).max(80),
  phone: phoneSchema.nullable(),
  city: z.string().trim().max(80),
  /** Working days until a new order can be started. */
  queueDays: z.number().int().min(0).max(120),
  priceList: priceListSchema,
  /** Absent: the unconfirmed defaults. */
  hardwareRules: hardwareRulesSchema.optional(),
});
export type Maker = z.infer<typeof makerSchema>;
/** What a customer may see. Purchase prices and labour percent stay with the maker. */
export type PublicMaker = Pick<Maker, "id" | "slug" | "name" | "city">;
/** Without the lines: they would reveal what the maker pays and earns. */
export type PublicQuote = Pick<Quote, "selection" | "total" | "leadDays" | "isSample">;

/** What the customer sees through the secret link. */
export type PublicOrder = Omit<Order, "makerId" | "images" | "quote" | "cutRules"> & { makerName: string; quote: PublicQuote };
