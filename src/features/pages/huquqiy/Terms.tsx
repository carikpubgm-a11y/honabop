import Link from "next/link";
import type { ReactNode } from "react";
import { SiteFooter, SiteHeader } from "@/components/site";
import { SamplePriceTag } from "@/components/ui";
import { LEAD_DAYS, WALL_FIT_GAP_MM } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { formatMm } from "@/lib/format";
import { t } from "@/lib/i18n";
import { PAGES } from "@/lib/site-map";
import { Dim } from "../olchash/Dim";
import { Fitted } from "../olchash/drawings";
import { LawyerMark } from "./Lawyer";

const text = t.pages.shartlar;
const days = Object.values(LEAD_DAYS);
type ClauseId = keyof typeof text.clauses;
/** Numbers follow the order on the page. */
const ORDER: ClauseId[] = ["who", "measure", "check", "payment", "sample", "days", "demo", "picture", "others", "change"];

const fullText = (id: ClauseId): string => {
  if (id === "measure") return text.clauses.measure.full(formatMm(WALL_FIT_GAP_MM));
  if (id === "days") return text.clauses.days.full(`${Math.min(...days)}–${Math.max(...days)}`);
  return text.clauses[id].full;
};

interface ClauseProps {
  id: ClauseId;
  /** Size of the short line. */
  size?: string;
  className?: string;
  /** The mark people meet on the site, or a picture of the rule. */
  children?: ReactNode;
}

function Clause({ id, size = "text-title", className, children }: ClauseProps) {
  return (
    <li value={ORDER.indexOf(id) + 1} className={cx("grid content-start gap-y-5", className)}>
      <h3 className={cx("display flex", size)}>
        <span className="w-[1.35em] shrink-0 opacity-45">{ORDER.indexOf(id) + 1}</span>
        <span className="text-balance">{text.clauses[id].short}</span>
      </h3>
      <p className="max-w-[56ch] text-lg">{fullText(id)}</p>
      {children ? <div>{children}</div> : null}
    </li>
  );
}

export function TermsPage() {
  return (
    <>
      <SiteHeader />
      <main id="main">
        <div className="page-x pb-16 pt-12 md:pb-24 md:pt-20">
          <h1>
            <span className="block text-title">{text.title}</span>
            {text.big.map((line) => (
              <span key={line} className="block text-[clamp(3.5rem,11.5vw,11rem)] leading-[0.86] first-of-type:mt-0 [&:nth-child(2)]:mt-4">
                {line}
              </span>
            ))}
          </h1>
          <div className="mt-10 grid gap-x-16 gap-y-10 md:mt-14 md:grid-cols-2">
            <p className="max-w-[42ch] text-xl md:text-2xl md:leading-snug">{text.lead}</p>
            <LawyerMark className="md:justify-self-end" />
          </div>
        </div>

        <section className="bg-paper-deep py-16 md:py-24">
          <div className="page-x">
            <h2 className="text-head">{text.groups.answer}</h2>
            <ol className="mt-8 grid gap-x-16 gap-y-14 md:mt-12 md:grid-cols-2">
              <Clause id="who" size="text-poster" className="md:col-span-2 md:grid-cols-[1.7fr_1fr] md:items-end md:gap-x-16" />
              <li value={2} className="overflow-hidden rounded-md bg-white md:col-span-2">
                <div className="mm-paper [--mm:5px] md:[--mm:7px]">
                  <Gap />
                </div>
                <div className="grid gap-x-16 gap-y-4 p-5 md:grid-cols-2 md:p-10">
                  <h3 className="display flex text-title">
                    <span className="w-[1.35em] shrink-0 opacity-45">2</span>
                    <span className="text-balance">{text.clauses.measure.short}</span>
                  </h3>
                  <p className="text-lg">{fullText("measure")}</p>
                </div>
              </li>
              <Clause id="check" className="md:col-span-2 md:grid-cols-2 md:gap-x-16" />
            </ol>
          </div>
        </section>

        <section className="bg-graphite py-16 text-paper md:py-24">
          <div className="page-x">
            <h2 className="text-head">{text.groups.money}</h2>
            <ol className="mt-8 grid gap-x-16 gap-y-14 md:mt-12 md:grid-cols-2">
              <Clause id="payment" size="text-poster" className="md:row-span-2" />
              <Clause id="sample" size="text-head">
                <SamplePriceTag className="!px-3 !py-1.5 !text-base" />
              </Clause>
              <Clause id="days" size="text-head" />
            </ol>
          </div>
        </section>

        <section className="page-x py-16 md:py-24">
          <h2 className="text-head">{text.groups.site}</h2>
          <ol className="mt-8 md:mt-12">
            <Clause id="demo" className="border-t-2 border-graphite py-8 md:grid-cols-[1.4fr_1fr] md:gap-x-16 md:py-10 md:[&>div]:col-start-2">
              <span className="inline-block rounded-sm bg-graphite px-3 py-1.5 text-paper">{t.common.demoLabel}</span>
            </Clause>
            <Clause id="picture" className="border-t-2 border-graphite py-8 md:grid-cols-[1.4fr_1fr] md:gap-x-16 md:py-10 md:[&>div]:col-start-2">
              <span className="inline-block rounded-sm bg-graphite-deep/70 px-3 py-1.5 text-paper">{t.common.render}</span>
            </Clause>
            <Clause id="others" className="border-t-2 border-graphite py-8 md:grid-cols-[1.4fr_1fr] md:gap-x-16 md:py-10 md:[&>div]:col-start-2">
              {PAGES.privacy.ready ? (
                <Link href={PAGES.privacy.href} className="inline-flex min-h-11 items-center font-semibold underline decoration-2 underline-offset-4">
                  {text.privacy}
                </Link>
              ) : null}
            </Clause>
            <Clause id="change" className="border-y-2 border-graphite py-8 md:grid-cols-[1.4fr_1fr] md:gap-x-16 md:py-10" />
          </ol>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

const NICHE_MM = 1800;
const ZOOM = 14;

/** The niche and its cabinet from above, to scale, and the gap between them under a glass: at true size it is a hair. */
function Gap() {
  const cabinet = NICHE_MM - WALL_FIT_GAP_MM;
  const [cx0, cy0, r] = [2290, 230, 330];
  const gap = WALL_FIT_GAP_MM * ZOOM;
  const draw = (unit: number) => (
    <svg viewBox="-150 -290 2830 1000" role="img" aria-label={text.gap(formatMm(NICHE_MM), formatMm(cabinet), formatMm(WALL_FIT_GAP_MM))} className="block w-full">
      <defs>
        <clipPath id={`glass-${unit}`}>
          <circle cx={cx0} cy={cy0} r={r} />
        </clipPath>
      </defs>
      <path d={`M-150 430V-70H${NICHE_MM + 100}V430H${NICHE_MM}V0H0V430Z`} fill="#c9c8c0" stroke="#23262a" strokeWidth="7" />
      <rect x={0} y={4} width={cabinet} height={400} fill="#f2e8da" stroke="#23262a" strokeWidth="6" />
      <text x={cabinet / 2} y={204} dy="0.35em" textAnchor="middle" fontSize={unit * 20} fontWeight="600" fill="#23262a">
        {text.cabinet}
      </text>
      <Dim unit={unit} strong={false} from={{ x: 0, y: -175 }} to={{ x: NICHE_MM, y: -175 }} label={formatMm(NICHE_MM)} />
      <Dim unit={unit} from={{ x: 0, y: 560 }} to={{ x: cabinet, y: 560 }} label={formatMm(cabinet)} />
      <path d={`M${NICHE_MM - 5} 392L${cx0 - r * 0.8} ${cy0 + r * 0.6}`} stroke="#23262a" strokeWidth="4" />
      <circle cx={NICHE_MM - 5} cy={392} r="26" fill="none" stroke="#23262a" strokeWidth="5" />
      <g clipPath={`url(#glass-${unit})`}>
        <rect x={cx0 - r} y={cy0 - r} width={2 * r} height={2 * r} fill="#ffffff" />
        <rect x={cx0 - r} y={cy0 - r} width={r - gap / 2} height={2 * r} fill="#f2e8da" stroke="#23262a" strokeWidth="9" />
        <rect x={cx0 + gap / 2} y={cy0 - r} width={r} height={2 * r} fill="#c9c8c0" stroke="#23262a" strokeWidth="9" />
      </g>
      <circle cx={cx0} cy={cy0} r={r} fill="none" stroke="#23262a" strokeWidth="12" />
      <path d={`M${cx0 - gap / 2} ${cy0 + 60}V${cy0 + 130}M${cx0 + gap / 2} ${cy0 + 60}V${cy0 + 130}M${cx0 - gap / 2} ${cy0 + 95}H${cx0 + gap / 2}`} stroke="#2b59e0" strokeWidth={unit * 2.4} />
      <text x={cx0} y={cy0 - 20} textAnchor="middle" fontSize={unit * 24} fontWeight="700" fill="#2b59e0" stroke="#ffffff" strokeWidth={unit * 5} paintOrder="stroke">
        {formatMm(WALL_FIT_GAP_MM)}
      </text>
      <text x={cx0} y={cy0 + r + unit * 24} textAnchor="middle" fontSize={unit * 14} fill="#565b61" className="max-md:hidden">
        {text.zoom(ZOOM)}
      </text>
    </svg>
  );
  return <Fitted draw={draw} wide={3} phone={5.8} />;
}
