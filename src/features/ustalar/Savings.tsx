"use client";
import { useDeferredValue, useMemo, useState } from "react";
import { SamplePriceTag, TextField } from "@/components/ui";
import { DEFAULT_SHEET, MATERIALS, type MaterialCutPlan, type MaterialId } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { buildFurniture, samplePriceList } from "@/lib/engine";
import { formatMm, formatNumber, formatSom } from "@/lib/format";
import { t } from "@/lib/i18n";
import { Elevation } from "./Elevation";
import { SHEET_FILL, SheetMap } from "./SheetMap";
import { ORDER_TONE } from "./logic/colors";
import { EXAMPLES, FIRST_CHOICE, planAlone, savedMoney, savingsOf, type ExampleId } from "./logic/savings";

const text = t.ustalar.savings;
const builds = EXAMPLES.map(({ id, spec }) => ({ id, build: buildFurniture(spec) }));
const PRICED = ["ldsp-white", "ldsp-oak"] as const satisfies readonly MaterialId[];

/** "480 000" -> 480000, null when it is not a whole amount. */
const readPrice = (raw: string) => {
  const digits = raw.replace(/[\s\u00a0]/g, "");
  return /^\d{1,9}$/.test(digits) ? Number(digits) : null;
};

export function Savings() {
  const [chosen, setChosen] = useState<readonly ExampleId[]>(FIRST_CHOICE);
  const counted = useDeferredValue(chosen);
  const result = useMemo(() => savingsOf(counted), [counted]);
  const [typed, setTyped] = useState(() => {
    const { materials } = samplePriceList();
    return Object.fromEntries(PRICED.map((id) => [id, formatNumber(materials[id].amount)])) as Record<(typeof PRICED)[number], string>;
  });
  const [shown, setShown] = useState<"separately" | "shared">("shared");
  const [ownPrices, setOwnPrices] = useState(false);
  const prices = useMemo(() => {
    const list = samplePriceList();
    for (const id of PRICED) list.materials[id].amount = readPrice(typed[id]) ?? NaN;
    return list;
  }, [typed]);
  const money = savedMoney(result, prices);
  const toggle = (id: ExampleId) => setChosen(EXAMPLES.map((e) => e.id).filter((other) => (other === id) !== chosen.includes(other)));

  return (
    <>
      <div className="grid items-start gap-x-14 gap-y-10 md:grid-cols-2 md:gap-y-12">
        <div>
          <h2 className="text-title">{text.title}</h2>
          <p className="mt-5 max-w-[48ch] text-balance text-lg">{text.text}</p>
        </div>
        <div role="status" className="max-md:order-last">
          {counted.length < 2 ? (
            <p className="text-xl font-semibold">{text.chooseMore}</p>
          ) : result.saved > 0 ? (
            <>
              <p className="display text-title">{text.saved(result.separately, result.shared, result.saved)}</p>
              {Number.isNaN(money) ? null : (
                <p className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-lg">
                  {text.money}: <strong className="text-2xl">{formatSom(money)}</strong>
                  {ownPrices ? null : <SamplePriceTag />}
                </p>
              )}
            </>
          ) : (
            <p className="text-xl font-semibold">{text.savedNone}</p>
          )}
        </div>
      <fieldset className="min-w-0 md:col-span-2">
        <legend className="sr-only">{text.choose}</legend>
        <p className="mb-3 text-graphite-soft sm:hidden">{text.widthNote}</p>
        <div className="mm-paper flex flex-wrap items-end bg-white pt-4 [--mm:4px] [--s:0.0385px] sm:[--s:0.05px] md:justify-between md:[--s:0.056px] lg:[--s:0.074px] xl:[--s:0.09px]">
          {builds.map(({ id, build }) => {
            const on = chosen.includes(id);
            const { width, height, depth } = build.spec;
            return (
              <label
                key={id}
                className={cx(
                  "group relative grid grow cursor-pointer justify-items-stretch",
                  "has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-measure",
                )}
              >
                <input type="checkbox" className="sr-only" checked={on} onChange={() => toggle(id)} aria-label={text.option(id, `${width} × ${height} × ${formatMm(depth)}`)} />
                <span className="grid justify-items-center border-b-2 border-graphite px-2 pt-6 md:px-1.5">
                  <span className="block" style={{ width: `calc(var(--s) * ${width})` }}>
                    <Elevation build={build} className={cx("block w-full transition-opacity", on ? "" : "opacity-30 group-hover:opacity-60")} />
                  </span>
                </span>
                <span aria-hidden className="flex items-center justify-center gap-2 py-2.5 max-md:flex-col max-md:gap-0.5">
                  <span
                    className="display relative grid size-9 place-items-center rounded-full border-2 border-graphite text-xl"
                    style={on ? { background: ORDER_TONE[id].fill, color: ORDER_TONE[id].ink } : undefined}
                  >
                    {id}
                    {on ? (
                      <svg viewBox="0 0 16 16" className="absolute -right-2 -top-2 size-4.5 rounded-full bg-graphite text-paper">
                        <path d="m4.4 8.3 2.5 2.5 4.8-5.3" fill="none" stroke="currentColor" strokeWidth="1.8" />
                      </svg>
                    ) : null}
                  </span>
                  <span className={cx("whitespace-nowrap text-sm", !on && "text-graphite-soft")}>
                    {formatNumber(width)}
                    <span className="max-sm:hidden"> mm</span>
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
      </div>

      <div role="group" aria-label={text.compare} className="mt-10 grid grid-cols-2 gap-3 md:hidden">
        {(["separately", "shared"] as const).map((which) => (
          <button
            key={which}
            type="button"
            aria-pressed={shown === which}
            onClick={() => setShown(which)}
            className={cx("flex flex-col items-start gap-1 rounded-md border px-4 pb-3 pt-4 text-left", shown === which ? "border-graphite bg-graphite text-paper" : "border-line")}
          >
            <span className="display block text-poster">{result[which]}</span>
            {which === "shared" ? text.together : text.separately}
            <span className={cx("mt-auto pt-1 text-sm", shown === which ? "opacity-75" : "underline underline-offset-4")}>{shown === which ? text.shown : text.show}</span>
          </button>
        ))}
      </div>
      <div aria-busy={counted !== chosen} className="mt-5 grid gap-x-14 md:mt-14 md:grid-cols-2">
        <Stack title={text.separately} count={result.separately} plans={counted.flatMap(planAlone)} className={cx(shown === "shared" && "max-md:hidden")} />
        <Stack title={text.together} count={result.shared} plans={result.together} ghosts={Math.max(0, result.saved)} strong className={cx(shown === "separately" && "max-md:hidden")} />
      </div>
      <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-graphite-soft">
        {PRICED.map((id) => (
          <li key={id} className="flex items-center gap-2">
            <span aria-hidden className="block h-4 w-6 border border-graphite" style={{ background: SHEET_FILL[MATERIALS[id].grain ? "grain" : "plain"] }} />
            {text.rest(t.engine.materials[id])}
          </li>
        ))}
      </ul>
      <div className="mt-10 grid items-start gap-x-14 gap-y-8 md:grid-cols-2">
        <div className="grid gap-4 sm:grid-cols-2">
          {PRICED.map((id) => (
            <TextField
              key={id}
              label={text.priceOf(t.engine.materials[id])}
              inputMode="numeric"
              autoComplete="off"
              suffix={t.common.som}
              value={typed[id]}
              error={readPrice(typed[id]) === null ? text.badPrice : null}
              onChange={(event) => {
                setOwnPrices(true);
                setTyped({ ...typed, [id]: event.target.value });
              }}
            />
          ))}
        </div>
        <p className="text-graphite-soft">
          {text.note(formatNumber(DEFAULT_SHEET.length), formatMm(DEFAULT_SHEET.width), DEFAULT_SHEET.kerf, DEFAULT_SHEET.trim)}
        </p>
      </div>
    </>
  );
}

function Stack({ title, count, plans, ghosts = 0, strong, className }: { title: string; count: number; plans: MaterialCutPlan[]; ghosts?: number; strong?: boolean; className?: string }) {
  const sheets = plans.flatMap(({ material, nest }) => nest.sheets.map(({ placements }) => ({ material, sheet: nest.sheet, placements })));
  return (
    <section className={className}>
      <div className="flex items-end gap-4 max-md:sr-only">
        <span className={cx("display text-poster", !strong && "text-graphite-soft")}>{count}</span>
        <h3 className="pb-2 text-lg leading-tight tracking-normal">
          {text.sheets}
          <span className="block font-normal">{title}</span>
        </h3>
      </div>
      <ul className="mt-4 grid grid-cols-3 gap-2 md:grid-cols-5">
        {sheets.map(({ material, sheet, placements }, i) => (
          <li key={i}>
            <SheetMap
              sheet={sheet}
              placements={placements}
              grain={MATERIALS[material].grain}
              label={text.sheet(i + 1, t.engine.materials[material], [...new Set(placements.map((p) => p.orderRef))].sort().join(", "))}
            />
          </li>
        ))}
        {Array.from({ length: ghosts }, (_, i) => (
          <li key={`ghost-${i}`} aria-hidden className="grid place-items-center border-2 border-dashed border-graphite-soft text-sm text-graphite-soft" style={{ aspectRatio: DEFAULT_SHEET.length / DEFAULT_SHEET.width }}>
            {text.spared}
          </li>
        ))}
      </ul>
    </section>
  );
}
