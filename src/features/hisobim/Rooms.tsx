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
const LARGEST = { w: 430, h: 310 };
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
  const u = Math.max(10, ...drawn.map(({ width, length }) => Math.max(width / LARGEST.w, length / LARGEST.h)));
  const example = useMemo(() => (plans.length === 0 ? samplePlan(t.xona.sampleName) : null), [plans.length]);
  return (
    <section aria-labelledby="rooms" className="bg-white">
      <div className="mm-paper [--metre:calc(var(--wide)*0.76)] [--mm:calc(var(--metre)/10)]! lg:[--metre:var(--wide)]" style={{ ["--wide" as string]: `${1000 / u}px` }}>
        <div className="page-x py-12 lg:py-20">
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
            <h2 id="rooms" className="text-title">
              {text.title}
            </h2>
            {plans.length >= MAX_ROOMS ? <p>{text.full(MAX_ROOMS)}</p> : null}
          </div>
          {example ? (
            <div className="mt-4 grid items-start gap-x-16 gap-y-8 lg:-mt-8 lg:grid-cols-[1fr_auto]">
              <div className="grid justify-items-start gap-5 lg:pt-12">
                <p className="max-w-[40ch] text-lg">{text.empty}</p>
                <ButtonLink href="/xona">{text.start}</ButtonLink>
              </div>
              <Link href="/xona?reja=namuna" className="group block">
                <Picture plan={example} u={10} />
                <span className="mt-3 block font-semibold underline-offset-4 group-hover:underline">{t.xona.sampleName}</span>
              </Link>
            </div>
          ) : (
            <ul className="mt-8 flex flex-wrap items-end gap-x-12 gap-y-10">
              {drawn.map((plan) => {
                const errors = problemsOf(plan).filter(({ level }) => level === "error").length;
                return (
                  <li key={plan.id} className="min-w-44">
                    <Link href={`/xona?reja=${encodeURIComponent(plan.id)}`} aria-label={text.open(plan.name)} className="group block">
                      <Picture plan={plan} u={u} />
                      <span className="mt-3 block max-w-72 truncate text-lg font-semibold underline-offset-4 group-hover:underline">{plan.name}</span>
                    </Link>
                    <p className="text-sm tabular-nums">
                      {plan.width} × {plan.length} mm, {text.items(plan.items.length)}
                      {errors > 0 ? <span className="font-semibold text-danger">, {text.problems(errors)}</span> : null}
                    </p>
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
                  </li>
                );
              })}
              {plans.length < MAX_ROOMS ? (
                <li className="self-end pb-22">
                  <Link
                    href="/xona?reja=yangi"
                    className="grid place-content-center border-2 border-dashed border-graphite-soft text-lg font-semibold hover:border-graphite hover:bg-paper"
                    style={{ width: "calc(var(--metre) * 3)", height: "calc(var(--metre) * 2.4)" }}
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
