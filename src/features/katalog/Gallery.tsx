"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useId, type CSSProperties, type ReactNode } from "react";
import { ButtonLink, SamplePriceTag } from "@/components/ui";
import { KIND_SLUGS, type FurnitureKind } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { formatMm, formatNumber, formatSom } from "@/lib/format";
import { t } from "@/lib/i18n";
import { NO_FILTER, choices, countWith, isFiltered, matches, nearest, readFilter, writeFilter, type CardFacts, type Filter, type FilterKey, type Miss } from "./filter";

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
}

/**
 * Filter and pictures. The address is the only state: every choice is a step
 * the back button undoes, and a copied link shows the same list.
 */
export function Gallery({ cards, pictures, kind, wall, wallHeight = 2400, large = false }: GalleryProps) {
  const params = useSearchParams();
  const filter: Filter = { ...readFilter(params), ...(kind && { kind: null }) };
  const found = matches(cards, filter);
  const close = found.length === 0 ? nearest(cards, filter) : [];
  const change = (next: Filter) => window.history.pushState(null, "", `${window.location.pathname}${writeFilter(next)}`);
  const fits = new Set(found.map((card) => card.slug));
  const list = found.length > 0 ? found.map((card) => ({ card, misses: [] as Miss[] })) : close;

  return (
    <>
      {wall ? <Wall cards={cards} fits={fits} pictures={wall} height={wallHeight} /> : null}
      <section className="page-x pb-20 pt-12 md:pb-28 md:pt-16">
        <Sentence cards={cards} filter={filter} withKind={!kind} onChange={change} />
        <div className="mt-6 flex min-h-11 flex-wrap items-center gap-x-6 gap-y-1">
          <p role="status" className="text-lg">
            {found.length > 0 ? text.filter.found(found.length) : <strong>{text.filter.none}</strong>}
          </p>
          {isFiltered(filter) ? (
            <button type="button" onClick={() => change(NO_FILTER)} className="min-h-11 font-semibold underline decoration-line decoration-2 underline-offset-4 hover:decoration-graphite">
              {text.filter.clear}
            </button>
          ) : null}
        </div>
        {found.length === 0 ? <p className="mt-1 max-w-[56ch] text-graphite-soft">{text.filter.noneText(close.length)}</p> : null}
        <ul className={cx("mt-8 flex flex-wrap gap-x-4 gap-y-9 md:gap-x-6 md:gap-y-12", large ? "[--row:15rem] md:[--row:27rem]" : "[--row:13rem] md:[--row:20rem]")}>
          {list.map(({ card, misses }) => (
            <Card key={card.slug} card={card} misses={misses} picture={pictures[card.slug]} />
          ))}
          <OwnTile kind={kind} />
        </ul>
      </section>
    </>
  );
}

/** Rows fill themselves: the width of a picture follows the shape of the furniture, so all pictures of a row are equally high. */
const share = (ratio: number): CSSProperties => ({ flexGrow: ratio * 100, flexBasis: `calc(var(--row) * ${ratio})` });

function Card({ card, misses, picture }: { card: CardFacts; misses: Miss[]; picture: ReactNode }) {
  return (
    <li style={share(card.ratio)} className="group relative max-w-full" data-testid="sample-card">
      <div style={{ aspectRatio: card.ratio }} className="overflow-hidden rounded-sm bg-paper-deep">
        {picture}
      </div>
      <h3 className="mt-3 text-lg">
        <Link href={`/namunalar/${card.slug}`} prefetch={false} className="underline-offset-4 after:absolute after:inset-0 group-hover:underline">
          {card.title}
        </Link>
      </h3>
      <p className="mt-1 text-graphite-soft tabular-nums">
        {text.size(card.width, card.height, card.depth)}
        {" "}
        {t.common.mm}
      </p>
      <p className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <span className="display text-[1.6rem]">{formatSom(card.price)}</span>
        <SamplePriceTag />
      </p>
      {misses.length > 0 ? <p className="mt-2 font-medium">{misses.map((miss) => missText(miss, card)).join(", ")}</p> : null}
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
    <li className="mm-paper @container min-h-56 max-w-full grow-[40] basis-64 self-stretch overflow-hidden rounded-sm bg-white md:min-h-(--row)">
      <div className="flex h-full flex-col justify-between gap-6 p-6 @3xl:flex-row-reverse @3xl:items-center md:p-8">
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

/** A plan still without numbers: the visitor's own piece. */
function EmptyPlan() {
  return (
    <svg viewBox="0 0 320 210" aria-hidden className="block max-h-80 min-h-24 w-full max-w-lg flex-1 text-measure @3xl:max-w-[50%]" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M52 40H308V204H52Z" strokeDasharray="7 6" />
      <path d="M52 14H156M204 14H308M52 7V21M308 7V21M20 40V96M20 148V204M13 40H27M13 204H27" />
      <g fill="currentColor" stroke="none" textAnchor="middle" fontSize="17" className="display">
        <text x="180" y="20">{text.own.width}</text>
        <text x="20" y="128" transform="rotate(-90 20 122)">{text.own.height}</text>
      </g>
    </svg>
  );
}

/** The filter is one sentence. The underlined words are native selects, so keys, screen readers and phones know them. */
function Sentence({ cards, filter, withKind, onChange }: { cards: CardFacts[]; filter: Filter; withKind: boolean; onChange: (next: Filter) => void }) {
  const words = text.filter;
  const offered = choices(cards);
  const pick = <K extends FilterKey>(key: K, name: string, options: readonly NonNullable<Filter[K]>[], label: (value: NonNullable<Filter[K]>) => string, any: string = words.any) => (
    <Pick
      name={name}
      any={words.option(any, countWith(cards, filter, key, null))}
      shown={filter[key] === null ? any : label(filter[key] as NonNullable<Filter[K]>)}
      chosen={filter[key] !== null}
      value={filter[key] === null ? "" : String(filter[key])}
      options={options.map((value) => ({ value: String(value), label: words.option(label(value), countWith(cards, filter, key, value)) }))}
      onChange={(value) => onChange({ ...filter, [key]: options.find((option) => String(option) === value) ?? null })}
    />
  );
  return (
    <div role="group" aria-label={words.label} className="display max-w-[46ch] text-[clamp(1.75rem,3.1vw,2.9rem)] font-medium leading-[1.42]!">
      {withKind ? (
        <>
          {words.kind[0]} {pick("kind", words.kind[0], offered.kind, (kind) => text.kinds[kind].short.toLowerCase(), words.anyKind)} {words.kind[1]}{" "}
        </>
      ) : null}
      {words.width} {pick("width", words.width, offered.width, words.widths)}, {words.budget} {pick("budget", words.budget, offered.budget, words.budgets)}, {words.style}{" "}
      {pick("style", words.style, offered.style, (style) => words.styles[style])}, {words.color} {pick("color", words.color, offered.color, (color) => words.colors[color])}.
    </div>
  );
}

interface PickProps {
  name: string;
  any: string;
  shown: string;
  chosen: boolean;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}

function Pick({ name, any, shown, chosen, value, options, onChange }: PickProps) {
  const id = useId();
  return (
    <span className="relative inline-block whitespace-nowrap rounded-sm has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-measure">
      <span aria-hidden className={cx("border-b-3 pb-0.5", chosen ? "border-graphite font-bold" : "border-dashed border-graphite-soft/60 text-graphite-soft")}>
        {shown}
        <svg viewBox="0 0 12 8" className="ml-1.5 inline-block w-[0.4em] align-middle" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="m1 1 5 5 5-5" />
        </svg>
      </span>
      <select id={id} aria-label={name} value={value} onChange={(event) => onChange(event.target.value)} className="absolute inset-0 h-full w-full cursor-pointer appearance-none bg-paper font-sans text-graphite opacity-0">
        <option value="">{any}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </span>
  );
}

/** All samples of a kind side by side, drawn at one scale on one floor. What does not fit the filter steps back. */
function Wall({ cards, fits, pictures, height }: { cards: CardFacts[]; fits: Set<string>; pictures: Record<string, ReactNode>; height: number }) {
  const sorted = [...cards].sort((a, b) => a.width - b.width);
  const total = sorted.reduce((sum, card) => sum + card.width, 0);
  return (
    <section aria-labelledby="wall" className="bg-paper-deep">
      <div className="page-x flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1 pt-10 md:pt-12">
        <h2 id="wall" className="text-head">
          {text.kindPage.wall}
        </h2>
        <p className="text-graphite-soft">{text.kindPage.wallText}</p>
      </div>
      <div className="overflow-x-auto overscroll-x-contain" tabIndex={0} role="group" aria-labelledby="wall">
        <ul
          style={{ "--mm": `min(${(19 / height).toFixed(5)}rem, max(var(--floor), calc((min(100vw, 96rem) - ${9.5 + 1.75 * (sorted.length - 1)}rem) / ${total})))` } as CSSProperties}
          className="mx-auto flex w-max min-w-full [--floor:0.0042rem] lg:[--floor:0.002rem] max-w-none items-end justify-around gap-5 px-5 pb-8 pt-8 md:gap-7 md:px-[clamp(1.25rem,4vw,4rem)]"
        >
          {sorted.map((card) => (
            <li key={card.slug} style={{ width: `calc(var(--mm) * ${card.width})` }} className={cx("min-w-8 shrink-0 transition-opacity duration-300", !fits.has(card.slug) && "opacity-20")}>
              <Link href={`/namunalar/${card.slug}`} prefetch={false} aria-label={`${card.title}, ${text.size(card.width, card.height, card.depth)} ${t.common.mm}`} className="group block">
                <span className="block [&_svg]:h-auto [&_svg]:w-full">{pictures[card.slug]}</span>
                <span className="mt-3 block border-x-2 border-measure text-measure">
                  <span className="display relative block w-full text-center text-[1.2rem] before:absolute before:inset-x-0 before:top-1/2 before:h-0.5 before:bg-measure">
                    <span className="relative bg-paper-deep px-1.5 group-hover:underline">{formatNumber(card.width)}</span>
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
