"use client";

import { useEffect, useState } from "react";
import { findRender } from "@/content/renders";
import { sampleRender } from "@/content/samples";
import { Button, ButtonLink, Message, RenderImage, SamplePriceTag } from "@/components/ui";
import { RoomStage } from "@/features/viewer3d/room-stage";
import { DataError, KIND_SLUGS, kindOf, VARIANTS, type PublicMaker, type PublicQuote, type Sample } from "@/lib/contracts";
import { getRepository } from "@/lib/data";
import { formatNumber, formatSom } from "@/lib/format";
import { t } from "@/lib/i18n";
import type { Piece } from "./shop";

const text = t.shop.piece;

/** This maker's own price for the sample as it stands. */
function usePrice(slug: string, { spec, selection }: Sample) {
  const [answer, setAnswer] = useState<PublicQuote | string | null>(null);
  const [round, setRound] = useState(0);
  useEffect(() => {
    let live = true;
    getRepository()
      .getQuotes(slug, spec)
      .then((quotes) => quotes.find((q) => q.selection.tier === selection.tier && q.selection.variant === selection.variant) ?? t.configurator.budget.failed)
      .catch((error: unknown) => (error instanceof DataError ? error.message : t.configurator.budget.failed))
      .then((next) => live && setAnswer(next));
    return () => {
      live = false;
    };
  }, [slug, spec, selection, round]);
  const retry = () => {
    setAnswer(null);
    setRound((n) => n + 1);
  };
  return { quote: typeof answer === "object" ? answer : null, error: typeof answer === "string" ? answer : null, retry };
}

export function Chosen({ piece: { sample, build }, maker }: { piece: Piece; maker: PublicMaker }) {
  const { quote, error, retry } = usePrice(maker.slug, sample);
  const { width, height, depth } = build.spec;
  const look = VARIANTS[sample.selection.tier][sample.selection.variant];
  const picture = sampleRender(sample.slug).room;

  return (
    <section aria-live="polite" className="bg-paper py-10 md:py-20">
      <div className="page-x grid gap-x-14 gap-y-8 lg:grid-cols-[1.9fr_1fr]">
        <div className="relative aspect-4/3 overflow-hidden rounded-lg bg-paper-deep lg:aspect-3/2">
          {findRender(picture) ? (
            <RenderImage id={picture} alt={t.shop.window.drawing(sample.title)} sizes="(max-width: 1023px) 100vw, 62vw" cover className="h-full" />
          ) : (
            <RoomStage build={build} selection={sample.selection} style={sample.room} label={t.shop.window.drawing(sample.title)} className="h-full">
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
              <Button onClick={retry}>{t.common.retry}</Button>
            </Message>
          ) : quote ? (
            <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="display text-title">{formatSom(quote.total)}</span>
              {quote.isSample ? <SamplePriceTag /> : null}
            </p>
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
          <div className="grid gap-3">
            <ButtonLink href={`/konstruktor/${KIND_SLUGS[kindOf(sample.spec)]}?namuna=${sample.slug}&usta=${encodeURIComponent(maker.slug)}`} prefetch={false} className="min-h-13 px-7 text-lg">
              {text.fit}
            </ButtonLink>
            <p className="max-w-[40ch] text-graphite-soft">{text.fitNote}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
