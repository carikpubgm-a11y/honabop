"use client";

import { findRender } from "@/content/renders";
import { sampleRender } from "@/content/samples";
import { Button, ButtonLink, Message, RenderImage, SamplePriceTag } from "@/components/ui";
import { RoomStage } from "@/features/viewer3d/room-stage";
import { KIND_SLUGS, kindOf, VARIANTS, type PublicMaker } from "@/lib/contracts";
import { formatNumber, formatSom } from "@/lib/format";
import { t } from "@/lib/i18n";
import type { Price } from "./prices";
import type { Piece } from "./shop";

const text = t.shop.piece;

export function Chosen({ piece: { sample, build }, maker, price, onRetry }: { piece: Piece; maker: PublicMaker; price: Price | undefined; onRetry: () => void }) {
  const quote = typeof price === "object" ? price : null;
  const error = typeof price === "string" ? price : null;
  const kind = kindOf(sample.spec);
  const { width, height, depth } = build.spec;
  const look = VARIANTS[sample.selection.tier][sample.selection.variant];
  const picture = sampleRender(sample.slug).room;

  return (
    <section aria-live="polite" className="bg-paper py-10 md:py-20">
      <div className="page-x grid gap-x-12 gap-y-8 lg:grid-cols-[1.7fr_1fr]">
        <div className="relative aspect-4/3 overflow-hidden rounded-lg bg-paper-deep lg:aspect-3/2">
          {findRender(picture) ? (
            <RenderImage id={picture} alt={t.shop.window.drawing(sample.title)} sizes="(max-width: 1023px) 100vw, 62vw" cover className="h-full" />
          ) : (
            <RoomStage build={build} selection={sample.selection} style={sample.room} label={t.shop.window.drawing(sample.title)} turnable={false} className="h-full">
              <span className="pointer-events-none absolute bottom-2 right-2 rounded-sm bg-graphite-deep/70 px-2 py-0.5 text-sm text-paper">{t.common.render}</span>
            </RoomStage>
          )}
        </div>
        <div className="grid content-start justify-items-start gap-6">
          <h2 className="text-head">{sample.title}</h2>
          <p className="max-w-[46ch] text-lg">{sample.text}</p>
          {error ? (
            <Message tone="error" className="grid justify-items-start gap-3">
              <p>{error}</p>
              <Button onClick={onRetry}>{t.common.retry}</Button>
            </Message>
          ) : quote ? (
            <div>
              <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="display text-title">{formatSom(quote.total)}</span>
                {quote.isSample ? <SamplePriceTag /> : null}
              </p>
              {text.without[kind] ? <p className="mt-2 font-semibold">{text.without[kind]}</p> : null}
            </div>
          ) : (
            <p role="status" className="display text-title text-graphite-soft">
              {text.pricing}
            </p>
          )}
          <dl className="grid w-full border-t border-line">
            {[
              { name: text.size, value: `${formatNumber(width)} × ${formatNumber(height)} × ${formatNumber(depth)} ${t.common.mm}`, note: text.sizeOrder },
              { name: text.front, value: t.engine.materials[look.door ?? look.front], note: null },
              ...(quote ? [{ name: text.days, value: text.daysValue(quote.leadDays), note: text.daysNote }] : []),
            ].map(({ name, value, note }) => (
              <div key={name} className="flex flex-wrap justify-between gap-x-6 border-b border-line py-3">
                <dt className="text-graphite-soft">{name}</dt>
                <dd className="text-right font-semibold">
                  {value}
                  {note ? <span className="block text-sm font-normal text-graphite-soft">{note}</span> : null}
                </dd>
              </div>
            ))}
          </dl>
          <div className="grid w-full gap-3">
            <ButtonLink href={`/konstruktor/${KIND_SLUGS[kind]}?namuna=${sample.slug}&usta=${encodeURIComponent(maker.slug)}`} prefetch={false} className="min-h-13 px-7 text-lg">
              {text.fit}
            </ButtonLink>
            <p className="max-w-[40ch] text-graphite-soft">{text.fitNote}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
