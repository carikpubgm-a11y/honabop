import { useId, type ComponentProps, type ReactNode } from "react";
import { cx } from "@/lib/cx";

export const inputClass =
  "min-h-11 w-full rounded-md border border-graphite-soft bg-white px-3 py-2 text-graphite tabular-nums placeholder:text-graphite-soft aria-invalid:border-danger aria-invalid:outline-danger";

interface FieldProps {
  label: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  className?: string;
  children: (props: { id: string; "aria-describedby"?: string; "aria-invalid"?: true }) => ReactNode;
}

/** Label, hint and error wired to one control. */
export function Field({ label, hint, error, className, children }: FieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cx("grid content-start gap-1.5", className)}>
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      {children({ id, "aria-describedby": describedBy, "aria-invalid": error ? true : undefined })}
      {hint ? (
        <p id={hintId} className="text-sm text-graphite-soft">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

interface TextFieldProps extends Omit<ComponentProps<"input">, "id" | "children"> {
  label: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  /** Shown inside the field on the right, e.g. "mm". */
  suffix?: string;
}

export function TextField({ label, hint, error, suffix, className, ...props }: TextFieldProps) {
  return (
    <Field label={label} hint={hint} error={error} className={className}>
      {(control) => (
        <div className="relative">
          <input {...control} {...props} className={cx(inputClass, suffix && "pr-12")} />
          {suffix ? (
            <span aria-hidden className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-graphite-soft">
              {suffix}
            </span>
          ) : null}
        </div>
      )}
    </Field>
  );
}
