import { DataError } from "@/lib/contracts";
import { readJson, respond } from "@/lib/data/server/http";
import { handleUpdate, isFromTelegram } from "@/lib/data/server/telegram";
import { t } from "@/lib/i18n";

/** Where Telegram delivers what people write to the bot. Set up with scripts/telegram-setup.ts. */
export async function POST(request: Request) {
  return respond(async () => {
    if (!isFromTelegram(request)) throw new DataError("unauthorized", t.maker.data.apiOff);
    await handleUpdate(await readJson(request, 100_000));
    return { ok: true };
  });
}
