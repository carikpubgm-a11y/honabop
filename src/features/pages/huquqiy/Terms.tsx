import Link from "next/link";
import { useId, type ReactNode } from "react";
import { SiteFooter, SiteHeader } from "@/components/site";
import { SamplePriceTag } from "@/components/ui";
import { LEAD_DAYS, WALL_FIT_GAP_MM } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { formatMm } from "@/lib/format";
import { t } from "@/lib/i18n";
import { PAGES } from "@/lib/site-map";
import { Dim } from "../olchash/Dim";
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
  size?: "text-poster" | "text-title" | "text-head";
  /** The full text stands under the short line, not beside it. */
  stacked?: boolean;
  className?: string;
  /** The mark people meet on the site, or a picture of the rule. */
  children?: ReactNode;
}

function Clause({ id, size = "text-title", stacked, className, children }: ClauseProps) {
  // Under a short line the full text starts where its letters start.
  const indent = !stacked ? undefined : size === "text-poster" ? "md:pl-[calc(1.35*var(--text-poster))]" : "md:pl-[calc(1.35*var(--text-head))]";
  return (
    <li value={ORDER.indexOf(id) + 1} className={cx("grid content-start gap-y-5", className)}>
      <h3 className={cx("display flex", size, size === "text-poster" && "leading-[0.95]")}>
        <span className="w-[1.35em] shrink-0 opacity-45">{ORDER.indexOf(id) + 1}</span>
        <span className="text-balance">{text.clauses[id].short}</span>
      </h3>
      <p className={cx("max-w-[56ch] text-lg", indent)}>{fullText(id)}</p>
      {children ? <div className={indent}>{children}</div> : null}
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
              <span key={line} className="block text-[clamp(3.5rem,11.5vw,11rem)] leading-[0.92] first-of-type:mt-0 [&:nth-child(2)]:mt-4">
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
            <ol className="mt-8 grid gap-y-14 md:mt-12">
              <Clause id="who" size="text-poster" className="md:grid-cols-[1.4fr_1fr] lg:items-end md:gap-x-16" />
              <li value={2} className="overflow-hidden rounded-md bg-white">
                <div className="mm-paper [--mm:5px] md:[--mm:7px]">
                  <Gap />
                </div>
                <div className="grid gap-x-16 gap-y-4 p-5 md:grid-cols-[1.4fr_1fr] md:px-0 md:py-10">
                  <h3 className="display flex text-title md:pl-10">
                    <span className="w-[1.35em] shrink-0 opacity-45">2</span>
                    <span className="text-balance">{text.clauses.measure.short}</span>
                  </h3>
                  <p className="text-lg md:pr-10">{fullText("measure")}</p>
                </div>
              </li>
              <Clause id="check" className="md:grid-cols-[1.4fr_1fr] md:gap-x-16" />
            </ol>
          </div>
        </section>

        <section className="bg-graphite py-16 text-paper md:py-24">
          <div className="page-x">
            <h2 className="text-head">{text.groups.money}</h2>
            <ol className="mt-8 grid gap-x-16 gap-y-14 md:mt-12 md:grid-cols-[1.4fr_1fr]">
              <Clause id="payment" size="text-poster" stacked className="md:row-span-2" />
              <Clause id="sample" size="text-head" stacked>
                <SamplePriceTag className="!px-3 !py-1.5 !text-base" />
              </Clause>
              <Clause id="days" size="text-head" stacked />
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
  return (
    <>
      <GapDrawing className="max-lg:hidden" unit={3} view="-150 -290 2830 1080" glass={{ x: 2290, y: 130, r: 330 }} note={{ x: 2290, y: 740, anchor: "middle" }} />
      <GapDrawing className="mx-auto max-w-lg lg:hidden" unit={6.4} view="-150 -330 2050 2340" glass={{ x: 1330, y: 1150, r: 420 }} note={{ x: 780, y: 1120, anchor: "end" }} />
    </>
  );
}

interface GapDrawingProps {
  /** Millimetres of the drawing in one screen pixel, for letters and lines. */
  unit: number;
  view: string;
  glass: { x: number; y: number; r: number };
  note: { x: number; y: number; anchor: "middle" | "end" };
  className: string;
}

function GapDrawing({ unit, view, glass: { x, y, r }, note, className }: GapDrawingProps) {
  const clip = useId();
  const cabinet = NICHE_MM - WALL_FIT_GAP_MM;
  const half = (WALL_FIT_GAP_MM * ZOOM) / 2;
  const line = y + r + unit * 18;
  const [first, ...rest] = note.anchor === "end" ? text.zoom(ZOOM).split(/ (?=\S+$)/) : [text.zoom(ZOOM)];
  return (
    <svg viewBox={view} role="img" aria-label={text.gap(formatMm(NICHE_MM), formatMm(cabinet), formatMm(WALL_FIT_GAP_MM))} className={cx("w-full", className)}>
      <clipPath id={clip}>
        <circle cx={x} cy={y} r={r} />
      </clipPath>
      <path d={`M-150 430V-70H${NICHE_MM + 100}V430H${NICHE_MM}V0H0V430Z`} fill="#c9c8c0" stroke="#23262a" strokeWidth="7" />
      <rect x={0} y={4} width={cabinet} height={400} fill="#f2e8da" stroke="#23262a" strokeWidth="6" />
      <text x={cabinet / 2} y={204} dy="0.35em" textAnchor="middle" fontSize={unit * 18} fontWeight="600" fill="#23262a">
        {text.cabinet}
      </text>
      <Dim unit={unit} strong={false} from={{ x: 0, y: -190 }} to={{ x: NICHE_MM, y: -190 }} label={formatMm(NICHE_MM)} />
      <Dim unit={unit} from={{ x: 0, y: 560 }} to={{ x: cabinet, y: 560 }} label={formatMm(cabinet)} at={note.anchor === "end" ? 0.3 : 0.5} />
      <Pointer from={{ x: NICHE_MM - 5, y: 392 }} glass={{ x, y, r }} />
      <g clipPath={`url(#${clip})`}>
        <rect x={x - r} y={y - r} width={2 * r} height={2 * r} fill="#ffffff" />
        <rect x={x - r} y={y - r - 20} width={r - half} height={2 * r + 40} fill="#f2e8da" stroke="#23262a" strokeWidth="9" />
        <rect x={x + half} y={y - r - 20} width={r} height={2 * r + 40} fill="#c9c8c0" stroke="#23262a" strokeWidth="9" />
      </g>
      <circle cx={x} cy={y} r={r} fill="none" stroke="#23262a" strokeWidth="12" />
      {/* The number stands outside the glass, on lines carried out of it. */}
      <path d={`M${x - half} ${y}V${line + unit * 6}M${x + half} ${y}V${line + unit * 6}M${x - half} ${line}H${x + half}`} stroke="#2b59e0" strokeWidth={unit * 1.6} />
      <rect x={x - unit * 36} y={line + unit * 10} width={unit * 72} height={unit * 28} rx={unit * 4} fill="#2b59e0" />
      <text x={x} y={line + unit * 24} dy="0.35em" textAnchor="middle" fontSize={unit * 17} fontWeight="700" fill="#ffffff">
        {formatMm(WALL_FIT_GAP_MM)}
      </text>
      <text x={note.x} y={note.y} textAnchor={note.anchor} fontSize={unit * 14} fill="#565b61">
        {[first, ...rest].map((part, i) => (
          <tspan key={part} x={note.x} dy={i * unit * 19}>
            {part}
          </tspan>
        ))}
      </text>
    </svg>
  );
}

/** From the spot on the drawing to the rim of the glass that enlarges it. */
function Pointer({ from, glass }: { from: { x: number; y: number }; glass: { x: number; y: number; r: number } }) {
  const [dx, dy] = [glass.x - from.x, glass.y - from.y];
  const far = Math.hypot(dx, dy);
  const at = (d: number) => `${from.x + (dx / far) * d} ${from.y + (dy / far) * d}`;
  return (
    <g fill="none" stroke="#23262a" strokeWidth="5">
      <circle cx={from.x} cy={from.y} r="26" />
      <path d={`M${at(26)}L${at(far - glass.r)}`} />
    </g>
  );
}
