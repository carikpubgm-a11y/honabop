"use client";

import { useEffect, useRef, useState } from "react";
import { cx } from "@/lib/cx";
import { t } from "@/lib/i18n";
import type { Plan } from "@/lib/projects";
import type { Pin, RoomModel } from "./room-model";
import { Badge } from "./panels";
import type { Inset } from "./Stage";

const text = t.xona.stage;
const TURN = Math.PI / 8;

interface View3dProps {
  plan: Plan;
  inset: Inset;
  lite: boolean;
  label: string;
  selected: string | null;
  onSelect: (id: string) => void;
  className?: string;
}

/** The room in 3D. The plan stays the place to work at, so nothing here is needed to finish the job. */
export function View3d({ plan, inset, lite, label, selected, onSelect, className }: View3dProps) {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const model = useRef<RoomModel | null>(null);
  const latest = useRef({ plan, inset });
  const [mode, setMode] = useState<"loading" | "3d" | "none">("loading");
  const [pins, setPins] = useState<Pin[]>([]);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);

  useEffect(() => {
    latest.current = { plan, inset };
    model.current?.set(plan, inset);
  }, [plan, inset]);

  useEffect(() => {
    const [box, element] = [host.current, canvas.current];
    if (!box || !element) return;
    let alive = true;
    let stop = () => {};
    const lost = (event?: Event) => {
      event?.preventDefault();
      stop();
      if (alive) setMode("none");
    };
    void import("./room-model")
      .then(({ RoomModel }) => {
        if (!alive) return;
        const made = new RoomModel(element, { lite, onPins: (next) => alive && setPins(next), onReady: () => alive && setMode("3d") });
        model.current = made;
        const sizes = new ResizeObserver(() => made.resize(box.clientWidth, box.clientHeight));
        stop = () => {
          stop = () => {};
          sizes.disconnect();
          element.removeEventListener("webglcontextlost", lost);
          model.current = null;
          made.dispose();
        };
        element.addEventListener("webglcontextlost", lost);
        made.set(latest.current.plan, latest.current.inset);
        sizes.observe(box);
      })
      .catch(() => lost());
    return () => {
      alive = false;
      stop();
    };
  }, [lite]);

  const [turned, setTurned] = useState(false);
  const numbers = new Map([...plan.items, ...plan.taken].map(({ id, name }, i) => [id, { n: i + 1, name }]));
  const turn = (by: number) => {
    setTurned(true);
    model.current?.turn(by, 0);
  };
  return (
    <div ref={host} role="group" aria-label={label} data-mode={mode} className={cx("relative overflow-hidden bg-[#e4e2da]", className)}>
      <canvas
        ref={canvas}
        aria-hidden
        className={cx("absolute inset-0 h-full w-full cursor-grab touch-none select-none active:cursor-grabbing", mode !== "3d" && "invisible")}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
          setTurned(true);
        }}
        onPointerMove={(event) => {
          const from = drag.current;
          if (!from || from.id !== event.pointerId) return;
          drag.current = { id: from.id, x: event.clientX, y: event.clientY };
          model.current?.turn((from.x - event.clientX) * 0.006, (event.clientY - from.y) * 0.004);
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      />
      {mode === "3d" ? (
        <>
          {pins.map(({ id, x, y }) => {
            const one = numbers.get(id);
            return one ? (
              <button key={id} type="button" aria-label={one.name} aria-pressed={id === selected} onClick={() => onSelect(id)} className="absolute grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center" style={{ left: x, top: y }}>
                <Badge n={one.n} className={cx("max-lg:size-6 max-lg:text-[13px] outline-2", id === selected ? "outline-3 outline-graphite" : "outline-white")} />
              </button>
            ) : null;
          })}
          <div className="absolute bottom-3 right-3 flex items-center gap-1.5 lg:bottom-6 lg:right-8">
            {turned ? null : <span className="pointer-events-none mr-2 text-sm max-lg:hidden">{text.turnHint}</span>}
            {([[text.turnLeft, TURN, "M15 5l-7 7 7 7"], [text.turnRight, -TURN, "M9 5l7 7-7 7"]] as const).map(([name, by, path]) => (
              <button key={name} type="button" aria-label={name} title={name} onClick={() => turn(by)} className="grid size-11 place-items-center rounded-md bg-paper hover:bg-white">
                <svg viewBox="0 0 24 24" aria-hidden className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d={path} />
                </svg>
              </button>
            ))}
          </div>
          <span className="absolute bottom-3 left-3 rounded-sm bg-paper px-1.5 py-0.5 text-[13px] lg:bottom-auto lg:left-8 lg:top-24">{text.render}</span>
        </>
      ) : (
        <p role="status" className="absolute inset-0 grid place-items-center px-8 text-center font-medium">
          {mode === "none" ? text.noRender : text.loading}
        </p>
      )}
    </div>
  );
}
