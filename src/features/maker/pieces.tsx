import type { ReactNode } from "react";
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

export function PageHeading({ title, intro }: { title: string; intro: string }) {
  return (
    <>
      <h1 className="text-3xl sm:text-4xl">{title}</h1>
      <p className="mt-3 text-lg">{intro}</p>
    </>
  );
}

export function Section({ title, aside, children, className }: { title: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx("border-t border-line pt-6 print:border-0 print:pt-0", className)}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 className="text-2xl">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}
