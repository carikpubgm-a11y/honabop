"use client";

import type { ReactNode } from "react";
import { ButtonLink, SamplePriceTag } from "@/components/ui";
import { designPath } from "@/lib/share";
import { TextButton } from "@/features/konstruktor/controls";
import { MATERIALS, VARIANTS, isWardrobe, type Design, type PublicQuote } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";
import { rowsOf, type Piece } from "./logic";
import { Front, hasDoors, heightOf } from "./Front";
import { SHADOW, Standing } from "./Wall";
import { useScreenWidth } from "./useScreenWidth";

const text = t.hisobim.compare;

/** A light wall, so that a white plinth does not vanish. */
const SCENE =
  "[background-size:100%_calc(100%-46px),100%_100%] bg-no-repeat bg-[linear-gradient(104deg,transparent_22%,rgb(255_250_235/0.32)_22.2%,rgb(255_250_235/0.22)_44%,transparent_44.2%,transparent_47%,rgb(255_250_235/0.22)_47.2%,rgb(255_250_235/0.12)_68%,transparent_68.2%),linear-gradient(to_top,#c6a987_0_17px,#ab8d6c_17px_18px,#cdb495_18px_31px,#b1946f_31px_32px,#c9ae8e_32px_40px,#f4f2ea_40px_46px,#cfcabd_46px)] pb-5";
/** What this one is better at. */
const NOTE = "inline-block rounded-sm lg:whitespace-nowrap bg-paper-deep px-2 py-0.5 text-sm font-medium max-lg:mt-1 max-lg:block max-lg:w-fit lg:ml-3";
/** Between the closed and the open picture of one piece, mm. */
const BETWEEN = 220;

/** The surface of the front as it is, with the body behind it where that is another one. */
function Colour({ design: { spec, selection } }: { design: Design }) {
  const { body, front, door } = VARIANTS[selection.tier][selection.variant];
  const seen = isWardrobe(spec) ? (door ?? front) : front;
  return (
    <span aria-hidden className="mb-2 mt-1 flex h-9 w-24 overflow-hidden rounded-sm outline outline-line lg:mb-0 lg:mr-4 lg:mt-0 lg:inline-flex lg:align-middle">
      {[...new Set([seen, body])].map((id, i) => (
        <span key={id} className={i === 0 ? "grow" : "w-7"} style={{ backgroundColor: MATERIALS[id].color, backgroundImage: MATERIALS[id].look === "wood" ? `url(/textures/${id}.webp)` : undefined, backgroundSize: "6rem auto" }} />
      ))}
    </span>
  );
}

/** The second colour beside the front, in the engine's words. */
function bodyOf({ spec, selection }: Design): string | null {
  const { body, front, door } = VARIANTS[selection.tier][selection.variant];
  return (isWardrobe(spec) ? (door ?? front) : front) === body ? null : text.body(t.engine.materials[body]);
}

/** One piece drawn twice is still one piece: a word over each picture says which of its two states it is. */
const State = ({ name, high, children }: { name: string; /** As high as the tallest of them, so that the words stand in one line. */ high: string; children: ReactNode }) => (
  <span className="flex flex-col justify-between" style={{ height: `calc(${high} + 1.75rem)` }}>
    <span className="block text-center text-sm font-medium">{name}</span>
    {children}
  </span>
);

/** Two or three pieces measured against each other: drawn at one scale, then row by row. */
export function Compare({ pieces, quotes, onClear }: { pieces: Piece[]; quotes: (PublicQuote | null)[]; onClear: () => void }) {
  const designs = pieces.map(({ design }) => design);
  const rows = rowsOf(designs, quotes);
  const known = quotes.flatMap((quote) => (quote ? [quote.total] : []));
  const least = known.length === pieces.length ? Math.min(...known) : null;
  const widest = Math.max(...designs.map(({ spec }) => spec.width));
  const tallest = Math.max(...designs.map(heightOf));
  const three = pieces.length === 3;
  // Two pieces on a wide screen leave room for each of them twice: closed and open.
  const twice = useScreenWidth() >= 1024 && !three && designs.some(hasDoors);
  // One metre in a column: the widest fits beside the others, the tallest is no higher than the picture.
  const metre = `min(${(1000 / (twice ? 2 * widest + BETWEEN : widest)) * 95}cqw, ${1000 / tallest} * var(--tall))`;
  const high = `${metre} * ${tallest / 1000}`;
  // On a phone they stand one above the other: the colour of the doors and what is behind them are both worth seeing.
  const stacked = !twice && !three && designs.every(hasDoors);
  const label = "max-lg:hidden w-40 pr-6 text-left align-baseline font-normal text-graphite-soft";
  return (
    <section aria-labelledby="compare" className="page-x scroll-mt-4 max-lg:-scroll-mt-3 pb-12 pt-8 lg:pb-20 lg:pt-12" id="yonma-yon">
      <div className="flex items-end justify-between gap-6">
        <h2 id="compare" className="text-title">
          {text.title}
        </h2>
        <TextButton onClick={onClear}>{text.clear}</TextButton>
      </div>
      <div className="-mx-5 mt-6 overflow-x-auto px-5 lg:mx-0 lg:px-0">
        <table className={cx("w-full table-fixed border-collapse", three && "max-lg:w-[36rem]")}>
          <thead>
            {stacked ? (
              <tr>
                {pieces.map(({ id, design }) => (
                  <td key={id} className={cx(SCENE, "overflow-hidden px-2 pt-4 align-bottom")}>
                    <span className="@container block [--tall:11rem]">
                      <State high={high} name={text.closed}><Standing><Front design={design} scale={metre} className={SHADOW} /></Standing></State>
                    </span>
                  </td>
                ))}
              </tr>
            ) : null}
            <tr>
              {/* The wall goes on over the names of the rows. */}
              <td className="w-40 bg-[linear-gradient(to_top,#c6a987_0_17px,#ab8d6c_17px_18px,#cdb495_18px_31px,#b1946f_31px_32px,#c9ae8e_32px_40px,#f4f2ea_40px_46px,#cfcabd_46px)] max-lg:hidden" />
              {pieces.map(({ id, design }) => (
                <th key={id} scope="col" className={cx(SCENE, "overflow-hidden px-2 pt-4 text-left align-bottom font-normal lg:px-4 lg:pt-6")}>
                  <span className="block [--tall:11rem] lg:[--tall:21rem]">
                    <span className="@container grid items-end justify-items-start">
                      {twice && hasDoors(design) ? (
                        <span className="flex items-end" style={{ gap: `calc(${metre} * ${BETWEEN / 1000})` }}>
                          <State high={high} name={text.closed}><Standing><Front design={design} scale={metre} className={SHADOW} /></Standing></State>
                          <State high={high} name={text.open}><Standing><Front design={design} scale={metre} doors="open" full className={SHADOW} /></Standing></State>
                        </span>
                      ) : (
                        <State high={high} name={hasDoors(design) ? text.open : ""}><Standing><Front design={design} scale={metre} doors={hasDoors(design) ? "open" : "closed"} full className={SHADOW} /></Standing></State>
                      )}
                    </span>
                  </span>
                </th>
              ))}
            </tr>
            {/* One floor under all of them. */}
            <tr>
              <td className="max-lg:hidden" />
              {pieces.map(({ id, name }) => (
                <td key={id} className="px-2 pb-4 pt-3 align-baseline lg:px-4">
                  <span className="display block text-[1.75rem] leading-none lg:text-head">{name}</span>
                </td>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="border-y border-line">
              <th scope="row" className={cx(label, "py-4")}>
                {text.price}
              </th>
              {quotes.map((quote, i) => (
                <td key={pieces[i]!.id} className="px-2 py-4 align-baseline lg:px-4">
                  <span className="display block whitespace-nowrap text-[1.75rem] lg:text-5xl" data-testid={`compare-${i}`}>
                    {quote ? formatNumber(quote.total) : "..."} <span className="text-base lg:text-xl">{t.common.som}</span>
                  </span>
                  <span className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                    <SamplePriceTag />
                    {least !== null && quote && new Set(known).size > 1 && (three || quote.total === least) ? <span className={cx(quote.total === least && NOTE, quote.total === least && "ml-0!")}>{quote.total === least ? (three ? text.cheapest : text.cheaper(formatNumber(Math.max(...known) - least))) : text.more(formatNumber(quote.total - least))}</span> : null}
                  </span>
                </td>
              ))}
            </tr>
            {rows.map(({ name, values, notes, fronts }) => {
              const same = new Set(values).size === 1;
              return (
                <tr key={name} className="border-b border-line">
                  <th scope="row" className={cx(label, "py-3")}>
                    {name}
                  </th>
                  {values.map((value, i) => (
                    <td key={pieces[i]!.id} className="px-2 py-3 align-baseline max-lg:text-[15px] lg:px-4">
                      <span className="block text-sm text-graphite-soft lg:hidden">{name}</span>
                      {fronts ? <Colour design={designs[i]!} /> : null}
                      {/* What is the same everywhere does not help to choose. */}
                      <span className={same ? "text-graphite-soft" : "font-semibold"}>{value}</span>
                      {fronts && bodyOf(designs[i]!) ? <span className="text-graphite-soft">, {bodyOf(designs[i]!)}</span> : null}
                      {notes?.[i] ? <span className={NOTE}>{notes[i]}</span> : null}
                    </td>
                  ))}
                </tr>
              );
            })}
            <tr>
              <td className="max-lg:hidden" />
              {pieces.map(({ id, name, design }) => (
                <td key={id} className="px-2 pt-5 lg:px-4">
                  <ButtonLink href={designPath(design)} tone="secondary" aria-label={`${name}: ${t.hisobim.piece.open}`}>
                    {t.hisobim.piece.open}
                  </ButtonLink>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
