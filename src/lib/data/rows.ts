import { z } from "zod";
import { imageRefSchema, makerSchema, orderSchema, priceListSchema, type Maker, type Order } from "@/lib/contracts";
import { samplePriceList } from "./engine-fixture";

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
  price_list: priceListSchema.nullable(),
});
export type MakerRow = z.infer<typeof makerRowSchema>;

export const rowToMaker = (row: MakerRow): Maker =>
  makerSchema.parse({
    id: row.id,
    slug: row.slug,
    name: row.name,
    phone: row.phone,
    city: row.city,
    queueDays: row.queue_days,
    priceList: row.price_list ?? samplePriceList(),
  });

export const makerToRow = (maker: Maker) => ({
  slug: maker.slug,
  name: maker.name,
  phone: maker.phone,
  city: maker.city,
  queue_days: maker.queueDays,
  price_list: maker.priceList,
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
});
export type OrderRow = z.infer<typeof orderRowSchema>;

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
});
