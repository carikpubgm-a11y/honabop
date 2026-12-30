"use client";
import type { ReactNode } from "react";
import { cx } from "@/lib/cx";
import { t } from "@/lib/i18n";
import { choices, countWith, type CardFacts, type ColorGroup, type Filter, type FilterKey } from "./filter";

const words = t.katalog.filter;

/** What a colour group looks like on its button. */
const DOTS: Record<ColorGroup, string> = {
  oq: "#F1EFEA",
  yogoch: "linear-gradient(90deg, #C79A63, #A9743F 55%, #C79A63)",
  yashil: "#8E9A8B",
  kulrang: "#3E4A52",
  shisha: "linear-gradient(135deg, #D5DCDD 20%, #ffffff 45%, #9AA3A6 75%)",
};

interface FilterBarProps {
  cards: CardFacts[];
  filter: Filter;
  onChange: (next: Filter) => void;
}

/**
 * On a phone the row is scrolled sideways, so what is chosen comes first there.
 * One row of buttons. Each opens the native list of its choices, a chosen one turns dark and carries its own way out.
 */
export function FilterBar({ cards, filter, onChange }: FilterBarProps) {
  const offered = choices(cards);
  const pick = <K extends "width" | "budget" | "style">(key: K, name: string, options: readonly NonNullable<Filter[K]>[], label: (value: NonNullable<Filter[K]>) => string) => {
    const value = filter[key] as NonNullable<Filter[K]> | null;
    return options.length > 1 || value !== null ? (
      <Pick
        name={name}
        shown={value === null ? null : label(value)}
        value={value === null ? "" : String(value)}
        any={words.option(words.any, countWith(cards, filter, key, null))}
        options={options.map((option) => ({ value: String(option), label: words.option(label(option), countWith(cards, filter, key, option as Filter[K])) }))}
        onChange={(next) => onChange({ ...filter, [key]: options.find((option) => String(option) === next) ?? null })}
        onClear={() => onChange({ ...filter, [key]: null })}
      />
    ) : null;
  };
  const drop = (key: FilterKey) => () => onChange({ ...filter, [key]: null });
  return (
    <div role="group" aria-label={words.label} className="flex w-max items-center gap-2 md:w-auto md:flex-wrap">
      {filter.kind ? <Chosen name={words.kind} shown={t.katalog.kinds[filter.kind].short} onClear={drop("kind")} /> : null}
      {pick("width", words.width, offered.width, words.widths)}
      {pick("budget", words.budget, offered.budget, words.budgets)}
      {offered.color.length > 1 ? (
        <div role="group" aria-label={words.color} className="flex items-center md:mx-3">
          <span aria-hidden className="pl-1 pr-1 font-medium">
            {words.color}
          </span>
          {offered.color.map((color) => {
            const on = filter.color === color;
            return (
              <button
                key={color}
                type="button"
                aria-pressed={on}
                aria-label={words.option(words.colors[color], countWith(cards, filter, "color", color))}
                title={words.colors[color]}
                onClick={() => onChange({ ...filter, color: on ? null : color })}
                className="group flex size-11 items-center justify-center"
              >
                <span className={cx("size-7 rounded-full border border-graphite/25 outline-2 outline-offset-2", on ? "outline-graphite" : "outline-transparent group-hover:outline-line")} style={{ background: DOTS[color] }} />
              </button>
            );
          })}
        </div>
      ) : null}
      {filter.color ? <Chosen name={words.color} shown={words.colors[filter.color]} onClear={drop("color")} /> : null}
      {pick("style", words.style, offered.style, (style) => words.styles[style])}
    </div>
  );
}

const Cross = ({ name, onClear }: { name: string; onClear: () => void }) => (
  <button type="button" aria-label={name} onClick={onClear} className="flex size-11 items-center justify-center rounded-r-md hover:bg-graphite-deep">
    <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="m1 1 10 10M11 1 1 11" />
    </svg>
  </button>
);

const Chosen = ({ name, shown, onClear }: { name: string; shown: string; onClear: () => void }) => (
  <span className="flex min-h-11 items-center whitespace-nowrap rounded-md bg-graphite pl-4 font-medium text-paper max-md:-order-1">
    {first(shown)}
    <Cross name={words.remove(name, shown)} onClear={onClear} />
  </span>
);

const first = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

interface PickProps {
  name: string;
  /** null: nothing chosen yet. */
  shown: string | null;
  value: string;
  any: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  onClear: () => void;
}

/** A native select under a button, so keys, screen readers and phones know it. */
function Pick({ name, shown, value, any, options, onChange, onClear }: PickProps): ReactNode {
  return (
    <span className={cx("flex min-h-11 items-stretch rounded-md whitespace-nowrap", shown ? "bg-graphite text-paper max-md:-order-1" : "bg-paper-deep hover:bg-line")}>
      <span className="relative flex items-center rounded-md px-4 font-medium has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-measure">
        <span aria-hidden className="flex items-center gap-2">
          {shown ? first(shown) : name}
          {shown ? null : (
            <svg viewBox="0 0 12 8" className="w-3" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="m1 1 5 5 5-5" />
            </svg>
          )}
        </span>
        <select aria-label={name} value={value} onChange={(event) => onChange(event.target.value)} className="absolute inset-0 h-full w-full cursor-pointer appearance-none bg-paper text-graphite opacity-0">
          <option value="">{any}</option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </span>
      {shown ? <span className="-ml-3 flex"><Cross name={words.remove(name, shown)} onClear={onClear} /></span> : null}
    </span>
  );
}
