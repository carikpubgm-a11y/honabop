"use client";
import type { ReactNode } from "react";
import { SamplePriceTag } from "@/components/ui";
import type { MaterialText } from "@/content/materials";
import { useAddress } from "@/features/katalog/useAddress";
import { materialIdSchema, type MaterialId } from "@/lib/contracts";
import { formatSom } from "@/lib/format";
import { t } from "@/lib/i18n";

const text = t.katalog.materials;
const names = t.engine.materials;

export interface MaterialRow extends MaterialText {
  used: string;
  price: number | null;
}
interface CompareProps {
  rows: MaterialRow[];
  pictures: Partial<Record<MaterialId, ReactNode>>;
  priceNote: string;
}

interface Question {
  name: string;
  answer: (row: MaterialRow) => ReactNode;
}

const START = { a: "ldsp-white", b: "veneer-oak" } as const;

const Told = ({ short, children }: { short: string; children: ReactNode }) => (
  <>
    <strong className="display mb-1 block text-[1.5rem] md:text-head">{short}</strong>
    {children}
  </>
);

/** Two surfaces side by side with the same questions asked to both. The choice is in the address, so it can be sent. */
export function Compare({ rows, pictures, priceNote }: CompareProps) {
  const [params, setAddress] = useAddress();
  const read = (key: "a" | "b"): MaterialRow => {
    const parsed = materialIdSchema.safeParse(params.get(key));
    return rows.find((row) => row.id === (parsed.success ? parsed.data : START[key])) ?? rows.find((row) => row.id === START[key])!;
  };
  const pair = { a: read("a"), b: read("b") };
  const choose = (key: "a" | "b", id: string) => {
    const next = new URLSearchParams({ a: pair.a.id, b: pair.b.id, [key]: id });
    setAddress(`?${next}`, "replace");
  };
  const gap = pair.a.price !== null && pair.b.price !== null ? Math.abs(pair.a.price - pair.b.price) : 0;
  const price = (row: MaterialRow) =>
    row.price === null ? (
      text.priceNone
    ) : (
      <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <span className="display text-[1.5rem] md:text-head">{formatSom(row.price)}</span>
        <SamplePriceTag />
      </span>
    );
  const first: Question[] = [
    { name: text.rows.price, answer: price },
    { name: text.rows.bad, answer: (row) => row.bad },
    { name: text.rows.wet, answer: (row) => <Told short={row.short.wet}>{row.wet}</Told> },
    { name: text.rows.scratch, answer: (row) => <Told short={row.short.scratch}>{row.scratch}</Told> },
  ];
  const rest: Question[] = [
    { name: text.rows.what, answer: (row) => row.what },
    { name: text.rows.good, answer: (row) => row.good },
    { name: text.rows.clean, answer: (row) => row.clean },
    { name: text.rows.budget, answer: (row) => row.used },
  ];
  // The question stands above its answers on a phone and between them on a wide screen. The roles keep it a table for a screen reader.
  const table = (questions: Question[]) => (
    <table role="table" className="block w-full text-left md:text-lg">
      <thead role="rowgroup" className="sr-only">
        <tr role="row">
          <th role="columnheader">{names[pair.a.id]}</th>
          <th role="columnheader">{text.question}</th>
          <th role="columnheader">{names[pair.b.id]}</th>
        </tr>
      </thead>
      {questions.map(({ name, answer }) => (
        <tbody key={name} role="rowgroup" className="block border-t border-line first-of-type:border-t-0">
          <tr role="row" className="grid grid-cols-2 gap-x-6 pb-5 pt-4 md:grid-cols-3 md:gap-x-12 md:py-6">
            <td role="cell" className="row-start-2 pt-1 hyphens-auto md:row-start-1 md:pt-0">
              {answer(pair.a)}
            </td>
            <th role="rowheader" className="col-span-2 row-start-1 text-base font-normal text-graphite-soft md:col-span-1 md:text-center md:text-lg">
              {name}
            </th>
            <td role="cell" className="row-start-2 pt-1 hyphens-auto md:row-start-1 md:pt-0">
              {answer(pair.b)}
            </td>
          </tr>
        </tbody>
      ))}
    </table>
  );
  return (
    <section aria-label={text.compare} id="solishtirish" className="scroll-mt-4">
      <div className="grid grid-cols-2 md:grid-cols-3">
        {(["a", "b"] as const).map((key) => (
          <div key={key} className="aspect-square w-full overflow-hidden max-md:[&_figcaption]:hidden md:max-h-[34rem]">
            {pictures[pair[key].id]}
          </div>
        ))}
        {/* What the choice costs, between the two on a wide screen and under them on a phone. */}
        <div className="col-span-2 flex flex-col justify-center gap-3 bg-graphite-deep px-5 py-5 text-paper md:order-none md:col-span-1 md:col-start-2 md:row-start-1 md:items-center md:px-8 md:text-center">
          <p className="text-lg">{gap > 0 ? text.gapFor : text.noGap}</p>
          {gap > 0 ? (
            <p className="flex flex-wrap items-center gap-x-3 gap-y-3 md:flex-col">
              <strong className="display text-title md:text-[clamp(2.4rem,5vw,5rem)]">{formatSom(gap)}</strong>
              <SamplePriceTag />
            </p>
          ) : null}
          <p className="max-w-[36ch] text-paper/75 max-md:text-sm">{priceNote}</p>
        </div>
      </div>
      <div className="page-x pb-16 pt-3 md:pb-24 md:pt-5">
        <p className="pb-2 text-sm text-graphite-soft md:hidden">{t.common.render}</p>
        <div className="mb-1 grid grid-cols-2 gap-x-3 md:mb-2 md:grid-cols-3 md:gap-x-12">
          {(["a", "b"] as const).map((key) => (
          <label key={key} className={key === "b" ? "md:col-start-3" : undefined}>
            <span className="sr-only">{key === "a" ? text.left : text.right}</span>
            <span className="relative flex w-full max-w-md items-center rounded-md bg-paper-deep focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-measure">
              <span aria-hidden className="min-h-12 w-full content-center rounded-md py-1.5 pl-3 pr-8 font-semibold leading-tight md:min-h-14 md:pl-5 md:text-xl">
                {names[pair[key].id]}
              </span>
              <select
                value={pair[key].id}
                onChange={(event) => choose(key, event.target.value)}
                className="absolute inset-0 h-full w-full cursor-pointer appearance-none opacity-0"
              >
                {rows.map((row) => (
                  <option key={row.id} value={row.id}>
                    {names[row.id]}
                  </option>
                ))}
              </select>
              <svg viewBox="0 0 12 8" className="pointer-events-none absolute right-3 w-3 md:right-5 md:w-3.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="m1 1 5 5 5-5" />
              </svg>
            </span>
          </label>
          ))}
        </div>
        <p role="status" className={pair.a.id === pair.b.id ? "mb-6 text-lg" : "sr-only"}>
          {pair.a.id === pair.b.id ? text.same : `${names[pair.a.id]}, ${names[pair.b.id]}`}
        </p>
        {table(first)}
        <details className="group border-y border-line">
          <summary className="flex min-h-14 items-center justify-between gap-4 text-lg font-semibold [&::-webkit-details-marker]:hidden">
            {text.moreRows}
            <svg viewBox="0 0 12 8" className="w-4 shrink-0 group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              <path d="m1 1 5 5 5-5" />
            </svg>
          </summary>
          {table(rest)}
        </details>
      </div>
    </section>
  );
}
