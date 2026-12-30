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
  /** By slug, with their drawing: these get a row of their own while nothing is filtered. */
  featured?: Record<string, ReactNode>;
  /** What each picture is, by slug: "3D tasvir" or "Chizma". */
  labels: Record<string, string>;
  /** One line under the list. */
  note?: string;
}

/**
 * Filter and pictures. The address is the only state: every choice is a step
 * the back button undoes, and a copied link shows the same list.
 */
export function Gallery({ cards, pictures, kind, wall, wallHeight = 2400, large = false, featured = {}, labels, note }: GalleryProps) {
  const params = useSearchParams();
  const filter: Filter = { ...readFilter(params), ...(kind && { kind: null }) };
  const found = matches(cards, filter);
  const close = found.length === 0 ? nearest(cards, filter) : [];
  const change = (next: Filter) => window.history.pushState(null, "", `${window.location.pathname}${writeFilter(next)}`);
  const fits = new Set(found.map((card) => card.slug));
  const list = found.length > 0 ? found.map((card) => ({ card, misses: [] as Miss[] })) : close;

  const own = isFiltered(filter) ? [] : Object.keys(featured);
  const stand = (slug: string) => ({ featured: own.includes(slug), flip: own.indexOf(slug) % 2 === 1, drawing: own.includes(slug) ? featured[slug] : null });

  return (
    <>
      {wall ? <Wall cards={cards} fits={fits} pictures={wall} height={wallHeight} /> : null}
      <section className="page-x pb-20 pt-7 md:pb-28 md:pt-9">
        <div id="filtr" className="scroll-mt-20">
          <Sentence cards={cards} filter={filter} withKind={!kind} onChange={change} />
        </div>
        <div className="mt-3 flex min-h-11 max-md:sticky max-md:top-15 max-md:z-20 max-md:-mx-5 max-md:bg-paper max-md:px-5 md:mt-6 flex-wrap items-center gap-x-6 gap-y-1">
          <p role="status" className="text-lg">
            {found.length > 0 ? text.filter.found(found.length) : <strong>{text.filter.none}</strong>}
          </p>
          {isFiltered(filter) ? (
            <button type="button" onClick={() => change(NO_FILTER)} className="min-h-11 font-semibold underline decoration-line decoration-2 underline-offset-4 hover:decoration-graphite">
              {text.filter.clear}
            </button>
          ) : null}
          <a href="#filtr" className="ml-auto inline-flex min-h-11 items-center font-semibold underline decoration-line decoration-2 underline-offset-4 md:hidden">
            {text.filter.toFilter}
          </a>
        </div>
        {found.length === 0 ? <p className="mt-1 max-w-[56ch] text-graphite-soft">{text.filter.noneText(close.length)}</p> : null}
        <h2 className="sr-only">{text.filter.list}</h2>
        <ul className={cx("mt-4 flex flex-wrap gap-x-4 gap-y-9 md:mt-8 md:gap-x-6 md:gap-y-12", large ? "[--row:15rem] md:[--row:27rem]" : "[--row:8.4rem] md:[--row:20rem]")}>
          {list.map(({ card, misses }) => (
            <Card key={card.slug} card={card} misses={misses} picture={pictures[card.slug]} label={labels[card.slug]!} {...stand(card.slug)} />
          ))}
          <OwnTile kind={kind} />
        </ul>
        {note && found.length > 0 ? <p className="mt-10 max-w-[70ch] text-graphite-soft">{note}</p> : null}
      </section>
    </>
  );
}

/** Rows fill themselves: the width of a picture follows the shape of the furniture, so all pictures of a row are equally high. */
const share = (ratio: number): CSSProperties => ({ flexGrow: ratio * 100, flexBasis: `calc(var(--row) * ${ratio})` });

/** LDSP and MDF stay capital. */
const lower = (name: string) => (/^.[A-Z]/.test(name) ? name : name.charAt(0).toLowerCase() + name.slice(1));

function Card({ card, misses, picture, label, featured, flip, drawing }: { card: CardFacts; misses: Miss[]; picture: ReactNode; label: string; featured: boolean; /** Picture on the right. */ flip: boolean; drawing: ReactNode }) {
  return (
    <li
      style={share(card.ratio)}
      className={cx("group relative flex min-w-37 max-w-full flex-col", featured && "md:my-6 md:grid md:basis-full! md:items-stretch md:gap-x-10", featured && (flip ? "md:grid-cols-[minmax(0,1fr)_minmax(0,2.2fr)]" : "md:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)]"))}
      data-testid="sample-card"
    >
      <div style={{ aspectRatio: card.ratio }} className={cx("overflow-hidden rounded-sm bg-paper-deep max-md:[&_figcaption]:hidden", featured && "md:aspect-[16/9]! md:w-full md:self-start", flip && "md:order-2")}>
        {picture}
      </div>
      <div className="flex grow flex-col">
        {drawing ? (
          <div aria-hidden className="mb-auto hidden max-w-32 pt-1 lg:max-w-56 md:block [&_svg]:h-auto [&_svg]:w-full">
            {drawing}
            <span className="mt-2.5 block border-x-2 border-measure text-measure">
              <span className="display relative block text-center text-[1.2rem] before:absolute before:inset-x-0 before:top-1/2 before:h-0.5 before:bg-measure">
                <span className="relative bg-paper px-1.5">{formatNumber(card.width)}</span>
              </span>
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
        {text.size(card.width, card.height, card.depth)}
        {"\u00a0"}
        {t.common.mm}
        {card.top === null ? null : `, ${text.card.withTop(formatNumber(card.top))}`}
        <span className="block">
          {text.card.tier(t.configurator.budget.tiers[card.tier].title)}, {card.front === null ? text.card.open : lower(t.engine.materials[card.front])}
        </span>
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
    <li className="mm-paper @container min-h-56 max-w-full grow-[40] basis-64 self-stretch overflow-hidden rounded-sm bg-white md:max-h-[36rem] md:min-h-(--row)">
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

/** A plan still without numbers: the visitor's own piece. Grows with the tile. */
function EmptyPlan() {
  const line = "bg-measure";
  return (
    <div aria-hidden className="display grid min-h-40 w-full flex-1 grid-cols-[1.6rem_1fr] grid-rows-[1.6rem_1fr] gap-3 text-xl text-measure @3xl:h-full @3xl:max-w-[50%]">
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

/** The filter is one sentence. The underlined words are native selects, so keys, screen readers and phones know them. */
function Sentence({ cards, filter, withKind, onChange }: { cards: CardFacts[]; filter: Filter; withKind: boolean; onChange: (next: Filter) => void }) {
  const words = text.filter;
  const offered = choices(cards);
  const pick = <K extends FilterKey>(key: K, name: string, options: readonly NonNullable<Filter[K]>[], label: (value: NonNullable<Filter[K]>) => string, any: string = words.any[key as keyof typeof words.any]) => (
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
    <div role="group" aria-label={words.label} className={cx("display text-balance font-medium leading-[1.42]!", withKind ? "text-[clamp(1.75rem,2.35vw,2.4rem)]" : "text-[clamp(1.75rem,2.9vw,2.8rem)]")}>
      {withKind ? (
        <>
          {words.kind[0]} {pick("kind", words.kind[0], offered.kind, (kind) => text.kinds[kind].short.toLowerCase(), words.anyKind)} {words.kind[1]}{" "}
        </>
      ) : null}
      {words.width} <Kept end=",">{pick("width", words.width, offered.width, words.widths)}</Kept> {words.budget} <Kept end=",">{pick("budget", words.budget, offered.budget, words.budgets)}</Kept> {words.style}{" "}
      <Kept end=",">{pick("style", words.style, offered.style, (style) => words.styles[style])}</Kept> {words.color} <Kept end=".">{pick("color", words.color, offered.color, (color) => words.colors[color])}</Kept>
    </div>
  );
}

/** A line never starts with a comma. */
const Kept = ({ children, end }: { children: ReactNode; end: string }) => (
  <span className="whitespace-nowrap">
    {children}
    {end}
  </span>
);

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
          className="mx-auto flex w-max min-w-full [--floor:0.0032rem] lg:[--floor:0.002rem] max-w-none items-start justify-around gap-5 px-5 pb-5 pt-4 md:gap-7 md:pb-5 md:pt-6 md:px-[clamp(1.25rem,4vw,4rem)]"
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
                <span className="sr-only lg:not-sr-only lg:mt-1.5! lg:block lg:text-center lg:text-sm lg:leading-tight lg:text-graphite-soft">
                  {card.title}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
