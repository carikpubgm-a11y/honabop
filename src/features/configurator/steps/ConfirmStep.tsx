"use client";

import type { ReactNode } from "react";
import { Button, Message, SamplePriceTag } from "@/components/ui";
import { WALL_FIT_GAP_MM, type PublicQuote } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { addWorkingDays } from "@/lib/engine";
import { formatDate, formatMm, formatSom, todayIso } from "@/lib/format";
import { dataMode } from "@/lib/data/mode";
import { t } from "@/lib/i18n";
import type { Patch } from "../Builder";
import type { Draft } from "../logic/draft";
import type { Plan } from "../logic/plan";
import { issueText } from "./SizeStep";

const text = t.configurator.confirm;

interface ConfirmStepProps {
  draft: Draft;
  patch: Patch;
  plan: Plan;
  quote: PublicQuote;
  attempted: boolean;
  /** The open sample takes no orders, so it asks for nothing here. */
  sampleOnly: boolean;
  onEditSize: () => void;
}

export function ConfirmStep({ draft, patch, plan, quote, attempted, sampleOnly, onEditSize }: ConfirmStepProps) {
  const { room, spec } = plan;
  const inside = t.configurator.inside.kinds;
  const { tier, variant } = draft.selection;
  const invalid = attempted && !draft.confirmed;
  return (
    <>
      <p className="-mt-4 text-graphite-soft">{dataMode === "demo" ? text.introDemo : text.intro}</p>
      {!plan.complete && !sampleOnly ? (
        <Message tone="error" className="grid justify-items-start gap-3">
          <p>{text.sampleBlocks}</p>
          <Button onClick={onEditSize}>{text.enterOwn}</Button>
        </Message>
      ) : null}

      <Facts title={text.wardrobe}>
        <Fact name={text.width} strong>{formatMm(spec.width)}</Fact>
        <Fact name={text.height} strong>{formatMm(spec.height)}</Fact>
        <Fact name={text.depth} strong>{formatMm(spec.depth)}</Fact>
        <Fact name={text.sections}>{spec.sections.map((kind) => inside[kind].title).join(", ")}</Fact>
      </Facts>
      {spec.mount === "wall-to-wall" ? (
        <p className="-mt-4 text-sm text-graphite-soft">{t.configurator.size.wallGap(formatMm(WALL_FIT_GAP_MM))}</p>
      ) : null}

      {plan.complete ? (
        <Facts title={text.measured}>
          <Fact name={text.width}>{room.widths.map(formatMm).join(", ")}</Fact>
          <Fact name={text.height}>{room.heights.map(formatMm).join(", ")}</Fact>
          <Fact name={text.depth}>{formatMm(room.depth)}</Fact>
          <Fact name={text.ceiling}>{formatMm(room.ceiling)}</Fact>
        </Facts>
      ) : null}

      <Facts title={text.choice}>
        <Fact name={text.material}>
          {t.configurator.budget.tiers[tier].title}: {t.configurator.budget.variants[tier][variant]}
        </Fact>
        <Fact name={text.price} strong>
          <span className="inline-flex flex-wrap items-center justify-end gap-2">
            {formatSom(quote.total)}
            {quote.isSample ? <SamplePriceTag /> : null}
          </span>
        </Fact>
        <Fact name={text.ready}>{text.readyBy(formatDate(addWorkingDays(todayIso(), quote.leadDays)))}</Fact>
      </Facts>

      {plan.errors.map((e) => (
        <Message key={e.code} tone="error">
          {issueText(e)}
        </Message>
      ))}
      {plan.warnings.map((w) => (
        <Message key={`${w.code}-${w.section}`} tone="warning">
          {issueText(w)}
        </Message>
      ))}

      {plan.complete && !sampleOnly ? (
        <div className="grid gap-2">
          <label
            className={cx(
              "flex min-h-14 cursor-pointer items-center gap-3 rounded-md border bg-white px-4 py-3 font-semibold",
              invalid ? "border-danger" : "border-graphite",
            )}
          >
            <input
              type="checkbox"
              className="size-6 shrink-0 accent-graphite"
              checked={draft.confirmed}
              onChange={(e) => patch({ confirmed: e.target.checked })}
              aria-invalid={invalid ? true : undefined}
              aria-describedby={invalid ? "confirm-error" : undefined}
            />
            {text.checkbox}
          </label>
          {invalid ? (
            <p id="confirm-error" role="alert" className="text-sm font-medium text-danger">
              {text.checkboxError}
            </p>
          ) : null}
          <Button tone="quiet" onClick={onEditSize} className="-ml-5 justify-self-start">
            {text.change}
          </Button>
        </div>
      ) : null}
    </>
  );
}

export function Facts({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-1 text-lg">{title}</h3>
      <dl className="divide-y divide-line border-y border-line">{children}</dl>
    </section>
  );
}

export function Fact({ name, strong, children }: { name: string; strong?: boolean; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt className="shrink-0 text-graphite-soft">{name}</dt>
      <dd className={cx("text-right tabular-nums", strong && "text-lg font-semibold")}>{children}</dd>
    </div>
  );
}
