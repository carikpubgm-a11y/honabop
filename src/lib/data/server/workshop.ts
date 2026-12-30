import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { DataError, type MakerSite } from "@/lib/contracts";
import { t } from "@/lib/i18n";
import { supabaseUrl } from "../mode";
import { parseDemoRequest } from "../workshop-rules";
import { rowToSite } from "../workshop-rows";
import { makerBySlug, secretKey } from "./store";

/** Bypasses RLS: every query made with it must filter by itself. */
const admin = (): SupabaseClient =>
  createClient(supabaseUrl, secretKey(), { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });

/** Never logs `message` or `details`: Postgres quotes the failing row in them. */
function fail(action: string, error: { code?: string }): never {
  console.error("supabase error", action, error.code ?? "no code");
  throw new DataError("network", t.maker.data.network);
}

/** null: this maker has not set up a shop, the page then shows the plain configurator. */
export async function siteBySlug(slug: string): Promise<MakerSite | null> {
  const maker = await makerBySlug(slug);
  const { data, error } = await admin().from("maker_sites").select("*").eq("maker_id", maker.id).maybeSingle();
  if (error) fail("find site", error);
  return rowToSite(data);
}

export async function saveDemoRequest(input: unknown): Promise<void> {
  const { error } = await admin().from("demo_requests").insert(parseDemoRequest(input));
  // The same open request again: a double tap, nothing new to save.
  if (error && error.code !== "23505") fail("save demo request", error);
}
