"use client";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { SamplePriceTag } from "@/components/ui";
import type { MaterialText } from "@/content/materials";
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
  const params = useSearchParams();
  const read = (key: "a" | "b"): MaterialRow => {
    const parsed = materialIdSchema.safeParse(params.get(key));
    return rows.find((row) => row.id === (parsed.success ? parsed.data : START[key])) ?? rows.find((row) => row.id === START[key])!;
  };
  const pair = { a: read("a"), b: read("b") };
  const choose = (key: "a" | "b", id: string) => {
    const next = new URLSearchParams({ a: pair.a.id, b: pair.b.id, [key]: id });
    window.history.replaceState(null, "", `${window.location.pathname}?${next}`);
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
  const table = (questions: Question[]) => (
    <table className="w-full table-fixed text-left align-top md:text-lg">
      <thead className="sr-only">
        <tr>
          <th scope="col">{names[pair.a.id]}</th>
          <th scope="col">{names[pair.b.id]}</th>
        </tr>
      </thead>
      {questions.map(({ name, answer }) => (
        <tbody key={name} className="border-t border-line first-of-type:border-t-0">
          <tr>
            <th colSpan={2} scope="rowgroup" className="pt-4 text-base font-normal text-graphite-soft">
              {name}
            </th>
          </tr>
          <tr>
            <td className="hyphens-auto pb-5 pr-3 pt-1 align-top md:pr-12">{answer(pair.a)}</td>
            <td className="hyphens-auto pb-5 pl-3 pt-1 align-top md:pl-12">{answer(pair.b)}</td>
          </tr>
          {name === text.rows.price ? (
            <tr>
              <td colSpan={2} className="pb-6 align-top">
                {gap > 0 ? <strong className="display block text-head">{text.gap(formatSom(gap))}</strong> : null}
                <span className="mt-2 block max-w-[80ch] text-base text-graphite-soft">{priceNote}</span>
              </td>
            </tr>
          ) : null}
        </tbody>
      ))}
    </table>
  );
  return (
    <section aria-label={text.compare} id="solishtirish" className="scroll-mt-4">
      <div className="grid grid-cols-2">
        {(["a", "b"] as const).map((key) => (
          <div key={key}>
            <div className="aspect-square overflow-hidden max-md:[&_figcaption]:hidden md:aspect-auto md:h-[clamp(18rem,48svh,30rem)]">{pictures[pair[key].id]}</div>
          </div>
        ))}
      </div>
      <div className="page-x pb-16 pt-3 md:pb-24 md:pt-5">
        <p className="pb-2 text-sm text-graphite-soft md:hidden">{t.common.render}</p>
        <div className="mb-1 grid grid-cols-2 md:mb-3">
          {(["a", "b"] as const).map((key) => (
          <label key={key} className={key === "a" ? "pr-1.5 md:pr-12" : "pl-1.5 md:pl-12"}>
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
