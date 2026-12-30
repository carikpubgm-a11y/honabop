"use client";
import type { CSSProperties } from "react";
import { cx } from "@/lib/cx";
import "./slider.css";

interface SliderProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** Words at the two ends, e.g. "Yigʻilgan" and "Ajratilgan". */
  from?: string;
  to?: string;
  /** What a screen reader says for the value. */
  valueText?: string;
  tone?: "paper" | "ember";
  className?: string;
}

/** A native range input, so keys, touch and screen readers just work. */
export function Slider({ label, value, onChange, min = 0, max = 100, step = 1, from, to, valueText, tone = "paper", className }: SliderProps) {
  const share = ((value - min) / Math.max(1e-6, max - min)) * 100;
  return (
    <div className={cx("flex items-center gap-4", tone === "ember" && "text-paper", className)}>
      {from ? <span aria-hidden>{from}</span> : null}
      <input
        type="range"
        aria-label={label}
        aria-valuetext={valueText}
        className={cx("slider min-w-0 grow", tone === "ember" && "slider-ember")}
        style={{ "--share": `${share}%` } as CSSProperties}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      {to ? <span aria-hidden>{to}</span> : null}
    </div>
  );
}
