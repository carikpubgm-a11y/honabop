"use client";
import { useId, type ReactNode } from "react";
import { cx } from "@/lib/cx";

interface SegmentedProps<T extends string | number> {
  label: string;
  /** Keep the label for screen readers only. */
  hideLabel?: boolean;
  options: readonly { value: T; label: ReactNode; disabled?: boolean }[];
  value: T;
  onChange: (value: T) => void;
  /** "ember": lies on the exploded scene. */
  tone?: "paper" | "ember";
  className?: string;
}

/** One choice of a few, all visible. Arrow keys work: it is a radio group. */
export function Segmented<T extends string | number>({ label, hideLabel, options, value, onChange, tone = "paper", className }: SegmentedProps<T>) {
  const name = useId();
  const ember = tone === "ember";
  return (
    <fieldset className={cx("min-w-0", className)}>
      <legend className={hideLabel ? "sr-only" : "mb-2 font-semibold"}>{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => (
          <label
            key={option.value}
            className={cx(
              "relative flex min-h-11 items-center justify-center rounded-md px-4 text-center font-medium tabular-nums transition-colors",
              "has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2",
              ember ? "has-[:focus-visible]:outline-paper" : "has-[:focus-visible]:outline-measure",
              option.disabled ? "cursor-not-allowed opacity-45" : "cursor-pointer",
              option.value === value
                ? ember ? "bg-paper text-graphite" : "bg-graphite text-paper"
                : ember ? "bg-ember-night/45 text-paper hover:bg-ember-night/70" : "bg-paper-deep text-graphite hover:bg-line",
            )}
          >
            <input
              type="radio"
              name={name}
              className="sr-only"
              checked={option.value === value}
              disabled={option.disabled}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
