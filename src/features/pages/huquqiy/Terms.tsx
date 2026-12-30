import Link from "next/link";
import type { ReactNode } from "react";
import { SiteFooter, SiteHeader } from "@/components/site";
import { SamplePriceTag } from "@/components/ui";
import { LEAD_DAYS, WALL_FIT_GAP_MM } from "@/lib/contracts";
import { formatMm } from "@/lib/format";
import { t } from "@/lib/i18n";
import { PAGES } from "@/lib/site-map";
import { Dim } from "../olchash/Dim";
import { LawyerMark } from "./Lawyer";

const text = t.pages.shartlar;
const NICHE_MM = 1800;
const days = Object.values(LEAD_DAYS);
/** What the two sentences with numbers are given. */
const given = { gap: formatMm(WALL_FIT_GAP_MM), days: `${Math.min(...days)}–${Math.max(...days)}` };

/** The marks people meet on the site, shown next to the clause that explains them. */
const MARKS: Record<number, ReactNode> = {
  1: <span className="inline-block rounded-sm bg-graphite px-3 py-1.5 text-paper">{t.common.demoLabel}</span>,
  2: <SamplePriceTag className="!px-3 !py-1.5 !text-base" />,
  3: <Gap />,
  8: PAGES.privacy.ready ? (
    <Link href={PAGES.privacy.href} className="inline-flex min-h-11 items-center font-semibold underline decoration-2 underline-offset-4">
      {text.privacy}
    </Link>
  ) : null,
  6: <span className="inline-block rounded-sm bg-graphite-deep/70 px-3 py-1.5 text-paper">{t.common.render}</span>,
};

/** The niche and the cabinet that goes into it, from above, to scale. */
function Gap() {
  const [niche, cabinet] = [NICHE_MM, NICHE_MM - WALL_FIT_GAP_MM];
  const side = WALL_FIT_GAP_MM / 2;
  return (
    <svg viewBox={`-140 -250 ${niche + 280} 900`} role="img" aria-label={text.gap(formatMm(niche), formatMm(cabinet))} className="block w-full max-w-md">
      <path d={`M-120 420V-40H${niche + 120}V420H${niche}V0H0V420Z`} fill="var(--color-graphite)" />
      <rect x={side} y={6} width={cabinet} height={414} fill="var(--color-oak-pale)" stroke="var(--color-graphite)" strokeWidth="5" />
      <Dim unit={4.4} strong={false} paper="#f6f6f3" from={{ x: 0, y: -150 }} to={{ x: niche, y: -150 }} label={formatMm(niche)} />
      <Dim unit={4.4} from={{ x: side, y: 540 }} to={{ x: side + cabinet, y: 540 }} label={formatMm(cabinet)} />
    </svg>
  );
}

export function TermsPage() {
  return (
    <>
      <SiteHeader />
      <main id="main">
        <div className="page-x grid items-end gap-x-16 gap-y-10 pb-14 pt-12 md:grid-cols-[1.5fr_1fr] md:pb-20 md:pt-20">
          <div>
            <h1 className="text-mega">{text.title}</h1>
            <p className="mt-8 max-w-[44ch] text-xl">{text.lead}</p>
          </div>
          <LawyerMark />
        </div>
        <ol className="page-x pb-24 md:pb-36">
          {text.clauses.map(({ short, full }, i) => (
            <li key={short} className="grid gap-x-10 gap-y-4 border-t-2 border-graphite py-9 md:grid-cols-[1.5fr_1fr] md:gap-x-16 md:py-12">
              <h2 className="flex text-title">
                <span className="w-16 shrink-0 md:w-[1.6em] text-graphite/35">{i + 1}</span>
                <span>{short}</span>
              </h2>
              <div className="text-lg max-md:pl-16">
                <p className="max-w-[52ch]">{typeof full === "string" ? full : full(i === 3 ? given.gap : given.days)}</p>
                {MARKS[i] ? <div className="mt-5">{MARKS[i]}</div> : null}
              </div>
            </li>
          ))}
        </ol>
      </main>
      <SiteFooter />
    </>
  );
}
