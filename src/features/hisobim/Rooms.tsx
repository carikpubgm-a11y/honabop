"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ButtonLink } from "@/components/ui";
import { TextButton } from "@/features/konstruktor/controls";
import { Dimension, Drawing } from "@/features/xona/Drawing";
import { problemsOf } from "@/features/xona/logic/issues";
import { samplePlan } from "@/features/xona/logic/start";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";
import { useScreenWidth } from "./useScreenWidth";
import { MAX_ROOMS, loadRooms, removeRoom, saveRoom, split, type Plan } from "@/lib/projects";

const text = t.hisobim.rooms;
/** The largest plan is this large on a wide screen, the others keep its scale. A phone shows all of them smaller. */
const LARGEST = { w: 430, h: 340 };
const EDGE = 110;

/** Room for the size of the plan at its left and below it, px. */
const LINES = 48;

function Picture({ plan, u, words = 1, className = "block" }: { plan: Plan; u: number; /** Size of the names. */ words?: number; className?: string }) {
  const { width, length } = plan;
  const [w, h] = [width + EDGE + LINES * u, length + EDGE + LINES * u];
  // Clear of the wall, which is never thinner than 90 mm.
  const line = Math.max(90, 5 * u) + 11 * u;
  return (
    <svg aria-hidden viewBox={`${-LINES * u} ${-EDGE} ${w} ${h}`} className={className} style={{ width: w / u, height: h / u }}>
      <Drawing plan={plan} u={u} mode="small" words={words} />
      <Dimension axis="x" at={length + line} from={0} to={width} u={u} value={width} side={1} />
      <Dimension axis="y" at={-line} from={0} to={length} u={u} value={length} />
    </svg>
  );
}

/** Four walls with a door and a window, not drawn yet. */
const Bare = () => (
  <svg aria-hidden viewBox="-60 -60 3120 3120" className="col-start-1 row-start-1 max-lg:hidden" style={{ width: "calc(var(--metre) * 3.12)", height: "calc(var(--metre) * 3.12)" }}>
    <rect width="3000" height="3000" fill="#fff" />
    <path d="M900 0H0V3000H600M1500 3000H3000V0H2100M900 0H2100M600 3000v-900a900 900 0 0 1 900 900" fill="none" stroke="var(--color-graphite-soft)" strokeWidth="1.6" strokeDasharray="8 6" vectorEffect="non-scaling-stroke" />
    <path d="M900 -40H2100V40H900z" fill="#fff" stroke="var(--color-graphite-soft)" strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
  </svg>
);

/** Millimetre paper lies only behind the drawings: ten of its squares are a metre of the plans. */
const PAPER = "mm-paper [--mm:calc(var(--metre)/10)]!";

export function Rooms() {
  const [plans, setPlans] = useState(() => loadRooms());
  const [gone, setGone] = useState<Plan | null>(null);
  const drawn = plans.map((plan) => split(plan).plan);
  const wide = Math.max(drawn.length > 0 ? 10 : 7.4, ...drawn.map(({ width, length }) => Math.max(width / LARGEST.w, length / LARGEST.h)));
  const most = Math.max(...drawn.map(({ width }) => width + EDGE), 4310) / 1000;
  // On a phone the plans are drawn smaller.
  const screen = useScreenWidth();
  const u = 1000 / Math.min(1000 / wide, (screen - 40 - LINES) / most);
  // The names are a touch smaller there, so that they still stand on their pieces: 13 px.
  const names = screen < 1024 ? 0.93 : 1;
  const example = useMemo(() => (plans.length === 0 ? samplePlan(t.xona.sampleName) : null), [plans.length]);
  const title = (
    <h2 id="rooms" className="text-title">
      {text.title}
    </h2>
  );
  return (
    <section aria-labelledby="rooms" className="bg-white">
      <div style={{ ["--metre" as string]: `${1000 / u}px` }}>
        <div className="page-x pt-12 lg:pt-20">
          {example ? null : (
            <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
              <div>
                {title}
                {plans.length > 1 ? <p className="mt-2">{text.scale}</p> : null}
              </div>
              {plans.length >= MAX_ROOMS ? <p>{text.full(MAX_ROOMS)}</p> : null}
            </div>
          )}
          {example ? (
            <div className="grid gap-x-16 gap-y-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.7fr)] lg:pb-20">
              <div className="grid content-start justify-items-start gap-5 lg:content-center">
                {title}
                <p className="max-w-[40ch] text-lg">{text.empty}</p>
                <ol className="w-full max-w-md border-t border-line">
                  {text.checks.map((check, i) => (
                    <li key={check} className="flex items-baseline gap-4 border-b border-line py-2.5 font-medium lg:py-3.5 lg:text-lg">
                      <span aria-hidden className="display w-4 text-xl text-measure lg:text-2xl">{i + 1}</span>
                      {check}
                    </li>
                  ))}
                </ol>
                <ButtonLink href="/xona" tone="secondary" className="lg:min-h-12 lg:px-7 lg:text-lg">{text.start}</ButtonLink>
              </div>
              <Link href="/xona?reja=namuna" className={cx(PAPER, "group block max-lg:-mx-5 max-lg:px-5 max-lg:py-8 lg:-mr-[min(4rem,4vw)] lg:grid lg:justify-items-center lg:overflow-hidden lg:px-6 lg:py-9")}>
                <Picture plan={example} u={u} words={names} />
                <span className="mt-3 block lg:ml-9 font-semibold underline-offset-4 group-hover:underline">{t.xona.sampleName}</span>
              </Link>
            </div>
          ) : (
            <ul className={cx(PAPER, "mt-6 flex flex-wrap items-end gap-x-24 gap-y-10 [margin-inline:calc(50%-50vw)] [padding-inline:calc(50vw-50%)] py-8 lg:mt-8 lg:py-12")}>
              {drawn.map((plan) => {
                const errors = problemsOf(plan).filter(({ level }) => level === "error").length;
                return (
                  <li key={plan.id} className="min-w-44">
                    <Link href={`/xona?reja=${encodeURIComponent(plan.id)}`} tabIndex={-1} aria-hidden className="group block">
                      <Picture plan={plan} u={u} words={names} className="block lg:-ml-[43px]" />
                      <span className="mt-3 block max-w-72 truncate text-lg font-semibold underline-offset-4 group-hover:underline">{plan.name}</span>
                    </Link>
                    <p className="text-sm">
                      {formatNumber(plan.width)} × {formatNumber(plan.length)} mm, {text.items(plan.items.length, plan.taken.map(({ name }) => name))}
                      {errors > 0 ? <span className="font-semibold text-danger">, {text.problems(errors)}</span> : null}
                    </p>
                    <div className="flex items-center gap-8">
                    <Link href={`/xona?reja=${encodeURIComponent(plan.id)}`} aria-label={text.open(plan.name)} className="min-h-11 content-center font-semibold underline decoration-line decoration-2 underline-offset-4 hover:decoration-graphite">
                      {text.openShort}
                    </Link>
                    <span className="text-graphite-soft">
                    <TextButton
                      onClick={() => {
                        if (!removeRoom(plan.id)) return;
                        setGone(plans.find(({ id }) => id === plan.id) ?? null);
                        setPlans(loadRooms());
                      }}
                    >
                      <span aria-hidden>{t.hisobim.piece.remove}</span>
                      <span className="sr-only">{text.remove(plan.name)}</span>
                    </TextButton>
                    </span>
                    </div>
                  </li>
                );
              })}
              {plans.length < MAX_ROOMS ? (
                <li className="self-end max-lg:w-full lg:pb-36">
                  <Link
                    href="/xona?reja=yangi"
                    className="group grid min-h-13 place-content-center text-lg font-semibold max-lg:border-2 max-lg:border-dashed max-lg:border-graphite-soft max-lg:bg-white"
                  >
                    <Bare />
                    <span className="col-start-1 row-start-1 place-self-center bg-white px-2 underline-offset-4 group-hover:underline">+ {text.more}</span>
                  </Link>
                </li>
              ) : null}
            </ul>
          )}
          {gone ? (
            <p role="status" className="py-4 flex flex-wrap items-center gap-x-4">
              {t.hisobim.piece.removed(gone.name)}
              <TextButton
                onClick={() => {
                  saveRoom(gone);
                  setGone(null);
                  setPlans(loadRooms());
                }}
              >
                {t.hisobim.piece.undo}
              </TextButton>
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
