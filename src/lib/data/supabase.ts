import type { SupabaseClient } from "@supabase/supabase-js";
import { DataError, type Maker, type Order, type PublicMaker, type PublicOrder, type PublicQuote, type Repository } from "@/lib/contracts";
import { samplePriceList } from "@/lib/engine";
import { t } from "@/lib/i18n";
import { errorFromBody } from "./api-error";
import { supabasePublishableKey, supabaseUrl } from "./mode";
import { makerRowSchema, orderRowSchema, patchToRow, PHOTO_BUCKET, readPricing, rowToMaker, rowToOrder, type MakerRow } from "./rows";
import { applyMakerPatch, moveStatus, type Pricing } from "./rules";

const text = t.maker.data;
const PHOTO_LINK_SECONDS = 3600;

let client: Promise<SupabaseClient> | undefined;

/** Loaded on first use, so demo mode never downloads supabase-js. */
export function supabase(): Promise<SupabaseClient> {
  client ??= import("@supabase/supabase-js").then(
    ({ createClient }) => createClient(supabaseUrl, supabasePublishableKey),
    () => {
      client = undefined;
      throw new DataError("network", text.network);
    },
  );
  return client;
}

function toDataError(error: { code?: string }): DataError {
  if (error.code === "23505") return new DataError("invalid", text.slugTaken);
  if (error.code === "P0001") return new DataError("invalid", text.badStep);
  if (error.code === "P0002") return new DataError("not-found", text.orderNotFound);
  if (error.code?.startsWith("PGRST3") || error.code === "42501") return new DataError("unauthorized", text.signInAgain);
  return new DataError("network", text.network);
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, init);
  } catch {
    throw new DataError("network", text.network);
  }
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) throw errorFromBody(body);
  return body as T;
}

const orNull = (error: unknown) => {
  if (error instanceof DataError && error.code === "not-found") return null;
  throw error;
};

const postJson = (body: unknown, headers?: Record<string, string>): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json", ...headers },
  body: JSON.stringify(body),
});

async function accessToken(): Promise<string | null> {
  const { data } = await (await supabase()).auth.getSession();
  return data.session?.access_token ?? null;
}

/* Accounts are created by the owner in the Supabase dashboard. */

export async function signIn(email: string, password: string): Promise<void> {
  const { error } = await (await supabase()).auth.signInWithPassword({ email, password });
  if (!error) return;
  if (error.status === 429) throw new DataError("rate-limited", text.rateLimited);
  if (error.status === 400) throw new DataError("unauthorized", text.wrongPassword);
  throw new DataError("network", text.network);
}

export async function signOut(): Promise<void> {
  await (await supabase()).auth.signOut({ scope: "local" });
}

let damagedPrices = false;

/** True when the maker's saved prices could not be read and samples stand in for them. */
export const hasDamagedPrices = () => damagedPrices;

/** A damaged price list must not lock makers out of their orders: they can type it again. */
function readOwnPricing(row: MakerRow): Pricing {
  try {
    const pricing = readPricing(row);
    damagedPrices = false;
    return pricing;
  } catch {
    damagedPrices = true;
    return { priceList: samplePriceList(), queueDays: row.queue_days };
  }
}

/** Customers go through our API routes. Makers read through RLS, which only ever returns their own rows. */
export function createSupabaseRepository(): Repository {
  async function currentMaker(): Promise<Maker | null> {
    if (!(await accessToken())) return null;
    const { data, error } = await (await supabase()).from("makers").select("*").maybeSingle();
    if (error) throw toDataError(error);
    if (!data) throw new DataError("unauthorized", text.noMaker);
    const row = makerRowSchema.parse(data);
    return rowToMaker(row, readOwnPricing(row));
  }

  /** Photo links expire, so they are signed again on every read. */
  async function toOrder(data: unknown): Promise<Order> {
    const row = orderRowSchema.parse(data);
    if (!row.images.length) return rowToOrder(row);
    const { data: links } = await (await supabase()).storage
      .from(PHOTO_BUCKET)
      .createSignedUrls(row.images.map((image) => image.path), PHOTO_LINK_SECONDS);
    return rowToOrder(row, Object.fromEntries((links ?? []).map((link) => [link.path, link.signedUrl])));
  }

  async function getOrder(id: string): Promise<Order | null> {
    if (!/^[0-9a-f-]{36}$/.test(id)) return null;
    const { data, error } = await (await supabase()).from("orders").select("*").eq("id", id).maybeSingle();
    if (error) throw toDataError(error);
    return data ? toOrder(data) : null;
  }

  return {
    mode: "supabase",

    getPublicMaker: (slug) => api<PublicMaker>(`/api/makers/${encodeURIComponent(slug)}`).catch(orNull),
    getQuotes: (slug, spec) => api<PublicQuote[]>(`/api/makers/${encodeURIComponent(slug)}/quotes`, postJson(spec)),
    createOrder: (draft) => api<PublicOrder>("/api/orders", postJson(draft)),
    getOrderByToken: (token) => api<PublicOrder>(`/api/track/${encodeURIComponent(token)}`).catch(orNull),

    getCurrentMaker: currentMaker,

    async saveMaker(patch) {
      const maker = await currentMaker();
      if (!maker) throw new DataError("unauthorized", text.signInAgain);
      const next = applyMakerPatch(maker, patch);
      const changed = Object.keys(patch) as (keyof typeof patch)[];
      const row = patchToRow(Object.fromEntries(changed.map((key) => [key, next[key]])));
      const { data, error } = await (await supabase()).from("makers").update(row).eq("id", maker.id).select("*").single();
      if (error) throw toDataError(error);
      const saved = makerRowSchema.parse(data);
      return rowToMaker(saved, readOwnPricing(saved));
    },

    async listOrders() {
      const { data, error } = await (await supabase()).from("orders").select("*").order("created_at", { ascending: false });
      if (error) throw toDataError(error);
      return data.map((row) => rowToOrder(orderRowSchema.parse(row)));
    },

    getOrder,

    async setOrderStatus(id, status) {
      const order = await getOrder(id);
      if (!order) throw new DataError("not-found", text.orderNotFound);
      // Clear messages here, the real check is in the database function.
      moveStatus(order, status, new Date().toISOString());
      const { data, error } = await (await supabase()).rpc("set_order_status", { p_order: id, p_status: status }).single();
      if (error) throw toDataError(error);
      // Tells the customer in Telegram. Not waited for: the order has moved either way.
      const token = await accessToken();
      if (token) void fetch(`/api/orders/${id}/notify`, { method: "POST", keepalive: true, headers: { Authorization: `Bearer ${token}` } }).catch(() => {});
      return toOrder(data);
    },

    async saveSiteMeasurement(id, room, spec) {
      const token = await accessToken();
      if (!token) throw new DataError("unauthorized", text.signInAgain);
      const saved = await api<Order>(
        `/api/orders/${encodeURIComponent(id)}/measurement`,
        postJson({ room, spec }, { Authorization: `Bearer ${token}` }),
      );
      return (await getOrder(id)) ?? saved;
    },
  };
}
