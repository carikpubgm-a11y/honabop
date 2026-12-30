import { t } from "@/lib/i18n";
import { cx } from "@/lib/cx";

const text = t.pages.legal;
const [year, month, day] = [2026, "dekabr", 30] as const;

/** Stays on both legal pages until a lawyer has read them. */
export function LawyerMark({ className }: { className?: string }) {
  return (
    <aside className={cx("max-w-md border-l-4 border-danger pl-5", className)}>
      <p className="text-xl font-semibold text-danger">{text.lawyer}</p>
      <p className="mt-1.5">{text.lawyerText}</p>
      <p className="mt-1.5 text-graphite-soft">{text.updated(`${year}-yil ${day}-${month}`)}</p>
    </aside>
  );
}
