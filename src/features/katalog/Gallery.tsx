"use client";
import Link from "next/link";
import { type CSSProperties, type ReactNode } from "react";
import { ButtonLink, SamplePriceTag } from "@/components/ui";
import { KIND_SLUGS, type FurnitureKind } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { formatMm, formatNumber, formatSom } from "@/lib/format";
import { t } from "@/lib/i18n";
import { FilterBar } from "./FilterBar";
import { NO_FILTER, isFiltered, matches, nearest, readFilter, writeFilter, type CardFacts, type Filter, type Miss } from "./filter";
import { useAddress } from "./useAddress";

const text = t.katalog;

interface GalleryProps {
  cards: CardFacts[];
  /** Made on the server, by slug. */
  pictures: Record<string, ReactNode>;
  /** On the page of one kind the kind is not a question. */
  kind?: FurnitureKind;
  /** The same furniture at one scale, by slug: shows what fits the wall. */
  wall?: Record<string, ReactNode>;
  /** Height of the tallest piece on the wall, mm. */
  wallHeight?: number;
  /** Bigger pictures for a short list. */
  large?: boolean;
  /** By slug, with their drawing: these get a row of their own while nothing is filtered. */
  featured?: Record<string, ReactNode>;
  /** What each picture is, by slug: "3D tasvir" or "Chizma". */
  labels: Record<string, string>;
  /** One line beside the count. */
  note?: string;
}

/**
 * Filter and pictures. The address is the only state: every choice is a step
 * the back button undoes, and a copied link shows the same list.
 */
export function Gallery({ cards, pictures, kind, wall, wallHeight = 2400, large = false, featured = {}, labels, note }: GalleryProps) {
  const [params, setAddress] = useAddress();
  const filter: Filter = { ...readFilter(params), ...(kind && { kind: null }) };
  const found = matches(cards, filter);
  const close = found.length === 0 ? nearest(cards, filter) : [];
  const change = (next: Filter) => setAddress(writeFilter(next));
  const fits = new Set(found.map((card) => card.slug));
  const list = found.length > 0 ? found.map((card) => ({ card, misses: [] as Miss[] })) : close;

  const chosen = Object.values(filter).filter((value) => value !== null).length;

  const own = isFiltered(filter) ? [] : Object.keys(featured);
  const stand = (slug: string) => ({ featured: own.includes(slug), flip: own.indexOf(slug) % 2 === 1, drawing: own.includes(slug) ? featured[slug] : null });

  return (
    <>
      <section className="page-x pb-20 md:pb-24">
        {/* Stays under the menu, so a choice can be changed from anywhere in the list. */}
        <div className="sticky top-15 z-20 -mx-5 overflow-x-auto bg-paper px-5 py-3 [scrollbar-width:none] md:mx-0 md:overflow-visible md:px-0">
          <FilterBar cards={cards} filter={filter} onChange={change} />
        </div>
        <div className={cx("mt-1 flex min-h-11 flex-wrap items-center gap-x-6", kind && chosen < 3 && "min-[90rem]:relative min-[90rem]:z-20 min-[90rem]:-mt-[3.6rem] min-[90rem]:mb-7 min-[90rem]:ml-auto min-[90rem]:w-fit")}>
          <p role="status" className="text-lg">
            {found.length > 0 ? (chosen > 0 ? text.filter.found : text.samples)(found.length) : <strong>{text.filter.none}</strong>}
          </p>
          {isFiltered(filter) ? (
            <button type="button" onClick={() => change(NO_FILTER)} className="min-h-11 font-semibold underline decoration-line decoration-2 underline-offset-4 hover:decoration-graphite">
              {text.filter.clear}
            </button>
          ) : null}
          {note && found.length > 0 ? <p className="text-graphite-soft max-md:hidden md:ml-auto">{note}</p> : null}
        </div>
        {found.length === 0 ? <p className="mt-1 max-w-[56ch] text-graphite-soft">{text.filter.noneText(close.length)}</p> : null}
        <h2 className="sr-only">{text.filter.list}</h2>
        <ul className={cx("mt-3 flex flex-wrap gap-x-4 gap-y-9 md:mt-4 md:gap-x-6 md:gap-y-12", "max-md:grid max-md:grid-cols-2 max-md:[grid-auto-flow:dense]", large ? "md:[--row:21rem]" : "md:[--row:20rem]")}>
          {list.map(({ card, misses }, i) => (
            <Card key={card.slug} last={i === list.length - 1} card={card} misses={misses} picture={pictures[card.slug]} label={labels[card.slug]!} {...stand(card.slug)} lead={large && i % 3 === 0} />
          ))}
          <OwnTile kind={kind} />
        </ul>
      </section>
      {wall ? <Wall cards={cards} fits={fits} pictures={wall} height={wallHeight} /> : null}
    </>
  );
}

/** Rows fill themselves: the width of a picture follows the shape of the furniture, so all pictures of a row are equally high. */
const share = (ratio: number): CSSProperties => ({ flexGrow: ratio * 100, flexBasis: `calc(var(--row) * ${ratio})` });

/** Shape of the pictures that stand two in a row on a phone. */
const PAIR = 1.2;

function Card({ card, misses, picture, label, featured, flip, drawing, last, lead }: { last: boolean; /** Takes a whole row on a phone. */ lead: boolean; card: CardFacts; misses: Miss[]; picture: ReactNode; label: string; featured: boolean; /** Picture on the right. */ flip: boolean; drawing: ReactNode }) {
  // Two equal columns on a phone; what would be cut in one of them takes both.
  const wide = lead || card.ratio > PAIR;
  return (
    <li
      // The last one leaves the rest of its row to the tile beside it instead of growing over it.
      style={{ ...share(card.ratio), "--ratio": card.ratio, "--cap": `calc(var(--row) * ${card.ratio * 1.2})` } as CSSProperties}
      className={cx("group relative flex min-w-37 max-w-full flex-col", last && "md:max-w-(--cap)", wide && "max-md:col-span-2", featured && "md:mb-4 md:grid md:basis-full! md:items-stretch md:gap-x-10", featured && (flip ? "md:grid-cols-[minmax(0,1fr)_minmax(0,2.2fr)]" : "md:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)]"))}
      data-testid="sample-card"
    >
      <div className={cx("aspect-(--ratio) overflow-hidden rounded-sm bg-paper-deep max-md:[&_figcaption]:hidden", card.ratio > PAIR ? "max-md:aspect-[3/2]" : !lead && "max-md:aspect-[6/5]", featured && (card.ratio > PAIR ? "md:aspect-[16/9]!" : "md:aspect-[3/2]!"), featured && " md:w-full md:self-start", flip && "md:order-2")}>
        {picture}
      </div>
      <div className="flex grow flex-col">
        {drawing ? (
          <div aria-hidden className="display order-last mt-auto hidden max-w-36 grid-cols-[1fr_auto] gap-2.5 pt-6 text-[1.2rem] text-measure md:grid lg:max-w-68 [&_svg]:h-auto [&_svg]:w-full">
            {drawing}
            {/* The drawing of a TV unit also holds the screen, so its height is not that of the furniture. */}
            {card.kind === "tv" ? <span /> : (
              <span className="flex flex-col items-center gap-1.5 border-y-2 border-measure">
                <i className="w-0.5 flex-1 bg-measure" />
                <span className="rotate-180 [writing-mode:vertical-rl]">{formatNumber(card.top ?? card.height)}</span>
                <i className="w-0.5 flex-1 bg-measure" />
              </span>
            )}
            <span className="flex items-center gap-1.5 border-x-2 border-measure">
              <i className="h-0.5 flex-1 bg-measure" />
              {formatNumber(card.width)}
              <i className="h-0.5 flex-1 bg-measure" />
            </span>
          </div>
        ) : null}
      {/* On a phone the label would cover half of a small picture, so it stands under it. */}
      <p className="mt-1 text-sm leading-tight text-graphite-soft md:hidden">{label}</p>
      <h3 className={cx("mt-1 text-lg leading-snug md:mt-3", featured && "md:display md:text-title md:leading-none")}>
        <Link href={`/namunalar/${card.slug}`} prefetch={false} className="underline-offset-4 after:absolute after:inset-0 group-hover:underline">
          {card.title}
        </Link>
      </h3>
      <p className="mt-1 text-graphite-soft max-md:text-[0.82rem]">
        <span className="whitespace-nowrap">{text.size(card.width, card.height, card.depth)}</span> {t.common.mm}
        {card.top === null ? null : `, ${text.card.withTop(formatNumber(card.top))}`}
        <span className="block">
          {t.engine.materials[card.front]}{card.open ? `, ${text.card.open}` : null}
        </span>
        {/* Over the price, so the prices of a row stay on one line. */}
        {card.sheets === null ? null : <span className="block">{text.card.sheets(card.sheets)}</span>}
      </p>
      <p className={cx("flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-2", !featured && "mt-auto")}>
        <span className={cx("display text-[1.6rem]", featured && "md:text-head")}>{formatSom(card.price)}</span>
        <SamplePriceTag />
      </p>
      {misses.length > 0 ? <p className="mt-2 font-medium">{misses.map((miss) => missText(miss, card)).join(", ")}</p> : null}
      </div>
    </li>
  );
}

function missText(miss: Miss, card: CardFacts): string {
  const words = text.filter.misses;
  const said =
    miss.key === "width" ? words.width(formatMm(miss.by))
    : miss.key === "budget" ? words.budget(formatSom(miss.by))
    : miss.key === "style" ? words.style(text.filter.styles[card.style])
    : miss.key === "color" ? words.color(text.filter.colors[card.color])
    : words.kind(text.kinds[card.kind].short);
  return said;
}

/** Takes what the last row leaves empty. */
function OwnTile({ kind }: { kind?: FurnitureKind }) {
  return (
    <li className="mm-paper @container max-w-full max-md:col-span-2 md:min-h-56 grow-[40] basis-64 self-stretch overflow-hidden rounded-sm bg-white md:max-h-[36rem] md:min-h-(--row)">
      <div className="flex h-full flex-col justify-between gap-6 p-6 @xl:flex-row-reverse @xl:items-center md:p-8">
        <EmptyPlan />
        <div className="flex flex-col items-start gap-3">
          <p className="display max-w-[12ch] text-head">{text.own.title}</p>
          <p className="max-w-[34ch]">{text.own.text}</p>
          <ButtonLink tone="secondary" href={`/konstruktor/${KIND_SLUGS[kind ?? "wardrobe"]}`} className="mt-1">
            {text.own.action}
          </ButtonLink>
        </div>
      </div>
    </li>
  );
}

/** A plan still without numbers: the visitor's own piece. Grows with the tile. */
function EmptyPlan() {
  const line = "bg-measure";
  return (
    <div aria-hidden className="display grid min-h-32 w-full md:min-h-40 flex-1 grid-cols-[1.6rem_1fr] grid-rows-[1.6rem_1fr] gap-3 text-xl text-measure @xl:h-full @xl:max-w-[50%]">
      <span className="col-start-2 flex items-center gap-2 border-x-2 border-measure">
        <i className={cx("h-0.5 flex-1", line)} />
        {text.own.width}
        <i className={cx("h-0.5 flex-1", line)} />
      </span>
      <span className="col-start-1 row-start-2 flex flex-col items-center gap-2 border-y-2 border-measure">
        <i className={cx("w-0.5 flex-1", line)} />
        <span className="rotate-180 [writing-mode:vertical-rl]">{text.own.height}</span>
        <i className={cx("w-0.5 flex-1", line)} />
      </span>
      <span className="border-2 border-dashed border-measure" />
    </div>
  );
}

/** All samples of a kind side by side, drawn at one scale on one floor. What does not fit the filter steps back. */
function Wall({ cards, fits, pictures, height }: { cards: CardFacts[]; fits: Set<string>; pictures: Record<string, ReactNode>; height: number }) {
  const sorted = [...cards].sort((a, b) => a.width - b.width);
  const total = sorted.reduce((sum, card) => sum + card.width, 0);
  return (
    <section aria-labelledby="wall" className="bg-paper-deep">
      <div className="page-x flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1 pt-5 md:pt-7">
        <h2 id="wall" className="text-head">
          {text.kindPage.wall}
        </h2>
        <p className="text-graphite-soft max-md:hidden">{text.kindPage.wallText}</p>
        <p className="text-sm text-graphite-soft md:hidden">{text.kindPage.wallShort}</p>
      </div>
      <div className="relative overflow-x-auto overscroll-x-contain" tabIndex={0} role="group" aria-labelledby="wall">
        <ul
          style={{ "--mm": `min(${(19 / height).toFixed(5)}rem, max(var(--floor), calc((min(100vw, 96rem) - ${9.5 + 1.75 * (sorted.length - 1)}rem) / ${total})))` } as CSSProperties}
          className="mx-auto flex w-max min-w-full [--floor:0.0037rem] lg:[--floor:0.002rem] max-w-none items-start justify-around gap-5 px-5 pb-5 pt-4 md:gap-7 md:pb-5 md:pt-6 md:px-[clamp(1.25rem,4vw,4rem)]"
        >
          {sorted.map((card) => (
            <li key={card.slug} style={{ width: `calc(var(--mm) * ${card.width})` }} className={cx("min-w-8 shrink-0 [&_svg]:transition-opacity [&_svg]:duration-300", !fits.has(card.slug) && "[&_svg]:opacity-15")}>
              <Link href={`/namunalar/${card.slug}`} prefetch={false} className="group block">
                <span style={{ height: `calc(var(--mm) * ${height})` }} className="flex items-end [&_svg]:h-auto [&_svg]:w-full">
                  {pictures[card.slug]}
                </span>
                <span className={cx("mt-3 block border-x-2", fits.has(card.slug) ? "border-measure text-measure" : "border-graphite-soft/50 text-graphite-soft")}>
                  <span className="display relative block w-full text-center text-[1.2rem] before:absolute before:inset-x-0 before:top-1/2 before:h-0.5 before:bg-current">
                    <span className="relative bg-paper-deep px-1.5 group-hover:underline">{formatNumber(card.width)}</span>
                  </span>
                </span>
                <span className="mt-1.5 block text-center text-sm leading-tight text-graphite-soft">
                  {card.title}
                  <span className="-mx-4 block whitespace-nowrap pt-0.5">{text.kindPage.tall(formatNumber(card.top ?? card.height))}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
