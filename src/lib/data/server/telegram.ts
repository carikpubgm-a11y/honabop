import "server-only";
import { timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { after } from "next/server";
import { z } from "zod";
import { DataError, kindOf, orderStatusSchema, type OrderStatus, type PublicOrder } from "@/lib/contracts";
import { formatMm, formatNumber, formatSom } from "@/lib/format";
import { t } from "@/lib/i18n";
import { siteUrl } from "@/lib/site";
import { callTelegram, TelegramError, webhookSecret } from "@/lib/telegram";
import { supabasePublishableKey, supabaseUrl } from "../mode";
import { orderRowSchema, rowToOrder } from "../rows";
import { secretKey } from "./store";

const text = t.telegram.bot;
const stateless = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const botToken = () => process.env.TELEGRAM_BOT_TOKEN || null;

/** Bypasses RLS: the functions it calls filter by themselves. */
async function rpc(name: string, args: Record<string, unknown>): Promise<unknown> {
  const { data, error } = await createClient(supabaseUrl, secretKey(), stateless).rpc(name, args);
  if (error) {
    console.error("supabase error", name, error.code ?? "no code");
    throw new DataError("network", t.maker.data.network);
  }
  return data;
}

interface Letter {
  text: string;
  button?: { text: string; path: string };
}

async function send(token: string, chat: number, letter: Letter): Promise<void> {
  const url = letter.button ? `${siteUrl()}${letter.button.path}` : "";
  await callTelegram(token, "sendMessage", {
    chat_id: chat,
    text: letter.text,
    // Telegram refuses the whole message when a button leads to plain http.
    ...(letter.button && url.startsWith("https://")
      ? { reply_markup: { inline_keyboard: [[{ text: letter.button.text, url }]] } }
      : {}),
  });
}

/** Once per order and status, whoever asks and however often. */
async function announce(token: string, orderId: string, status: OrderStatus, letter: Letter): Promise<void> {
  const chats = z.array(z.number()).parse(await rpc("telegram_claim", { p_order: orderId, p_status: status }));
  if (!chats.length) return;
  const results = await Promise.allSettled(
    chats.map(async (chat) => {
      try {
        await send(token, chat, letter);
      } catch (error) {
        // The person blocked the bot: the same as /stop.
        if (!(error instanceof TelegramError) || error.status !== 403) throw error;
        await rpc("telegram_disconnect", { p_chat: chat });
      }
    }),
  );
  const failed = results.find((result) => result.status === "rejected");
  if (failed) console.error("telegram not sent", failed.reason instanceof TelegramError ? failed.reason.status : "unknown");
  if (results.every((result) => result.status === "rejected")) await rpc("telegram_release", { p_order: orderId, p_status: status });
}

/** After the answer has gone out: Telegram being slow or down must not hold up or break an order. */
function later(task: (token: string) => Promise<void>): void {
  const token = botToken();
  if (!token) return;
  after(() => task(token).catch((error: unknown) => console.error("telegram error", error instanceof Error ? error.name : "unknown")));
}

/** The customer's name, phone and address are left out: the maker reads them in the cabinet. */
export function announceNewOrder({ id, number, spec, quote }: PublicOrder): void {
  const size = `${formatNumber(spec.width)} × ${formatNumber(spec.height)} × ${formatMm(spec.depth)}`;
  const price = `${formatSom(quote.total)}${quote.isSample ? ` (${t.telegram.samplePrice})` : ""}`;
  later((token) =>
    announce(token, id, "new", {
      text: text.newOrder(number, t.engine.kinds[kindOf(spec)], size, price),
      button: { text: text.openOrder, path: `/usta/buyurtma/${id}` },
    }),
  );
}

/** The browser only says "look at this order". Whose it is and how far it got comes from the database. */
export async function announceStatus(id: string, accessToken: string): Promise<void> {
  const asMaker = createClient(supabaseUrl, supabasePublishableKey, {
    ...stateless,
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
  const { data, error } = await asMaker.from("orders").select("*").eq("id", id).maybeSingle();
  if (error) throw new DataError("unauthorized", t.maker.data.signInAgain);
  if (!data) throw new DataError("not-found", t.maker.data.orderNotFound);
  const { number, status, token: orderToken } = rowToOrder(orderRowSchema.parse(data));
  if (status === "new") return;
  later((token) =>
    announce(token, id, status, {
      text: text.status(number, t.configurator.status.statuses[status].title),
      button: { text: text.openOrder, path: `/b/${orderToken}` },
    }),
  );
}

export function isFromTelegram(request: Request): boolean {
  const token = botToken();
  if (!token) return false;
  const expected = Buffer.from(webhookSecret(token));
  const given = Buffer.from(request.headers.get("x-telegram-bot-api-secret-token") ?? "");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Only what is read. Groups are not answered: a customer's order is nobody else's business. */
const updateSchema = z.object({
  message: z.object({ text: z.string(), chat: z.object({ id: z.number().int(), type: z.literal("private") }) }),
});
const followedSchema = z.object({ number: z.number(), status: orderStatusSchema }).nullable();

async function reply(message: string, chat: number): Promise<Letter> {
  const [command, payload = ""] = message.trim().split(/\s+/);
  if (command === "/stop") {
    await rpc("telegram_disconnect", { p_chat: chat });
    return { text: text.stopped };
  }
  const [, kind, key] = (command === "/start" && /^([mo])_([\w-]{32,62})$/.exec(payload)) || [];
  if (kind === "m") {
    const name = z.string().nullable().parse(await rpc("telegram_connect_maker", { p_code: key, p_chat: chat }));
    return { text: name === null ? text.badCode : text.makerConnected(name) };
  }
  if (kind === "o") {
    const order = followedSchema.parse(await rpc("telegram_connect_order", { p_token: key, p_chat: chat }));
    if (!order) return { text: text.badOrder };
    return {
      text: text.following(`X-${order.number}`, t.configurator.status.statuses[order.status].title),
      button: { text: text.openOrder, path: `/b/${key}` },
    };
  }
  return { text: text.help };
}

export async function handleUpdate(input: unknown): Promise<void> {
  const token = botToken();
  const update = updateSchema.safeParse(input);
  // Stickers, groups, edits: nothing to do, and an error would make Telegram send them again.
  if (!token || !update.success) return;
  const { text: message, chat } = update.data.message;
  const letter = await reply(message, chat.id);
  await send(token, chat.id, letter).catch((error: unknown) =>
    console.error("telegram not sent", error instanceof TelegramError ? error.status : "unknown"),
  );
}
