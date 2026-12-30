"use client";

import Link from "next/link";
import { useCallback } from "react";
import { useData } from "@/features/maker/use-data";
import { isTelegramConnected, telegramBot } from "@/lib/data/telegram";
import { t } from "@/lib/i18n";

/** One line on the maker's first page until Telegram is connected; the connecting itself is on the link page. */
export function TelegramNudge({ makerId }: { makerId: string }) {
  return telegramBot ? <Line makerId={makerId} /> : null;
}

function Line({ makerId }: { makerId: string }) {
  const { data } = useData(useCallback(async () => ({ on: await isTelegramConnected(makerId) }), [makerId]));
  // An unanswered question is no reason to bother the maker.
  if (!data || data.on) return null;
  return (
    <p className="mt-6 flex flex-wrap items-center gap-x-3 text-graphite-soft">
      {t.telegram.maker.nudge}
      <Link href="/usta/havola#telegram" className="inline-flex min-h-11 items-center font-semibold text-graphite underline decoration-line decoration-2 underline-offset-4 hover:decoration-graphite">
        {t.telegram.maker.connect}
      </Link>
    </p>
  );
}
