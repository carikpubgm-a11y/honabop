"use client";

import { SamplePriceTag } from "@/components/ui";
import { TextButton } from "@/features/konstruktor/controls";
import { Mini } from "@/features/konstruktor/panels";
import type { PublicQuote } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";
import { rowsOf, type Piece } from "./logic";
import { Front, heightOf } from "./Wall";

const text = t.hisobim.compare;

/** Two or three pieces measured against each other: drawn at one scale, then row by row. */
export function Compare({ pieces, quotes, onClear }: { pieces: Piece[]; quotes: (PublicQuote | null)[]; onClear: () => void }) {
  const designs = pieces.map(({ design }) => design);
  const rows = rowsOf(designs, quotes);
  const known = quotes.flatMap((quote) => (quote ? [quote.total] : []));
  const least = known.length === pieces.length ? Math.min(...known) : null;
  const widest = Math.max(...designs.map(({ spec }) => spec.width));
  const tallest = Math.max(...designs.map(heightOf));
  const three = pieces.length === 3;
  // One metre in a column: the widest fits beside the others, the tallest is no higher than the picture.
  const metre = `min(${(1000 / widest) * 100}cqw, ${1000 / tallest} * var(--tall))`;
  const label = "max-lg:hidden w-40 pr-6 text-left align-baseline font-normal text-graphite-soft";
  return (
    <section aria-labelledby="compare" className="page-x py-12 lg:py-20">
      <div className="flex items-end justify-between gap-6">
        <h2 id="compare" className="text-title">
          {text.title}
        </h2>
        <TextButton onClick={onClear}>{text.clear}</TextButton>
      </div>
      <div className="-mx-5 mt-6 overflow-x-auto px-5 lg:mx-0 lg:px-0">
        <table className={cx("w-full table-fixed border-collapse", three && "max-lg:w-[36rem]")}>
          <thead>
            <tr>
              <td className="w-40 max-lg:hidden" />
              {pieces.map(({ id, design }) => (
                <th key={id} scope="col" className="pr-3 text-left align-bottom font-normal lg:px-4">
                  <span className="block [--tall:11rem] lg:[--tall:21rem]">
                    <span className="@container grid h-(--tall) items-end justify-items-start">
                      <Front design={design} scale={metre} open />
                    </span>
                  </span>
                </th>
              ))}
            </tr>
            {/* One floor under all of them. */}
            <tr className="border-t-2 border-graphite">
              <td className="max-lg:hidden" />
              {pieces.map(({ id, name }) => (
                <td key={id} className="pb-4 pr-3 pt-3 align-baseline lg:px-4">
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
                <td key={pieces[i]!.id} className="py-4 pr-3 align-baseline lg:px-4">
                  <span className="display block whitespace-nowrap text-[1.75rem] lg:text-5xl" data-testid={`compare-${i}`}>
                    {quote ? formatNumber(quote.total) : "..."} <span className="text-base lg:text-xl">{t.common.som}</span>
                  </span>
                  <span className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                    <SamplePriceTag />
                    {least !== null && quote ? <span className={cx(quote.total === least && "font-semibold")}>{quote.total === least ? text.cheapest : text.more(formatNumber(quote.total - least))}</span> : null}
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
                    <td key={pieces[i]!.id} className="py-3 pr-3 align-baseline tabular-nums max-lg:text-[15px] lg:px-4">
                      <span className="block text-sm text-graphite-soft lg:hidden">{name}</span>
                      {fronts ? <Mini {...designs[i]!} className="mb-2 mt-1 h-16 max-w-full lg:float-left lg:mb-0 lg:mr-4" /> : null}
                      {/* What is the same everywhere does not help to choose. */}
                      <span className={same ? "text-graphite-soft" : "font-semibold"}>{value}</span>
                      {notes?.[i] ? <span className="ml-2 text-sm font-semibold">{notes[i]}</span> : null}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
