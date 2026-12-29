"use client";

import { useMemo, type FormEvent } from "react";
import { Button, Message, SamplePriceTag, TextField } from "@/components/ui";
import { TIERS, type PriceList, type WardrobeSpec } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { buildWardrobe, quote } from "@/lib/engine";
import { formatDate, formatNumber, todayIso } from "@/lib/format";
import { t } from "@/lib/i18n";
import { sizeText, variantName } from "./describe";
import { MaterialName, Price, Section } from "./pieces";
import {
  applyDraft,
  confirmPrices,
  getEntry,
  isEmptyDraft,
  parseWhole,
  PRICE_GROUPS,
  PRICE_PATHS,
  staleDays,
  type PriceDraft,
  type PriceField,
} from "./price-fields";
import { useCabinet } from "./shell";

const text = t.maker.prices;

const SAMPLE: WardrobeSpec = {
  width: 1800, height: 2300, depth: 600, sections: ["shelves", "rail", "drawers"], doors: true, mount: "freestanding",
};
const sampleBuild = buildWardrobe(SAMPLE);

/** Typed numbers become readable once the person leaves the field. */
const tidy = (value: string) => {
  const number = parseWhole(value);
  return number === null ? value : formatNumber(number);
};

export function MakerPrices() {
  const { maker, prices } = useCabinet();
  const { draft, edit, save, state, error } = prices;
  const today = todayIso();

  const { priceList: list, queueDays, errors } = useMemo(() => applyDraft(maker, draft, today), [maker, draft, today]);
  const invalid = Object.keys(errors).length > 0;
  const staleCount = PRICE_PATHS.filter((path) => staleDays(getEntry(list, path), today) !== null).length;
  const saveIfTyped = () => {
    if (!isEmptyDraft(draft)) save();
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save();
  };
  const status =
    error ??
    (invalid
      ? text.hasErrors
      : state === "saving"
        ? text.saving
        : !isEmptyDraft(draft)
          ? text.unsaved
          : state === "saved"
            ? text.saved
            : "");

  return (
    <form onSubmit={submit}>
      <h1 className="text-3xl sm:text-4xl">{text.title}</h1>
      <p className="mt-3 text-lg">{text.intro}</p>

      <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_20rem] lg:items-start lg:gap-14">
        <aside className="grid gap-8 lg:sticky lg:top-6 lg:order-last">
          <ConfirmSwitch
            confirmed={list.confirmed}
            disabled={state === "saving" || invalid}
            onChange={(on) => save((saved) => (on ? confirmPrices(saved, today) : { ...saved, confirmed: false }))}
          />
          <SampleCost priceList={list} queueDays={queueDays} />
        </aside>

        <div className="grid min-w-0 gap-10">
          {staleCount ? <Message tone="warning">{text.staleSummary(staleCount)}</Message> : null}
          {PRICE_GROUPS.map((group) => (
            <Section key={group.title} title={group.title}>
              <ul>
                {group.fields.map((field) => (
                  <PriceRow
                    key={field.path}
                    field={field}
                    list={list}
                    today={today}
                    draft={draft}
                    error={errors[field.path]}
                    onEdit={edit}
                    onLeave={saveIfTyped}
                    onSave={save}
                  />
                ))}
              </ul>
            </Section>
          ))}
          <Section title={text.groups.work}>
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField
                label={text.laborPercent}
                hint={text.laborHint}
                error={errors.laborPercent}
                inputMode="numeric"
                autoComplete="off"
                suffix="%"
                value={draft.laborPercent ?? String(list.laborPercent)}
                onChange={(event) => edit({ laborPercent: event.target.value })}
                onBlur={saveIfTyped}
              />
              <TextField
                label={text.queueDays}
                hint={text.queueHint}
                error={errors.queueDays}
                inputMode="numeric"
                autoComplete="off"
                suffix={text.days}
                value={draft.queueDays ?? String(maker.queueDays)}
                onChange={(event) => edit({ queueDays: event.target.value })}
                onBlur={saveIfTyped}
              />
            </div>
          </Section>
        </div>
      </div>

      <SaveBar
        total={quote(sampleBuild, list, { tier: "medium", variant: 1 }).total}
        sample={!list.confirmed}
        status={status}
        isError={Boolean(error) || invalid}
      />
    </form>
  );
}

interface PriceRowProps {
  field: PriceField;
  list: PriceList;
  today: string;
  draft: PriceDraft;
  error?: string;
  onEdit: (change: Partial<PriceDraft>) => void;
  /** Leaving a field saves it if something was typed. */
  onLeave: () => void;
  onSave: () => void;
}

function PriceRow({ field: { path, label, per, material }, list, today, draft, error, onEdit, onLeave, onSave }: PriceRowProps) {
  const entry = getEntry(list, path);
  const stale = staleDays(entry, today);
  const typed = draft.amounts[path];
  const setAmount = (value: string) => onEdit({ amounts: { ...draft.amounts, [path]: value } });
  const checked = draft.checked.includes(path);
  const neverChecked = entry.updatedAt === null;
  return (
    <li className="border-t border-line py-4">
      <div className="mb-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 className="text-lg">{material ? <MaterialName material={material} /> : label}</h3>
        <span className="text-graphite-soft">{per}</span>
        {!list.confirmed && neverChecked ? <SamplePriceTag /> : null}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <TextField
          label={text.amount}
          error={error}
          inputMode="numeric"
          autoComplete="off"
          suffix={t.common.som}
          value={typed ?? formatNumber(entry.amount)}
          onChange={(event) => setAmount(event.target.value)}
          onBlur={() => {
            if (typed !== undefined) setAmount(tidy(typed));
            onLeave();
          }}
        />
        <TextField
          label={text.supplier}
          placeholder={text.supplierPlaceholder}
          autoComplete="off"
          maxLength={80}
          value={draft.suppliers[path] ?? entry.supplier}
          onChange={(event) => onEdit({ suppliers: { ...draft.suppliers, [path]: event.target.value } })}
          onBlur={onLeave}
        />
      </div>
      <div className="mt-1 flex min-h-11 flex-wrap items-center gap-x-4">
        <span className={cx("text-sm", stale ? "font-medium text-danger" : "text-graphite-soft")}>
          {dateText(entry.updatedAt, stale, today)}
        </span>
        {(stale || neverChecked) && !checked ? (
          <Button tone="quiet" className="-ml-5 text-sm" onClick={() => {
              onEdit({ checked: [...draft.checked, path] });
              onSave();
            }}>
            {text.unchanged}
          </Button>
        ) : null}
      </div>
    </li>
  );
}

function dateText(updatedAt: string | null, stale: number | null, today: string): string {
  if (!updatedAt) return text.never;
  if (updatedAt === today) return text.today;
  return stale ? text.stale(formatDate(updatedAt), stale) : text.checked(formatDate(updatedAt));
}

function ConfirmSwitch({ confirmed, disabled, onChange }: { confirmed: boolean; disabled: boolean; onChange: (on: boolean) => void }) {
  return (
    <div className={cx("rounded-md p-4", confirmed ? "bg-paper-deep" : "bg-oak-pale")}>
      <button
        type="button"
        role="switch"
        aria-checked={confirmed}
        aria-describedby="confirm-hint"
        disabled={disabled}
        onClick={() => onChange(!confirmed)}
        className="flex min-h-11 w-full items-center justify-between gap-4 text-left text-lg font-semibold disabled:cursor-not-allowed"
      >
        {text.confirm}
        <span
          aria-hidden
          className={cx(
            "flex h-8 w-14 shrink-0 items-center rounded-full border-2 border-graphite p-0.5",
            confirmed ? "justify-end bg-graphite" : "bg-white",
          )}
        >
          <span className={cx("size-6 rounded-full", confirmed ? "bg-paper" : "bg-graphite")} />
        </span>
      </button>
      <p id="confirm-hint" className="mt-2">
        {confirmed ? text.confirmOn : text.confirmOff}
      </p>
    </div>
  );
}

function SampleCost({ priceList, queueDays }: { priceList: PriceList; queueDays: number }) {
  return (
    <section aria-labelledby="sample-cost">
      <h2 id="sample-cost" className="text-xl">
        {text.sampleTitle}
      </h2>
      <p className="mt-1 text-graphite-soft">{text.sampleAbout(sizeText(SAMPLE), SAMPLE.sections.length)}</p>
      <dl className="mt-3 border-b border-line">
        {TIERS.map((tier) => {
          const selection = { tier, variant: 1 } as const;
          const { total, isSample, leadDays } = quote(sampleBuild, priceList, selection, queueDays);
          return (
            <div key={tier} className="border-t border-line py-3">
              <dt>
                {t.maker.tiers[tier]} <span className="text-graphite-soft">{variantName(selection)}</span>
              </dt>
              <dd>
                <Price amount={total} sample={isSample} className="text-xl font-semibold" />
                <span className="block text-sm text-graphite-soft">{t.maker.order.leadDays(leadDays)}</span>
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}

/** Always in reach on a phone, with the sample cost changing while typing. */
function SaveBar({ total, sample, status, isError }: { total: number; sample: boolean; status: string; isError: boolean }) {
  return (
    <div className="sticky bottom-0 -mx-4 mt-10 border-t border-graphite bg-paper px-4 py-3 sm:-mx-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <div className="min-w-0 lg:invisible">
          <span className="block text-sm text-graphite-soft">{text.sampleTitle}</span>
          <Price amount={total} sample={sample} className="font-semibold" />
        </div>
        <div className="flex grow flex-wrap items-center justify-end gap-x-4 gap-y-2">
          <span role="status" className={cx("text-sm", isError ? "font-medium text-danger" : "text-graphite-soft")}>
            {status}
          </span>
          <Button type="submit">
            {text.save}
          </Button>
        </div>
      </div>
    </div>
  );
}
