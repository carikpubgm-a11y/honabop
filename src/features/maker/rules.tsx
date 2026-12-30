"use client";

import { useMemo, useState } from "react";
import { Button, Message, Segmented } from "@/components/ui";
import { DataError, type HardwareRules } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { buildFurniture } from "@/lib/engine";
import { formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";
import { ConfirmSwitch, Page, PageHeading, Section } from "./pieces";
import { Furniture } from "./picture";
import { SAMPLE_SPEC } from "./price-fields";
import { hingeFields, readRule, RULE_GROUPS, ruleError, rulesError, startRules, writeRule, type RuleField } from "./rules-fields";
import { useCabinet } from "./shell";
import { useAction } from "./use-data";

const text = t.maker.rules;

/** Counts and spacing of fasteners, in the maker's hands. Every change is saved and shown on a real wardrobe at once. */
export function MakerRules() {
  const { repo, maker, setMaker } = useCabinet();
  const stored = maker.hardwareRules ?? startRules();
  /** Typed but not acceptable yet, by path. */
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [pending, setPending] = useState<HardwareRules | null>(null);
  const [saved, setSaved] = useState(false);
  const { busy, error, run } = useAction();
  const rules = pending ?? stored;
  const problem = rulesError(rules);

  /** On top of what is stored now: another window may have changed another rule. */
  const save = (change: (rules: HardwareRules) => HardwareRules) => {
    const next = change(rules);
    setPending(next);
    setSaved(false);
    if (rulesError(next)) return;
    void run(async () => {
      const now = await repo.getCurrentMaker();
      if (!now) throw new DataError("unauthorized", t.maker.data.signInAgain);
      const base = pending && rulesError(pending) ? next : change(now.hardwareRules ?? startRules());
      setMaker(await repo.saveMaker({ hardwareRules: rulesError(base) ? next : base }));
      setPending(null);
      setSaved(true);
    });
  };
  const change = (field: RuleField, value: string) => {
    const bad = ruleError(field, value);
    const { [field.path]: _old, ...rest } = typed;
    setTyped(bad ? { ...rest, [field.path]: value } : rest);
    if (!bad && Number(value) !== readRule(rules, field.path)) save((now) => writeRule(now, field.path, Number(value)));
  };
  const invalid = Object.keys(typed).length > 0 || problem !== null;
  const control = (field: RuleField, hideLabel = false) => (
    <NumberControl key={field.path} field={field} hideLabel={hideLabel} value={typed[field.path] ?? String(readRule(rules, field.path))} onChange={(value) => change(field, value)} />
  );
  const tops = rules.hinges.byHeight.map(({ upToMm }) => upToMm);

  return (
    <Page>
      <PageHeading title={text.title} intro={text.intro} />
      <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-10 lg:mt-10 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start lg:gap-14">
        <aside className="lg:sticky lg:top-6 lg:order-last">
          <ConfirmSwitch
            label={text.confirm}
            hint={rules.confirmed ? text.confirmOn : text.confirmOff}
            confirmed={rules.confirmed}
            disabled={busy || invalid}
            onChange={(confirmed) => save((now) => ({ ...now, confirmed }))}
          />
          <p role="status" className={cx("mt-3 text-sm empty:mt-0", invalid ? "font-medium text-danger" : "text-graphite-soft")}>
            {problem ?? (invalid ? text.unsaved : busy ? text.saving : saved ? text.saved : null)}
          </p>
          {error ? <Message tone="error" className="mt-3">{error}</Message> : null}
          <Preview rules={problem ? stored : rules} />
        </aside>
        <div className="grid min-w-0 gap-12">
          {RULE_GROUPS.map(({ key, fields }) => (
            <Section key={key} title={text.groups[key]}>
              {key === "carcass" ? (
                <Segmented
                  label={text.outerSides}
                  className="mb-5"
                  options={(["confirmat", "cam"] as const).map((value) => ({ value, label: text.outerSidesOptions[value] }))}
                  value={rules.carcassJoint.outerSides}
                  onChange={(outerSides) => save((now) => ({ ...now, carcassJoint: { ...now.carcassJoint, outerSides } }))}
                />
              ) : null}
              {key === "doors" ? (
                <div className="border-b border-line">
                  {hingeFields(rules).map(({ top, count }, i) => (
                    <div key={i} className="grid items-center gap-x-5 gap-y-2 border-t border-line py-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
                      <p className="tabular-nums">{text.hingeRow(formatNumber(i ? tops[i - 1]! + 1 : 0), formatNumber(tops[i]!))}</p>
                      <div className="flex flex-wrap gap-x-5 gap-y-2 sm:contents">
                        {control(top, true)}
                        {control(count, true)}
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
              <div className={cx("border-b border-line", key === "doors" && "[&>*:first-child]:border-t-0")}>{fields.map((field) => control(field))}</div>
            </Section>
          ))}
          <div>
            <Button tone="quiet" className="-ml-5" disabled={busy} onClick={() => (setTyped({}), save(startRules))}>
              {text.reset}
            </Button>
          </div>
        </div>
      </div>
      <TotalBar rules={problem ? stored : rules} />
    </Page>
  );
}

interface NumberControlProps {
  field: RuleField;
  value: string;
  hideLabel: boolean;
  onChange: (value: string) => void;
}

/** Big buttons for a thumb, a field for a keyboard. */
function NumberControl({ field, value, hideLabel, onChange }: NumberControlProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? value;
  const error = ruleError(field, shown);
  const id = `rule-${field.path}`;
  const step = (by: number) => {
    const now = Number(shown) || 0;
    setDraft(null);
    onChange(String(Math.min(field.max, Math.max(field.min, now + by))));
  };
  const button = (by: number, sign: string, label: string, disabled: boolean) => (
    <button type="button" aria-label={label} disabled={disabled} onClick={() => step(by)} className="grid size-12 shrink-0 place-items-center bg-paper-deep text-2xl leading-none hover:bg-line disabled:text-line">
      <span aria-hidden>{sign}</span>
    </button>
  );
  const input = (
    <div className={cx("flex items-stretch overflow-hidden rounded-md border focus-within:outline-3 focus-within:outline-measure", error ? "border-danger" : "border-line")}>
      {button(-field.step, "−", text.less(field.label), Number(shown) <= field.min)}
      <span className="relative">
        <input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          aria-label={hideLabel ? field.label : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          value={shown}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={() => (onChange(shown), setDraft(null))}
          onKeyDown={(event) => event.key === "Enter" && (onChange(shown), setDraft(null))}
          className="h-12 w-26 bg-white pl-3 pr-10 text-lg font-semibold tabular-nums outline-none"
        />
        <span aria-hidden className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-graphite-soft">
          {field.unit}
        </span>
      </span>
      {button(field.step, "+", text.more(field.label), Number(shown) >= field.max)}
    </div>
  );
  const problem = error ? (
    <p id={`${id}-error`} role="alert" className="text-sm font-medium text-danger">
      {error}
    </p>
  ) : null;
  if (hideLabel)
    return (
      <div className="grid gap-1">
        {input}
        {problem}
      </div>
    );
  return (
    <div className="grid items-center gap-x-6 gap-y-2 border-t border-line py-3 sm:grid-cols-[minmax(0,1fr)_auto]">
      <label htmlFor={id}>{field.label}</label>
      <div className="grid justify-items-start gap-1">
        {input}
        {problem}
      </div>
    </div>
  );
}

const total = (rules: HardwareRules) => buildFurniture(SAMPLE_SPEC, rules).hardwareItems;

/** On a phone the wardrobe is far above: one line says what the last press changed. */
function TotalBar({ rules }: { rules: HardwareRules }) {
  const [sum, before] = useMemo(() => [rules, startRules()].map((from) => total(from).reduce((all, { qty }) => all + qty, 0)) as [number, number], [rules]);
  return (
    <p role="status" className="sticky bottom-16 z-10 -mx-4 mt-8 flex min-h-12 items-center justify-between gap-3 border-t border-graphite bg-paper px-4 text-[15px] sm:-mx-8 sm:px-8 lg:hidden">
      <span>{text.totalLine(formatNumber(sum))}</span>
      {sum === before ? null : <span className="whitespace-nowrap text-graphite-soft">{text.changed(formatNumber(before))}</span>}
    </p>
  );
}

/** The same wardrobe as on the price page, with the fasteners these rules give it. */
function Preview({ rules }: { rules: HardwareRules }) {
  const { items, before } = useMemo(() => ({ items: total(rules), before: new Map(total(startRules()).map(({ key, qty }) => [key, qty])) }), [rules]);
  const sum = items.reduce((all, { qty }) => all + qty, 0);
  return (
    <section aria-label={text.preview} className="mt-6 hidden lg:block">
      <div className="flex items-end justify-between gap-4 border-b-3 border-graphite pb-3">
        <div>
          <h2 className="text-[1.6rem]">{text.preview}</h2>
          <p className="mt-1 text-[15px] text-graphite-soft">{text.previewText}</p>
        </div>
        <Furniture small spec={SAMPLE_SPEC} selection={{ tier: "economy", variant: 2 }} scale={0.034} />
      </div>
      <ul className="tabular-nums">
        {items.map(({ key, type, size, qty }) => (
          <li key={key} className="grid grid-cols-[3.25rem_minmax(0,1fr)_auto] items-baseline border-b border-line py-1.5 text-[15px]">
            <b className="display text-[1.35rem]">{formatNumber(qty)}</b>
            <span>
              {t.engine.hardware[type]} <span className="text-graphite-soft">{size.replace(".", ",")}</span>
            </span>
            {before.get(key) !== qty ? <span className="text-sm text-graphite-soft">{text.changed(formatNumber(before.get(key) ?? 0))}</span> : null}
          </li>
        ))}
      </ul>
      <p className="flex items-baseline justify-between pt-3">
        <span className="font-semibold">{text.total}</span>
        <b className="display text-[1.9rem]">{formatNumber(sum)}</b>
      </p>
    </section>
  );
}
