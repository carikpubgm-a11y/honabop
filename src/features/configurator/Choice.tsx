import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

interface ChoiceProps {
  name: string;
  checked: boolean;
  onSelect: () => void;
  invalid?: boolean;
  className?: string;
  children: ReactNode;
}

/** A radio button that looks like a large tappable area. */
export function Choice({ name, checked, onSelect, invalid, className, children }: ChoiceProps) {
  return (
    <label
      className={cx(
        "relative flex min-h-13 cursor-pointer items-center gap-3 rounded-md border bg-white px-3 py-2.5 transition-colors",
        "has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-measure",
        checked ? "border-graphite shadow-[inset_0_0_0_1px_var(--color-graphite)]" : invalid ? "border-danger" : "border-line hover:border-graphite-soft",
        className,
      )}
    >
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onSelect}
        data-invalid={invalid ? true : undefined}
        className="pointer-events-none absolute inset-0 opacity-0"
      />
      {children}
    </label>
  );
}
