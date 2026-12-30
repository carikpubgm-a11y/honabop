"use client";

import { useCallback } from "react";
import { Button, Message } from "@/components/ui";
import { useAction, useData } from "@/features/maker/use-data";
import { connectLink, disconnectTelegram, isTelegramConnected, telegramBot } from "@/lib/data/telegram";
import { t } from "@/lib/i18n";

const text = t.telegram.maker;

/** In the maker's cabinet. Nothing at all while the site has no bot. */
export function MakerTelegram({ makerId }: { makerId: string }) {
  return telegramBot ? <Connection makerId={makerId} /> : null;
}

function Connection({ makerId }: { makerId: string }) {
  // Asked again when the maker comes back from Telegram to this tab.
  const { data, error: loadError, setData } = useData(useCallback(async () => ({ on: await isTelegramConnected(makerId) }), [makerId]));
  const { busy, error, run } = useAction();
  const problem = error ?? loadError;
  return (
    <section id="telegram" className="max-w-3xl scroll-mt-6">
      <h2 className="text-head">{text.title}</h2>
      <p role="status" className="mt-3">
        {data ? (data.on ? text.on : text.off) : loadError ? null : t.common.loading}
      </p>
      {data ? (
        <>
          <div className="mt-4 flex flex-wrap gap-3">
            {/* The same tab: phones block a new one that opens after a wait. */}
            <Button tone="secondary" disabled={busy} onClick={() => void run(async () => window.location.assign(await connectLink()))}>
              {data.on ? text.reconnect : text.connect}
            </Button>
            {data.on ? (
              <Button
                tone="quiet"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    await disconnectTelegram(makerId);
                    setData({ on: false });
                  })
                }
              >
                {text.disconnect}
              </Button>
            ) : null}
          </div>
          {data.on ? null : <p className="mt-3 text-graphite-soft">{text.hint}</p>}
        </>
      ) : null}
      {problem ? (
        <Message tone="error" className="mt-4">
          {problem}
        </Message>
      ) : null}
    </section>
  );
}
