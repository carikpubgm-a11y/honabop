import { DataError } from "@/lib/contracts";
import { t } from "@/lib/i18n";
import { dataMode } from "./mode";
import { supabase } from "./supabase";

/** The bot's name without "@". null: no bot, or demo mode where nobody could be written to. */
export const telegramBot: string | null =
  dataMode === "supabase" ? process.env.NEXT_PUBLIC_TELEGRAM_BOT?.trim().replace(/^@/, "") || null : null;

const startLink = (payload: string) => `https://t.me/${telegramBot}?start=${payload}`;

/** For the customer: whoever holds the order's link may follow it. */
export const followLink = (orderToken: string) => startLink(`o_${orderToken}`);

function check({ error }: { error: { code?: string } | null }): void {
  if (!error) return;
  if (error.code?.startsWith("PGRST3") || error.code === "42501") throw new DataError("unauthorized", t.maker.data.signInAgain);
  throw new DataError("network", t.maker.data.network);
}

/* For the signed-in maker, through RLS: only ever their own row. */

export async function isTelegramConnected(makerId: string): Promise<boolean> {
  const answer = await (await supabase()).from("telegram_makers").select("maker_id").eq("maker_id", makerId).maybeSingle();
  check(answer);
  return answer.data !== null;
}

/** A link that connects whoever opens it first, within 15 minutes. */
export async function connectLink(): Promise<string> {
  const answer = await (await supabase()).rpc("telegram_new_code");
  check(answer);
  return startLink(`m_${String(answer.data)}`);
}

export async function disconnectTelegram(makerId: string): Promise<void> {
  check(await (await supabase()).from("telegram_makers").delete().eq("maker_id", makerId));
}
