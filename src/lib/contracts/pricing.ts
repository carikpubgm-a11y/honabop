import { z } from "zod";
import { materialIdSchema, tierSchema, type MaterialId, type TierSelection } from "./materials";

/** Whole so'm. */
const som = z.number().int().min(0).max(1_000_000_000);

export const priceEntrySchema = z.object({
  amount: som,
  /** ISO date (YYYY-MM-DD) when the maker last checked it. null: never, still a sample. */
  updatedAt: z.iso.date().nullable(),
  supplier: z.string().max(80),
});
export type PriceEntry = z.infer<typeof priceEntrySchema>;

/** Rough guesses for what V2 added, so that a price list saved by V1 still opens. */
const V2_ENTRIES = {
  "worktop-oak": { amount: 420_000, updatedAt: null, supplier: "" },
  "worktop-stone": { amount: 1_400_000, updatedAt: null, supplier: "" },
} satisfies Partial<Record<MaterialId, PriceEntry>>;
export const SAMPLE_FITTINGS = {
  leg: { amount: 12_000, updatedAt: null, supplier: "" },
  wallBracket: { amount: 6_000, updatedAt: null, supplier: "" },
} satisfies Record<string, PriceEntry>;

export const priceListSchema = z.object({
  /** Per sheet for "sheet" materials, per m2 for "area" materials. */
  materials: z.preprocess(
    (saved) => (typeof saved === "object" && saved !== null ? { ...V2_ENTRIES, ...saved } : saved),
    z.record(materialIdSchema, priceEntrySchema),
  ),
  /** Hardware depends on the tier: simple, soft-close, branded full extension. */
  hardware: z.record(
    tierSchema,
    z.object({ hinge: priceEntrySchema, slidePair: priceEntrySchema, handle: priceEntrySchema }),
  ),
  /** Hanging rail, each. */
  rail: priceEntrySchema,
  /** Per metre. */
  edgeBody: priceEntrySchema,
  edgeFront: priceEntrySchema,
  /** Sawing, per sheet. */
  cutting: priceEntrySchema,
  /** Maker's work, percent of everything bought and sawn. */
  laborPercent: z.number().int().min(0).max(300),
  delivery: priceEntrySchema,
  installation: priceEntrySchema,
  /** Each. Screws, pins and nails are part of the maker's work and are listed, not priced. */
  fittings: z.object({ leg: priceEntrySchema, wallBracket: priceEntrySchema }).default(SAMPLE_FITTINGS),
  /** false until the maker confirms: "namuna narx" must be shown everywhere. */
  confirmed: z.boolean(),
});
export type PriceList = z.infer<typeof priceListSchema>;

/** A price older than this is marked in the maker's list. */
export const PRICE_STALE_DAYS = 14;

/** Starting guess, working days, without the maker's queue. */
export const LEAD_DAYS = { economy: 7, medium: 10, premium: 15 } as const;

export const quoteLineKeySchema = z.enum([
  "sheets",
  "area",
  "hdf",
  "edge",
  "hardware",
  /** Legs and wall brackets. Never on a V1 wardrobe: its agreed price must not change. */
  "fittings",
  "cutting",
  "labor",
  "delivery",
  "installation",
]);
export type QuoteLineKey = z.infer<typeof quoteLineKeySchema>;

export const quoteLineSchema = z.object({
  key: quoteLineKeySchema,
  material: materialIdSchema.optional(),
  /** e.g. sheets, metres, m2, pieces. May be fractional; money never is. */
  qty: z.number(),
  unit: z.enum(["sheet", "m2", "m", "piece", "percent", "job"]),
  amount: som,
});
export type QuoteLine = z.infer<typeof quoteLineSchema>;

export const quoteSchema = z.object({
  selection: z.object({ tier: tierSchema, variant: z.union([z.literal(1), z.literal(2), z.literal(3)]) }),
  lines: z.array(quoteLineSchema),
  /** Exactly the sum of `lines[].amount`. */
  total: som,
  /** Working days, the maker's queue included. */
  leadDays: z.number().int().min(0),
  sheetCount: z.number().int().min(0),
  /** True while the price list is not confirmed by the maker. */
  isSample: z.boolean(),
});
export type Quote = z.infer<typeof quoteSchema>;

export type { MaterialId, TierSelection };
