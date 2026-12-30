"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";
import { keyed, STEP } from "./Overlay";

const text = t.konstruktor;

interface NumberInputProps {
  label: string;
  value: number;
  read: (raw: string) => number | null;
  onChange: (value: number) => void;
  /** Keys come one by one and are undone together. */
  onStep: (value: number) => void;
  onSettle: () => void;
  onFocus?: () => void;
  className?: string;
  /** Counted things go one by one with the arrow keys too. */
  single?: boolean;
}

/** A number that is typed, or moved with the arrow keys. Read as "4 200", edited as "4200". It counts when Enter is pressed or the field is left. */
export function NumberInput({ label, value, read, onChange, onStep, onSettle, onFocus, className, single }: NumberInputProps) {
  const [typed, setTyped] = useState<string | null>(null);
  const [bad, setBad] = useState(false);
  const [editing, setEditing] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  // After the space is gone from the number, or the choice would be lost with it.
  useLayoutEffect(() => {
    if (editing) field.current?.select();
  }, [editing]);
  const take = () => {
    if (typed === null) return;
    const next = read(typed);
    setBad(next === null && typed.trim() !== "");
    setTyped(null);
    if (next !== null) onChange(next);
  };
  return (
    <span className="relative inline-block">
      <input
        ref={field}
        type="text"
        inputMode="decimal"
        enterKeyHint="done"
        autoComplete="off"
        maxLength={16}
        aria-label={label}
        aria-invalid={bad ? true : undefined}
        value={typed ?? (editing ? String(value) : formatNumber(value))}
        onFocus={() => {
          setEditing(true);
          onFocus?.();
        }}
        onClick={() => setEditing(true)}
        onChange={(event) => {
          setBad(false);
          setTyped(event.target.value);
        }}
        onBlur={() => {
          setEditing(false);
          take();
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            setEditing(false);
            return take();
          }
          if (event.key === "Escape") return setTyped(null);
          if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
          event.preventDefault();
          const now = (typed === null ? null : read(typed)) ?? value;
          const next = single ? now + (event.key === "ArrowUp" ? 1 : -1) : keyed(event, now);
          setTyped(null);
          if (next !== null) onStep(next);
        }}
        onKeyUp={(event) => (event.key === "ArrowUp" || event.key === "ArrowDown") && onSettle()}
        className={cx(
          "display min-h-11 rounded-none border-b-2 border-graphite bg-transparent hover:bg-paper-deep focus:bg-white aria-invalid:border-danger",
          className,
        )}
      />
      {bad ? (
        <span role="alert" className="absolute left-0 top-full z-10 mt-1 w-max max-w-56 rounded-sm bg-white px-2 py-1 text-sm font-medium text-danger outline outline-line">
          {text.size.notNumber}
        </span>
      ) : null}
    </span>
  );
}

interface StepperProps extends Omit<NumberInputProps, "className" | "single"> {
  /** Smallest change of the buttons. */
  step?: number;
  size?: "md" | "lg";
}

export function Stepper({ step = STEP, size = "lg", ...input }: StepperProps) {
  const button = (sign: 1 | -1) => (
    <button
      type="button"
      aria-label={(sign > 0 ? text.size.more : text.size.less)(input.label)}
      onClick={() => input.onChange(input.value + sign * step)}
      className="grid size-11 place-items-center rounded-md bg-paper-deep text-xl font-semibold hover:bg-line"
    >
      {sign > 0 ? "+" : "−"}
    </button>
  );
  return (
    <span className="flex items-center gap-1.5">
      {button(-1)}
      <NumberInput {...input} single={step === 1} className={cx("w-24 text-center", size === "lg" ? "text-4xl" : "text-3xl border-transparent")} />
      {button(1)}
    </span>
  );
}

export const SmallButton = ({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: ReactNode }) => (
  <button type="button" onClick={onClick} disabled={disabled} className="min-h-11 rounded-md bg-paper-deep px-3 hover:bg-line disabled:opacity-45">
    {children}
  </button>
);

/** Help on another page. In a window of its own, so that what is being built stays where it is. */
export const HelpLink = ({ href, children, className }: { href: string; children: ReactNode; className?: string }) => (
  <a
    href={href}
    target="_blank"
    rel="noopener"
    className={cx("inline-flex min-h-11 items-center font-semibold underline decoration-line decoration-2 underline-offset-4 hover:decoration-graphite", className)}
  >
    {children}
    <span className="sr-only">, {text.size.newTab}</span>
  </a>
);

/** A plain button that reads as part of the text. */
export function TextButton({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="min-h-11 font-semibold underline decoration-line decoration-2 underline-offset-4 hover:decoration-graphite disabled:opacity-45"
    >
      {children}
    </button>
  );
}

export function ArrowIcon({ flip }: { flip?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cx("size-5", flip && "-scale-x-100")} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 5 4 9l4 4M4 9h10a6 6 0 0 1 0 12h-3" />
    </svg>
  );
}
