import type { ReactNode } from "react";
import { cx } from "@/lib/cx";
import { t } from "@/lib/i18n";

/** Must stay next to every price until the maker confirms the price list. */
export function SamplePriceTag({ className }: { className?: string }) {
  return (
    <span
      data-testid="sample-price"
      className={cx("inline-block whitespace-nowrap rounded-sm bg-oak-pale px-1.5 py-0.5 text-sm font-medium text-graphite", className)}
    >
      {t.common.samplePrice}
    </span>
  );
}

/** Must be visible on every configurator and maker page in demo mode. */
export function DemoBanner() {
  return (
    <aside aria-label={t.common.demoLabel} data-testid="demo-banner" className="bg-graphite px-4 py-2 text-center text-sm text-paper print:hidden">
      {t.common.demoMode}
    </aside>
  );
}

export function Message({ tone, children, className }: { tone: "error" | "warning" | "info"; children: ReactNode; className?: string }) {
  const tones = {
    error: "border-danger bg-white",
    warning: "border-oak bg-oak-pale",
    info: "border-graphite-soft bg-paper-deep",
  };
  return (
    <div role={tone === "error" ? "alert" : undefined} className={cx("rounded-md border-l-4 px-4 py-3", tones[tone], className)}>
      {children}
    </div>
  );
}
