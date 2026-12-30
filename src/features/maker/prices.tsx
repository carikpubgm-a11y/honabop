"use client";

import { useMemo, type FormEvent } from "react";
import { Button, Message, SamplePriceTag, TextField } from "@/components/ui";
import { MATERIALS, TIERS, type MaterialId, type PriceList } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { buildWardrobe, quote } from "@/lib/engine";
import { formatDate, formatNumber, todayIso } from "@/lib/format";
import { t } from "@/lib/i18n";
import { sizeText, variantName } from "./describe";
import { ConfirmSwitch, Page, PageHeading, Price, Section } from "./pieces";
import {
  applyDraft,
  confirmPrices,
  getEntry,
  isEmptyDraft,
  parseWhole,
  PRICE_GROUPS,
  PRICE_PATHS,
  SAMPLE_SPEC,
  staleDays,
  type PriceDraft,
  type PriceField,
} from "./price-fields";
import { useCabinet } from "./shell";

const text = t.maker.prices;

const sampleBuild = buildWardrobe(SAMPLE_SPEC);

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
    <Page className="pb-0 lg:pb-0">
    <form onSubmit={submit}>
      <PageHeading title={text.title} intro={text.intro} />

      <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-10 lg:mt-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:grid-rows-[auto_1fr] lg:items-start lg:gap-x-14">
        <div className="lg:col-start-2 lg:row-start-1">
          <ConfirmSwitch
            label={text.confirm}
            hint={list.confirmed ? text.confirmOn : `${text.confirmOff} ${text.checkedCount(PRICE_PATHS.filter((path) => getEntry(list, path).updatedAt).length, PRICE_PATHS.length)}`}
            confirmed={list.confirmed}
            disabled={invalid}
            onChange={(on) => save((saved) => (on ? confirmPrices(saved, today) : { ...saved, confirmed: false }))}
          />
        </div>
        <aside className="order-last lg:sticky lg:top-6 lg:order-none lg:col-start-2 lg:row-start-2">
          <SampleCost priceList={list} queueDays={queueDays} />
        </aside>

        <div className="grid min-w-0 gap-10 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          {staleCount ? <Message tone="warning">{text.staleSummary(staleCount)}</Message> : null}
          {PRICE_GROUPS.map((group) => (
            <Section key={group.title} title={group.title} aside={group.note ? <span className="text-graphite-soft">{group.note}</span> : null}>
              <div aria-hidden className="hidden grid-cols-[minmax(0,1fr)_10rem_10rem_7.5rem] gap-x-4 pb-1.5 text-[15px] text-graphite-soft xl:grid">
                <span />
                <span>{text.amount}</span>
                <span>{text.supplier}</span>
              </div>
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
        open={!isEmptyDraft(draft) || Boolean(error)}
        total={quote(sampleBuild, list, { tier: "medium", variant: 1 }).total}
        sample={!list.confirmed}
        status={status}
        isError={Boolean(error) || invalid}
      />
    </form>
    </Page>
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
    <li className="grid grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2.5 border-t border-line py-3 xl:grid-cols-[3.25rem_minmax(0,1fr)_10rem_10rem_7.5rem] xl:gap-x-4">
      {material ? <Surface material={material} /> : null}
      <div className={cx("min-w-0", !material && "col-span-2")}>
        <h3 className="text-lg leading-tight">{label}</h3>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] leading-tight text-graphite-soft">
          {per} {!list.confirmed && neverChecked ? <SamplePriceTag /> : null}
        </p>
      </div>
      <div className="text-right text-sm leading-tight xl:order-last xl:text-left">
        {(stale || neverChecked) && !checked ? (
          <Button
            tone="secondary"
            className="px-3 text-[15px]"
            aria-label={text.checkLabel(label)}
            onClick={() => {
              onEdit({ checked: [...draft.checked, path] });
              onSave();
            }}
          >
            {text.check}
          </Button>
        ) : null}
        {entry.updatedAt ? <span className={cx("block max-w-32 xl:max-w-none", stale ? "mt-1 font-medium text-danger" : "text-graphite-soft")}>{dateText(entry.updatedAt, stale, today)}</span> : null}
      </div>
      <div className="col-span-3 grid grid-cols-2 gap-3 xl:col-span-2 xl:gap-4 [&_label]:sr-only">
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
    </li>
  );
}

const PICTURED: MaterialId[] = ["ldsp-oak", "mdf-film-oak", "veneer-oak", "worktop-oak", "worktop-stone"];

/** A piece of the real surface: the same picture the furniture is drawn with, or its plain colour. */
function Surface({ material }: { material: MaterialId }) {
  const { color, accent, look } = MATERIALS[material];
  const shine = look === "mirror" || look === "glass" ? `linear-gradient(125deg, ${color} 35%, #fff 36%, #fff 44%, ${color} 45%, ${accent})` : undefined;
  return (
    <span
      aria-hidden
      className="block aspect-square w-full rounded-sm border border-graphite/25 bg-cover"
      style={{ backgroundColor: color, backgroundImage: PICTURED.includes(material) ? `url(/textures/${material}.webp)` : shine }}
    />
  );
}

function dateText(updatedAt: string, stale: number | null, today: string): string {
  if (updatedAt === today) return text.today;
  return stale ? text.stale(formatDate(updatedAt), stale) : text.checked(formatDate(updatedAt));
}

function SampleCost({ priceList, queueDays }: { priceList: PriceList; queueDays: number }) {
  return (
    <section aria-labelledby="sample-cost">
      <h2 id="sample-cost" className="text-head">
        {text.sampleTitle}
      </h2>
      <p className="mt-1 text-graphite-soft">{text.sampleAbout(sizeText(SAMPLE_SPEC), SAMPLE_SPEC.sections.length)}</p>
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

/** On a phone the sample cost changes in sight while typing. On a wide screen the bar comes only when there is something to say. */
function SaveBar({ open, total, sample, status, isError }: { open: boolean; total: number; sample: boolean; status: string; isError: boolean }) {
  return (
    <div className={cx("sticky bottom-16 z-10 -mx-4 mt-10 border-t border-graphite bg-paper px-4 py-3 sm:-mx-8 sm:px-8 lg:bottom-0 lg:-mx-10 lg:px-10", !open && !status && "lg:hidden")}>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <div className="min-w-0 lg:invisible">
          <span className="block text-sm text-graphite-soft">{text.sampleTitle}, {t.maker.tiers.medium.toLowerCase()}</span>
          <Price amount={total} sample={sample} className="font-semibold" />
        </div>
        <div className="flex grow flex-wrap items-center justify-end gap-x-4 gap-y-2">
          <span role="status" className={cx("text-sm", isError ? "font-medium text-danger" : "text-graphite-soft")}>
            {status}
          </span>
          {/* Leaving a field saves by itself. The button is there while something typed is still waiting. */}
          {open ? <Button type="submit">{text.save}</Button> : null}
        </div>
      </div>
    </div>
  );
}
