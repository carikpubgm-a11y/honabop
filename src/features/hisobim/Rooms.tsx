"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ButtonLink } from "@/components/ui";
import { TextButton } from "@/features/konstruktor/controls";
import { Drawing } from "@/features/xona/Drawing";
import { problemsOf } from "@/features/xona/logic/issues";
import { samplePlan } from "@/features/xona/logic/start";
import { t } from "@/lib/i18n";
import { MAX_ROOMS, loadRooms, removeRoom, saveRoom, split, type Plan } from "@/lib/projects";

const text = t.hisobim.rooms;
/** The largest plan is this large on a wide screen, the others keep its scale. A phone shows all of them smaller. */
const LARGEST = { w: 480, h: 360 };
const EDGE = 110;

function Picture({ plan, u }: { plan: Plan; u: number }) {
  const [w, h] = [plan.width + 2 * EDGE, plan.length + 2 * EDGE];
  return (
    <svg aria-hidden viewBox={`${-EDGE} ${-EDGE} ${w} ${h}`} className="block" style={{ width: `calc(var(--metre) * ${w / 1000})`, height: `calc(var(--metre) * ${h / 1000})` }}>
      <Drawing plan={plan} u={u} mode="small" />
    </svg>
  );
}

export function Rooms() {
  const [plans, setPlans] = useState(() => loadRooms());
  const [gone, setGone] = useState<Plan | null>(null);
  const drawn = plans.map((plan) => split(plan).plan);
  const u = Math.max(drawn.length > 0 ? 10 : 7.4, ...drawn.map(({ width, length }) => Math.max(width / LARGEST.w, length / LARGEST.h)));
  const most = Math.max(...drawn.map(({ width }) => width + 2 * EDGE), 4420) / 1000;
  const example = useMemo(() => (plans.length === 0 ? samplePlan(t.xona.sampleName) : null), [plans.length]);
  return (
    <section aria-labelledby="rooms" className="bg-white">
      <div className="mm-paper [--metre:min(var(--wide),(100vw-2.5rem)/var(--most))] [--mm:calc(var(--metre)/10)]!" style={{ ["--wide" as string]: `${1000 / u}px`, ["--most" as string]: most }}>
        <div className="page-x py-12 lg:py-20">
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
            <h2 id="rooms" className="text-title">
              {text.title}
            </h2>
            {plans.length >= MAX_ROOMS ? <p>{text.full(MAX_ROOMS)}</p> : null}
          </div>
          {example ? (
            <div className="mt-4 grid items-start gap-x-16 gap-y-8 lg:-mt-10 lg:grid-cols-[auto_auto] lg:justify-start lg:gap-x-24">
              <div className="grid justify-items-start gap-5 lg:pt-12">
                <p className="max-w-[40ch] text-lg">{text.empty}</p>
                <ButtonLink href="/xona" tone="secondary">{text.start}</ButtonLink>
              </div>
              <Link href="/xona?reja=namuna" className="group block">
                <Picture plan={example} u={u} />
                <span className="mt-3 block font-semibold underline-offset-4 group-hover:underline">{t.xona.sampleName}</span>
              </Link>
            </div>
          ) : (
            <ul className="mt-8 flex flex-wrap items-end gap-x-12 gap-y-10">
              {drawn.map((plan) => {
                const errors = problemsOf(plan).filter(({ level }) => level === "error").length;
                return (
                  <li key={plan.id} className="min-w-44">
                    <Link href={`/xona?reja=${encodeURIComponent(plan.id)}`} tabIndex={-1} aria-hidden className="group block">
                      <Picture plan={plan} u={u} />
                      <span className="mt-3 block max-w-72 truncate text-lg font-semibold underline-offset-4 group-hover:underline">{plan.name}</span>
                    </Link>
                    <p className="text-sm tabular-nums">
                      {plan.width} × {plan.length} mm, {text.items(plan.items.length, plan.taken.map(({ name }) => name))}
                      {errors > 0 ? <span className="font-semibold text-danger">, {text.problems(errors)}</span> : null}
                    </p>
                    <div className="flex items-center gap-5">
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
                <li className="grow self-end max-lg:w-full lg:pb-26">
                  <Link
                    href="/xona?reja=yangi"
                    className="grid min-h-13 place-content-center border-2 border-dashed border-graphite-soft bg-white text-lg font-semibold hover:border-graphite hover:bg-paper lg:h-[calc(var(--metre)*3.6)] lg:min-w-60"
                  >
                    {text.more}
                  </Link>
                </li>
              ) : null}
            </ul>
          )}
          {gone ? (
            <p role="status" className="mt-6 flex flex-wrap items-center gap-x-4">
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
