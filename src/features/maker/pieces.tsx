import { useId, type ReactNode } from "react";
import { SamplePriceTag } from "@/components/ui";
import { MATERIALS, type MaterialId } from "@/lib/contracts";
import { formatSom } from "@/lib/format";
import { cx } from "@/lib/cx";
import { t } from "@/lib/i18n";

/* Small pieces shared by the cabinet pages. */

export function Price({ amount, sample, className }: { amount: number; sample: boolean; className?: string }) {
  return (
    <span className={cx("inline-flex flex-wrap items-center gap-x-2 gap-y-1 tabular-nums", className)}>
      <span className="whitespace-nowrap">{formatSom(amount)}</span>
      {sample ? <SamplePriceTag /> : null}
    </span>
  );
}

export function MaterialName({ material }: { material: MaterialId | null }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span
        aria-hidden
        className="h-3 w-7 shrink-0 border border-graphite-soft print:hidden"
        style={{ backgroundColor: material === null ? "#8f9396" : MATERIALS[material].color }}
      />
      {material === null ? t.engine.metal : t.engine.materials[material]}
    </span>
  );
}

/** The space around everything that does not run to the edges of the screen. */
export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("px-4 pb-10 pt-6 sm:px-8 lg:px-10 lg:pb-16 lg:pt-10 print:p-0", className)}>{children}</div>;
}

export function PageHeading({ title, intro, aside }: { title: string; intro?: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 print:hidden">
      <div className="min-w-0">
        <h1 className="break-words text-[clamp(2.25rem,11.5vw,3.25rem)] lg:text-poster">{title}</h1>
        {intro ? <p className="mt-3 max-w-2xl text-graphite-soft lg:mt-4 lg:text-lg">{intro}</p> : null}
      </div>
      {aside}
    </div>
  );
}

/** "Moved. Undo": stays until the next thing happens or ten seconds pass. */
export interface Undoable {
  text: string;
  undo?: () => void;
}

export function UndoNote({ note, className }: { note: Undoable | null; className?: string }) {
  return (
    <div role="status" className={cx("print:hidden", className)}>
      {note ? (
        <p className="flex min-h-13 items-center justify-between gap-5 rounded-md bg-graphite px-5 text-paper shadow-[0_10px_30px_rgb(23_25_28/0.3)]">
          <span>{note.text}</span>
          {note.undo ? (
            <button type="button" onClick={note.undo} className="min-h-11 shrink-0 font-semibold underline underline-offset-4 focus-visible:outline-paper">
              {t.maker.undo}
            </button>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}
/** Where the note stands when nothing else is said: over the phone menu, in the corner of a wide screen. */
export const NOTE_PLACE = "fixed inset-x-4 bottom-20 z-20 lg:inset-x-auto lg:bottom-8 lg:right-10";

/** "I confirm": until then the lists and prices carry their label. */
export function ConfirmSwitch({ label, hint, confirmed, disabled, onChange }: { label: string; hint: string; confirmed: boolean; disabled?: boolean; onChange: (on: boolean) => void }) {
  const id = useId();
  return (
    <div className={cx("rounded-md p-4", confirmed ? "bg-paper-deep" : "bg-oak-pale")}>
      <button
        type="button"
        role="switch"
        aria-checked={confirmed}
        aria-describedby={id}
        disabled={disabled}
        onClick={() => onChange(!confirmed)}
        className="flex min-h-11 w-full items-center justify-between gap-4 text-left text-lg font-semibold disabled:cursor-not-allowed"
      >
        {label}
        <span aria-hidden className={cx("flex h-8 w-14 shrink-0 items-center rounded-full border-2 border-graphite p-0.5", confirmed ? "justify-end bg-graphite" : "bg-white")}>
          <span className={cx("size-6 rounded-full", confirmed ? "bg-paper" : "bg-graphite")} />
        </span>
      </button>
      <p id={id} className="mt-2">
        {hint}
      </p>
    </div>
  );
}

export function Section({ title, aside, children, className }: { title: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx("min-w-0 print:pt-0", className)}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 className="text-head print:text-[14pt]">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}
