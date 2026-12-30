/**
 * Tells Telegram where to deliver messages for the bot. Once per site address or token:
 *   npx tsx --env-file=.env.local scripts/telegram-setup.ts
 * Needs TELEGRAM_BOT_TOKEN and NEXT_PUBLIC_SITE_URL (https).
 */
import { callTelegram, TelegramError, webhookSecret } from "../src/lib/telegram";

async function main() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const site = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN yozilmagan");
  if (!site?.startsWith("https://")) throw new Error("NEXT_PUBLIC_SITE_URL https:// bilan boshlanishi kerak");

  const me = (await callTelegram(token, "getMe", {})) as { username: string };
  await callTelegram(token, "setWebhook", {
    url: `${site}/api/telegram`,
    secret_token: webhookSecret(token),
    allowed_updates: ["message"],
  });
  await callTelegram(token, "setMyCommands", { commands: [{ command: "stop", description: "Xabarlarni toʻxtatish" }] });
  console.log(`Tayyor: @${me.username} -> ${site}/api/telegram`);
  console.log(`NEXT_PUBLIC_TELEGRAM_BOT=${me.username}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof TelegramError ? `Telegram rad etdi yoki javob bermadi (${error.status})` : error instanceof Error ? error.message : "Xato");
  process.exitCode = 1;
});
