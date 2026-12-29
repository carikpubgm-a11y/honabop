"use client";

import { SamplePriceTag } from "@/components/ui";
import { MATERIALS, TIERS, VARIANTS, type TierSelection } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { addWorkingDays } from "@/lib/engine";
import { formatDate, formatSom, todayIso } from "@/lib/format";
import { t } from "@/lib/i18n";
import type { Patch } from "../Builder";
import { Choice } from "../Choice";
import type { Draft } from "../logic/draft";
import { selectionKey, type Quotes } from "../logic/quotes";

const text = t.configurator.budget;

export function BudgetStep({ draft, patch, quotes }: { draft: Draft; patch: Patch; quotes: Quotes }) {
  const isSample = Object.values(quotes).some((q) => q.isSample);
  return (
    <>
      <div className="-mt-4 grid gap-1 text-graphite-soft">
        <p>{text.intro}</p>
        <p>
          {text.includes} {isSample ? text.sampleNote : null}
        </p>
      </div>
      {TIERS.map((tier) => {
        const lead = quotes[selectionKey({ tier, variant: 1 })]!.leadDays;
        const chosen = draft.selection.tier === tier;
        return (
          <fieldset key={tier} className={cx("min-w-0 rounded-lg border p-3 min-[390px]:p-4", chosen ? "border-graphite bg-white" : "border-line")}>
            <legend className="sr-only">{text.tiers[tier].title}</legend>
            <h3 className="text-xl">{text.tiers[tier].title}</h3>
            <p className="mt-1.5 text-sm leading-snug">{text.tiers[tier].why}</p>
            <p className="mt-1.5 text-sm text-graphite-soft">{text.ready(formatDate(addWorkingDays(todayIso(), lead)), lead)}</p>
            <div className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-2">
              {([1, 2, 3] as const).map((variant) => {
                const selection = { tier, variant };
                const quote = quotes[selectionKey(selection)]!;
                return (
                  <Choice
                    key={variant}
                    name="variant"
                    checked={chosen && draft.selection.variant === variant}
                    onSelect={() => patch({ selection })}
                  >
                    <Swatch selection={selection} />
                    <span className="grid min-w-0 gap-0.5 wrap-break-word">
                      <span className="leading-snug">{text.variants[tier][variant]}</span>
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="min-w-0 text-lg font-semibold leading-tight tabular-nums">{formatSom(quote.total)}</span>
                        {quote.isSample ? <SamplePriceTag /> : null}
                      </span>
                    </span>
                  </Choice>
                );
              })}
            </div>
          </fieldset>
        );
      })}
    </>
  );
}

function Swatch({ selection }: { selection: TierSelection }) {
  const { door, body } = VARIANTS[selection.tier][selection.variant];
  const { color, accent, look } = MATERIALS[door ?? body];
  const background = {
    matte: color,
    satin: `linear-gradient(135deg, ${color} 35%, #ffffff88 50%, ${color} 65%), ${color}`,
    wood: `repeating-linear-gradient(92deg, ${color} 0 5px, ${accent} 6px, ${color} 8px 11px, ${accent}aa 12px)`,
    mirror: `linear-gradient(135deg, #f4f7f7 0 30%, ${accent} 31% 48%, ${color} 49% 70%, #f4f7f7 71%)`,
    glass: `linear-gradient(135deg, ${color}66 0 40%, #ffffff 41% 52%, ${color}88 53%)`,
  }[look];
  return (
    <span
      aria-hidden
      className="grid size-9 shrink-0 rounded-sm min-[390px]:size-12 border border-graphite-soft"
      style={{ background, borderWidth: look === "glass" ? 5 : 1, borderColor: look === "glass" ? accent : undefined }}
    >
      {door === null ? <span className="m-1.5 border-y-2 border-t-2 border-graphite bg-paper" /> : null}
    </span>
  );
}
