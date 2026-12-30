"use client";

import { useId, useState } from "react";
import { inputClass } from "@/components/ui";
import { cx } from "@/lib/cx";
import { formatMm } from "@/lib/format";
import { t } from "@/lib/i18n";
import { sayMeasure, type Reading } from "./logic/measure";

const text = t.configurator.size;

interface MeasureFieldProps {
  label: string;
  /** Full name for screen readers when the visible label is only "Pastda". */
  fullLabel?: string;
  point?: number;
  value: string;
  onChange: (value: string) => void;
  reading: Reading;
  example: number;
  hint?: string;
  attempted: boolean;
  /** Set when this reading is far from the other two and may be a slip. */
  onKeep?: () => void;
  /** Another problem with this size, from the engine. */
  issue?: string;
  onFocusChange?: (focused: boolean) => void;
}

/** One size: millimetres in, the everyday reading next to it, unit slips caught with a one-tap fix. */
export function MeasureField(props: MeasureFieldProps) {
  const { label, fullLabel, point, value, onChange, reading, example, hint, attempted, onKeep, issue, onFocusChange } = props;
  const id = useId();
  const [focused, setFocused] = useState(false);

  const offer =
    reading.state === "unit"
      ? { label: text.useUnit(formatMm(reading.suggestion)), take: () => onChange(String(reading.suggestion)) }
      : reading.state === "ok" && onKeep
        ? { label: text.keep(formatMm(reading.mm)), take: onKeep }
        : null;
  let error: string | null = null;
  // Half-typed numbers look like mistakes, so wait until the field is left.
  if (!focused || attempted) {
    if (reading.state === "unit") error = text.unit(value.trim(), formatMm(reading.suggestion));
    else if (reading.state === "unreadable") error = text.unreadable;
    else if (reading.state === "impossible") error = text.impossible;
    else if (reading.state === "empty" && attempted) error = text.empty;
    else if (reading.state === "ok" && onKeep) error = text.odd(formatMm(reading.mm));
    else if (issue) error = issue;
  }
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;

  return (
    <div className="@container grid gap-1.5">
      {/* Measured in rem of the field's own width, so that large text gets the narrow layout too. */}
      <div className="grid grid-cols-[minmax(0,6.25rem)_minmax(0,1fr)] items-center gap-x-2 @min-[20rem]:grid-cols-[5.5rem_7.5rem_minmax(0,1fr)] @min-[22rem]:grid-cols-[6.25rem_8.5rem_minmax(0,1fr)] @min-[22rem]:gap-x-3">
        <label htmlFor={id} className="flex items-center gap-2 font-medium leading-tight">
          {point === undefined ? null : (
            <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-graphite text-sm font-semibold text-paper">
              {point}
            </span>
          )}
          <span className={fullLabel ? "sr-only" : undefined}>{fullLabel ?? label}</span>
          {fullLabel ? <span aria-hidden>{label}</span> : null}
        </label>
        <div className="relative">
          <input
            id={id}
            type="text"
            inputMode="decimal"
            enterKeyHint="next"
            autoComplete="off"
            maxLength={24}
            placeholder={text.placeholder(String(example))}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onFocus={() => {
              setFocused(true);
              onFocusChange?.(true);
            }}
            onBlur={() => {
              setFocused(false);
              onFocusChange?.(false);
            }}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            className={cx(inputClass, "placeholder:text-sm", value && "pr-9")}
          />
          {value ? (
            <span aria-hidden className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-sm text-graphite-soft">
              {t.common.mm}
            </span>
          ) : null}
        </div>
        <output htmlFor={id} className="col-start-2 text-sm leading-tight tabular-nums text-graphite-soft @min-[20rem]:col-start-auto">
          {reading.state !== "ok" ? "" : reading.rounded ? text.rounded(formatMm(reading.mm)) : sayMeasure(reading.mm)}
        </output>
      </div>
      {hint ? (
        <p id={`${id}-hint`} className="text-sm text-graphite-soft">
          {hint}
        </p>
      ) : null}
      {error ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <p id={`${id}-error`} role="alert" className="text-sm font-medium text-danger">
            {error}
          </p>
          {offer ? (
            <button
              type="button"
              onClick={(e) => {
                offer.take();
                // This button disappears. A keyboard press (detail 0) goes back to the field; a tap must not reopen the phone keyboard.
                if (e.detail === 0) document.getElementById(id)?.focus();
              }}
              className="min-h-11 rounded-md bg-graphite px-4 text-sm font-semibold text-paper"
            >
              {offer.label}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
