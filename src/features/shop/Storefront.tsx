"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore, type CSSProperties } from "react";
import { ButtonLink } from "@/components/ui";
import { parseDraft, parseLastOrder, readStore } from "@/features/configurator/logic/draft";
import type { MakerSite, PublicMaker } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { t } from "@/lib/i18n";
import { PAGES } from "@/lib/site-map";
import { Chosen } from "./Chosen";
import { usePrices } from "./prices";
import { INK, inkOn, piecesOfSite } from "./shop";
import { Window } from "./Window";

const text = t.shop;
/** Letters that still fit one line on a phone at the largest size. */
const SHORT_NAME = 13;
/** The shared button tones are made for paper and graphite; here the background is the maker's colour. */
const ON_ACCENT = "inline-flex min-h-11 items-center justify-center rounded-md px-5 py-2.5 text-center font-semibold leading-tight transition-colors focus-visible:outline-current";
const never = () => () => {};

/** What this customer has already begun with this maker. */
function useBegun(slug: string) {
  const raw = useSyncExternalStore(
    never,
    () => JSON.stringify([readStore("draft", slug), readStore("last-order", slug)]),
    () => "[null,null]",
  );
  const [draft, last] = JSON.parse(raw) as [string | null, string | null];
  const { widths, step } = parseDraft(draft);
  return { draft: draft !== null && (step > 0 || widths.some(Boolean)), last: parseLastOrder(last) };
}

export function Storefront({ maker, site }: { maker: PublicMaker; site: MakerSite }) {
  const pieces = useMemo(() => piecesOfSite(site), [site]);
  const [chosen, setChosen] = useState(0);
  const { prices, ask } = usePrices(maker.slug, pieces);
  const begun = useBegun(maker.slug);
  const ink = inkOn(site.accent);
  const order = `/m/${maker.slug}/buyurtma`;
  const telegram = site.telegram ? `https://t.me/${site.telegram}` : null;
  const facts = [
    { name: text.about.city, value: maker.city },
    { name: text.about.hours, value: site.workHours },
  ].filter(({ value }) => value);
  const piece = pieces[chosen];

  return (
    <main id="main">
      <header style={{ backgroundColor: site.accent, color: INK[ink] }}>
        <div className="page-x grid gap-x-12 gap-y-7 pb-8 pt-8 lg:pb-5 lg:grid-cols-[1.7fr_1fr] lg:items-end">
          <div>
            {site.logo ? (
              // The maker's own small picture from storage, any shape.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={site.logo.url} alt="" className="mb-6 h-16 w-auto max-w-56 rounded-sm bg-white object-contain p-1.5 md:h-20" />
            ) : null}
            <h1 className={cx("[overflow-wrap:anywhere]", maker.name.length <= SHORT_NAME ? "text-mega" : "text-poster")}>{maker.name}</h1>
          </div>
          <div className="grid gap-6">
            {site.headline ? <p className="max-w-[26ch] text-2xl font-medium leading-tight md:text-3xl">{site.headline}</p> : null}
            <div className="flex flex-wrap gap-3">
              <Link href={order} className={cx(ON_ACCENT, ink === "light" ? "bg-white text-black hover:bg-paper-deep" : "bg-black text-white hover:bg-graphite")}>
                {begun.draft ? text.resume : text.order}
              </Link>
              {telegram ? (
                <a href={telegram} target="_blank" rel="noreferrer" className={cx(ON_ACCENT, "border border-current underline-offset-4 hover:underline")}>
                  {text.telegram}
                </a>
              ) : null}
            </div>
            {begun.last ? (
              <Link href={`/b/${begun.last.token}`} className="justify-self-start py-2 font-semibold underline underline-offset-4">
                {text.lastOrder(begun.last.number)}
              </Link>
            ) : null}
          </div>
        </div>
        {pieces.length > 0 ? <Window pieces={pieces} prices={prices} chosen={chosen} onChoose={setChosen} /> : null}
      </header>

      {piece ? <Chosen key={piece.sample.slug} piece={piece} maker={maker} price={prices[piece.sample.slug]} onRetry={() => void ask(piece)} /> : null}

      {site.about || facts.length > 0 ? (
        <section className="bg-paper-deep py-16 md:py-28">
          <div className="page-x grid gap-x-16 gap-y-10 lg:grid-cols-[1.7fr_1fr] lg:gap-x-12">
            {site.about ? <p className="max-w-[44ch] whitespace-pre-line text-xl leading-snug [overflow-wrap:anywhere] md:text-3xl md:leading-snug">{site.about}</p> : null}
            <dl className="grid content-start gap-6">
              {facts.map(({ name, value }) => (
                <div key={name}>
                  <dt className="text-graphite-soft">{name}</dt>
                  <dd className="display text-head">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      ) : null}

      <section className="bg-graphite py-16 text-paper md:py-28">
        <div className="page-x">
          <h2 className="text-title">{text.how.title}</h2>
          <ol className="mt-10 md:mt-16 md:flex md:gap-x-10">
            {text.how.lines(maker.name).map((line, i) => (
              // Each step begins lower than the one before it: the order is seen before it is read.
              <li key={line} style={{ "--down": `${i * 3.5}rem` } as CSSProperties} className="border-paper/40 max-md:border-l-2 max-md:pb-8 max-md:pl-5 md:mt-[var(--down)] md:flex-1 md:border-t-2 md:pt-5">
                <p className="max-w-[18ch] text-2xl font-medium leading-tight [overflow-wrap:anywhere] lg:text-4xl lg:leading-[1.1]">{line}</p>
              </li>
            ))}
          </ol>
          <div className="mt-12 flex flex-wrap gap-3">
            <ButtonLink tone="light" href={order}>
              {text.order}
            </ButtonLink>
            <ButtonLink tone="ghost" href={PAGES.measure.href}>
              {text.how.measure}
            </ButtonLink>
          </div>
        </div>
      </section>

      <footer className="bg-graphite-deep py-6 text-paper/80">
        <div className="page-x flex flex-wrap items-center gap-x-8 gap-y-1">
          <Link href="/" className="mr-auto inline-flex max-sm:w-full min-h-11 items-center underline-offset-4 hover:underline focus-visible:outline-paper">
            {text.made}
          </Link>
          {[PAGES.privacy, PAGES.terms].map(({ href, label }) => (
            <Link key={href} href={href} prefetch={false} className="inline-flex min-h-11 items-center underline-offset-4 hover:underline focus-visible:outline-paper">
              {label}
            </Link>
          ))}
        </div>
      </footer>
    </main>
  );
}
