import { createHmac } from "node:crypto";

/* Server and scripts only: needs the bot's token. */

/** Telegram sends it back with every update. Made from the token, so there is one key less to keep. */
export const webhookSecret = (botToken: string) => createHmac("sha256", botToken).update("xonabop webhook").digest("base64url");

export class TelegramError extends Error {
  /** 0: no answer at all. */
  constructor(public readonly status: number) {
    super(`telegram ${status}`);
    this.name = "TelegramError";
  }
}

/** Never logs or throws the address: the token is part of it. */
export async function callTelegram(botToken: string, method: string, body: Record<string, unknown>): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(`https://api.telegram.org/bot${botToken}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    throw new TelegramError(0);
  }
  if (!response.ok) throw new TelegramError(response.status);
  return ((await response.json()) as { result?: unknown }).result;
}
