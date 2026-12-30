import type { ComponentProps } from "react";
import { Field } from "@/components/ui";
import { inputClass } from "@/components/ui/Field";

/* The native select and the longer text of the cabinet forms, next to TextField of the design system. */

type Shared = { label: string; hint?: string; error?: string };

export function SelectField({ label, hint, error, className, children, ...props }: Shared & ComponentProps<"select">) {
  return (
    <Field label={label} hint={hint} error={error} className={className}>
      {(control) => (
        <select {...control} {...props} className={inputClass}>
          {children}
        </select>
      )}
    </Field>
  );
}

export function TextArea({ label, hint, error, className, ...props }: Shared & ComponentProps<"textarea">) {
  return (
    <Field label={label} hint={hint} error={error} className={className}>
      {(control) => <textarea rows={3} {...control} {...props} className={inputClass} />}
    </Field>
  );
}
