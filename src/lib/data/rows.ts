import { z } from "zod";
import { DataError, hardwareRulesSchema, imageRefSchema, makerSchema, orderSchema, priceListSchema, type Maker, type Order } from "@/lib/contracts";
import { t } from "@/lib/i18n";
import { samplePriceList } from "@/lib/engine";
import type { MakerPatch, Pricing } from "./rules";

/* Database rows as PostgREST returns them. */

/** PostgREST writes "+00:00" where the contract wants "Z". */
const timestamp = z.union([z.string(), z.date()]).transform((v) => new Date(v).toISOString());

export const makerRowSchema = z.object({
  id: z.string(),
  user_id: z.string().nullable(),
  slug: z.string(),
  name: z.string(),
  phone: z.string().nullable(),
  city: z.string(),
  queue_days: z.number(),
  /** The owner can write it through PostgREST, so it is checked in readPricing. */
  price_list: z.unknown(),
  /** null or no such column yet: the unconfirmed defaults. */
  hardware_rules: z.unknown(),
});
export type MakerRow = z.infer<typeof makerRowSchema>;

export function readPricing({ price_list, queue_days, hardware_rules }: MakerRow): Pricing {
  const priceList = priceListSchema.safeParse(price_list ?? samplePriceList());
  const rules = hardwareRulesSchema.optional().safeParse(hardware_rules ?? undefined);
  if (!priceList.success || !rules.success) throw new DataError("invalid", t.maker.data.pricesDamaged);
  return { priceList: priceList.data, queueDays: queue_days, ...(rules.data && { hardwareRules: rules.data }) };
}

export const rowToMaker = (row: MakerRow, pricing: Pricing): Maker =>
  makerSchema.parse({ id: row.id, slug: row.slug, name: row.name, phone: row.phone, city: row.city, ...pricing });

/** Only what was changed, so that saving a phone number never touches the prices. */
export const patchToRow = ({ queueDays, priceList, hardwareRules, ...rest }: MakerPatch) => ({
  ...rest,
  ...(queueDays !== undefined && { queue_days: queueDays }),
  ...(priceList !== undefined && { price_list: priceList }),
  ...(hardwareRules !== undefined && { hardware_rules: hardwareRules }),
});

export const PHOTO_BUCKET = "order-photos";

const storedImageSchema = imageRefSchema.omit({ url: true }).extend({ path: z.string() });
export type StoredImage = z.infer<typeof storedImageSchema>;

const { room, spec, selection, quote, customer, status, history } = orderSchema.shape;

export const orderRowSchema = z.object({
  id: z.string(),
  maker_id: z.string(),
  number: z.number(),
  token: z.string(),
  status,
  history,
  created_at: timestamp,
  room,
  spec,
  selection,
  quote,
  customer,
  images: z.array(storedImageSchema),
  site_measured: z.boolean(),
  /** null or no such column yet: placed before changes were counted. */
  revision: z.number().int().min(0).nullish(),
  /** Copied by the database from the maker. null or no such column yet: see Order.cutRules. */
  cut_rules: z.unknown(),
  fingerprint: z.string(),
});
export type OrderRow = z.infer<typeof orderRowSchema>;

/** What cannot be read must not hide the order: it is then counted by the rules of today. */
const readCutRules = (value: unknown): Pick<Order, "cutRules"> => {
  const rules = hardwareRulesSchema.safeParse(value);
  return rules.success ? { cutRules: rules.data } : {};
};

/** `signedUrls` by storage path. Photos without one are left out. */
export const rowToOrder = (row: OrderRow, signedUrls: Record<string, string> = {}): Order => ({
  id: row.id,
  number: `X-${row.number}`,
  makerId: row.maker_id,
  token: row.token,
  status: row.status,
  history: row.history,
  createdAt: row.created_at,
  room: row.room,
  spec: row.spec,
  selection: row.selection,
  quote: row.quote,
  customer: row.customer,
  images: row.images.flatMap(({ id, type, path }) => (signedUrls[path] ? [{ id, type, url: signedUrls[path] }] : [])),
  siteMeasured: row.site_measured,
  ...(typeof row.revision === "number" && { revision: row.revision }),
  ...readCutRules(row.cut_rules),
});
