import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { DataError, IMAGE_LIMITS, makerSchema, type ImageRef, type Order, type OrderDraft, type PublicOrder } from "@/lib/contracts";
import { t } from "@/lib/i18n";
import { supabasePublishableKey, supabaseUrl } from "../mode";
import { newId, newToken } from "../random";
import {
  makerRowSchema,
  orderRowSchema,
  PHOTO_BUCKET,
  readPricing,
  rowToOrder,
  type MakerRow,
  type OrderRow,
  type StoredImage,
} from "../rows";
import { assertSameOrder, fingerprint, parseDraft, priceDraft, remeasure, toPublicOrder } from "../rules";

const text = t.maker.data;
const stateless = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };

export function secretKey(): string {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) {
    console.error("SUPABASE_SECRET_KEY is not set");
    throw new DataError("network", text.network);
  }
  return key;
}

/** Bypasses RLS: every query made with it must filter by itself. */
const admin = (): SupabaseClient => createClient(supabaseUrl, secretKey(), stateless);

/** Never logs `message` or `details`: Postgres quotes the failing row in them. */
function fail(action: string, error: { code?: string } | null): never {
  console.error("supabase error", action, error?.code ?? "no code");
  throw new DataError("network", text.network);
}

export async function hitRateLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const { data, error } = await admin().rpc("hit_rate_limit", { p_key: key, p_limit: limit, p_window_seconds: windowSeconds });
  if (error) fail("rate limit", error);
  return data === true;
}

async function findMaker(by: { slug: string } | { id: string }): Promise<MakerRow | null> {
  const { data, error } = await admin().from("makers").select("*").match(by).maybeSingle();
  if (error) fail("find maker", error);
  return data ? makerRowSchema.parse(data) : null;
}

/** From an address: anything that cannot be a slug is simply not found. */
export async function makerBySlug(input: string): Promise<MakerRow> {
  const slug = makerSchema.shape.slug.safeParse(input);
  const maker = slug.success ? await findMaker({ slug: slug.data }) : null;
  if (!maker) throw new DataError("not-found", text.makerNotFound);
  return maker;
}

const SIGNATURES: Record<ImageRef["type"], (bytes: Buffer) => boolean> = {
  "image/jpeg": (b) => b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])),
  "image/png": (b) => b.subarray(0, 8).equals(Buffer.from("\x89PNG\r\n\x1a\n", "latin1")),
  "image/webp": (b) => b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP",
};

function decodeImage({ type, url }: ImageRef): { type: ImageRef["type"]; bytes: Buffer } {
  const bytes = Buffer.from(url.slice(url.indexOf(",") + 1), "base64");
  if (bytes.length > IMAGE_LIMITS.maxBytes || !SIGNATURES[type](bytes)) throw new DataError("invalid", text.badImages);
  return { type, bytes };
}

/** The order this draft already became, if any. */
async function findRepeated(makerId: string, draft: OrderDraft): Promise<OrderRow | null> {
  const { data, error } = await admin()
    .from("orders")
    .select("*")
    .match({ maker_id: makerId, idempotency_key: draft.idempotencyKey })
    .maybeSingle();
  if (error) fail("find repeated order", error);
  if (!data) return null;
  const row = orderRowSchema.parse(data);
  assertSameOrder(row.fingerprint, draft);
  return row;
}

export async function placeOrder(input: unknown): Promise<PublicOrder> {
  const draft = parseDraft(input);
  const maker = await findMaker({ slug: draft.makerSlug });
  if (!maker) throw new DataError("not-found", text.makerNotFound);
  if (maker.user_id === null) throw new DataError("invalid", text.sampleMaker);

  const repeated = await findRepeated(maker.id, draft);
  if (repeated) return toPublicOrder(rowToOrder(repeated), maker.name);

  const { spec, quote } = priceDraft(draft, readPricing(maker));
  const files = draft.images.map(decodeImage);
  const id = newId();
  const db = admin();
  const bucket = db.storage.from(PHOTO_BUCKET);
  const images: StoredImage[] = [];
  const removePhotos = async () => {
    if (images.length) await bucket.remove(images.map((image) => image.path));
  };

  for (const { type, bytes } of files) {
    const imageId = newId();
    const path = `${maker.id}/${id}/${imageId}.${type.slice("image/".length)}`;
    const { error } = await bucket.upload(path, bytes, { contentType: type });
    if (error) {
      await removePhotos();
      fail("upload photo", null);
    }
    images.push({ id: imageId, type, path });
  }

  const { data, error } = await db
    .rpc("create_order", {
      p_id: id,
      p_maker: maker.id,
      p_key: draft.idempotencyKey,
      p_fingerprint: fingerprint(draft),
      p_token: newToken(),
      p_room: draft.room,
      p_spec: spec,
      p_selection: draft.selection,
      p_quote: quote,
      p_customer: draft.customer,
      p_images: images,
      p_site_measured: draft.room.mount === "freestanding",
    })
    .single();
  if (error) {
    await removePhotos();
    fail("create order", error);
  }
  const row = orderRowSchema.parse(data);
  // Another request with the same key got there first.
  if (row.id !== id) {
    await removePhotos();
    assertSameOrder(row.fingerprint, draft);
  }
  return toPublicOrder(rowToOrder(row), maker.name);
}

export async function findOrderByToken(token: string): Promise<PublicOrder | null> {
  const { data, error } = await admin().from("orders").select("*").eq("token", token).maybeSingle();
  if (error) fail("find order", error);
  if (!data) return null;
  const order = rowToOrder(orderRowSchema.parse(data));
  const maker = await findMaker({ id: order.makerId });
  return toPublicOrder(order, maker?.name ?? "");
}

/** The maker's own access token decides through RLS whether the order is theirs. */
export async function saveMeasurement(id: string, accessToken: string, room: unknown, spec: unknown, tries = 3): Promise<Order> {
  const asMaker = createClient(supabaseUrl, supabasePublishableKey, {
    ...stateless,
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
  const own = await asMaker.from("orders").select("*").eq("id", id).maybeSingle();
  if (own.error) throw new DataError("unauthorized", text.signInAgain);
  if (!own.data) throw new DataError("not-found", text.orderNotFound);
  const order = rowToOrder(orderRowSchema.parse(own.data));
  const maker = await findMaker({ id: order.makerId });
  if (!maker) throw new DataError("not-found", text.makerNotFound);

  const next = remeasure(order, room, spec, readPricing(maker));
  const { room: measured, spec: built, quote, siteMeasured, revision } = next;
  const change = { room: measured, spec: built, quote, site_measured: siteMeasured, ...(revision !== undefined && { revision }) };
  const update = admin().from("orders").update(change).eq("id", order.id).in("status", ["new", "accepted"]);
  // Two windows at once must not both make the same number out of the same copy.
  const { data, error } = await (order.revision === undefined ? update : update.eq("revision", order.revision)).select("*").maybeSingle();
  if (error) fail("save measurement", error);
  // Changed or cut in the meantime: looked at again, which also says it when it was cut.
  if (!data) return tries > 1 ? saveMeasurement(id, accessToken, room, spec, tries - 1) : fail("save measurement", null);
  return rowToOrder(orderRowSchema.parse(data));
}
