"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from "react";
import { isWardrobe, type FurnitureBuild } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";
import type { Projection, StageHandle } from "@/features/viewer3d/room-stage";
import { topDepthOf } from "@/features/viewer3d/room-shape";
import { PERSON_MM, Person } from "./Person";
import { baysOf, hasBays, levelsOf, spanOf, uprightAfter } from "./logic/bays";
import { freeGaps, valueOf, type Target } from "./logic/edit";
import type { DesignState } from "./useDesign";

const text = t.konstruktor;
const BOARD = 16;
/** Steps of the finger and of the arrow keys, mm. Shift makes the keys ten times finer. */
export const STEP = 10;
/** How far from a shelf a finger may land, px. */
const REACH = 26;

interface Spot {
  x: number;
  y: number;
}
interface OverlayProps {
  stageRef: RefObject<StageHandle | null>;
  /** The furniture as edited, not as covered with a material. */
  build: FurnitureBuild;
  design: DesignState;
  /** Dividers and shelves can be moved. */
  editable: boolean;
  wide: boolean;
  section: number;
  shelf: number | null;
  onPick: (section: number, shelf: number | null) => void;
}

/** How high the handles of the dividers are on a computer, as a part of the bay. */
const GRIP = 0.42;

/** Where a number stands so that a handle does not cover it: over the handle, or nowhere when its line ends before. */
export function clearOf(grip: number | null, y: number, top: number): number | null {
  const reach = 28 + 18;
  if (grip === null || Math.abs(y - grip) >= reach) return y;
  return grip - reach > top + 14 ? grip - reach : null;
}

/** Whether the numbers under the bays would touch each other. */
export function crowded(bays: { at: number; px: number; digits: number }[], wide: boolean): boolean {
  const plate = ({ px, digits }: (typeof bays)[number]) => (wide ? 12 + digits * 9.6 : px < 28 ? 6 + digits * 6.7 : 12 + digits * 7.8);
  return bays.some((bay, i) => i > 0 && bay.at - bays[i - 1]!.at < (plate(bay) + plate(bays[i - 1]!)) / 2 + 2);
}

/** The value after one key, or null when the key is not for moving. */
export function keyed(event: KeyboardEvent, value: number): number | null {
  const step = event.shiftKey ? STEP / 10 : STEP;
  if (event.key === "ArrowUp" || event.key === "ArrowRight") return value + step;
  if (event.key === "ArrowDown" || event.key === "ArrowLeft") return value - step;
  if (event.key === "PageUp") return value + 10 * STEP;
  if (event.key === "PageDown") return value - 10 * STEP;
  return null;
}

/** Dimension lines over the picture, and the handles that move boards. */
export function Overlay({ stageRef, build, design, editable: canEdit, wide, section, shelf, onPick }: OverlayProps) {
  const [view, setView] = useState<Projection | null>(null);
  const host = useRef<HTMLDivElement>(null);
  const drag = useRef<{ target: Target; from: Spot; value: number } | null>(null);
  const [dragged, setDragged] = useState<string | null>(null);

  // The stage reports every new camera position; a copy makes React draw again.
  useEffect(() => stageRef.current?.subscribe((next) => setView({ ...next, toScreen: next.toScreen, toPlane: next.toPlane })), [stageRef]);

  if (!view || view.width === 0) return null;
  const { spec, move, settle } = design;
  const { width: W, height: H, depth: D } = spec;
  const at = (x: number, y: number, z: number = D): Spot => view.toScreen(x, y, z);
  const scale = Math.abs(at(W, 0).x - at(0, 0).x) / W;
  const mm = (px: number) => px / scale;

  const { from: floor, to: ceiling } = spanOf(build);
  const sections = baysOf(build);
  const wardrobe = isWardrobe(spec);
  const kitchen = spec.kind === "kitchen";
  /** A cabinet is chosen by tapping what hangs over it, too. */
  const reach = kitchen && spec.upper.length === spec.lower.length ? H : ceiling;
  const nameOf = wardrobe ? text.inside.section : kitchen ? text.options.module : text.options.column;
  const editable = canEdit && hasBays(spec);
  const shelvesOf = (k: number) => build.parts.filter((p) => p.name === "shelf" && p.section === k).sort((a, b) => a.y - b.y);

  const pointAt = (event: PointerEvent): Spot | null => {
    const box = host.current?.getBoundingClientRect();
    return box ? view.toPlane(event.clientX - box.left, event.clientY - box.top, D) : null;
  };
  const start = (event: PointerEvent, target: Target) => {
    const from = pointAt(event);
    const value = valueOf(spec, target);
    if (!from || value === null) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { target, from, value };
    settle();
    setDragged(tagOf(target));
  };
  const follow = (event: PointerEvent) => {
    const now = drag.current && pointAt(event);
    if (!drag.current || !now) return;
    const { target, from, value } = drag.current;
    const far = target.type === "shelf" ? now.y - from.y : now.x - from.x;
    if (Math.abs(far) * scale < 3) return;
    move(target, Math.round((value + far) / STEP) * STEP, tagOf(target));
  };
  const drop = () => {
    if (!drag.current) return;
    drag.current = null;
    setDragged(null);
    settle();
  };
  const keys = (target: Target) => ({
    onKeyDown: (event: KeyboardEvent) => {
      const value = valueOf(spec, target);
      const next = value === null ? null : event.key === "Home" ? 0 : event.key === "End" ? 5000 : keyed(event, value);
      if (next === null) return;
      event.preventDefault();
      move(target, next, tagOf(target));
    },
    onKeyUp: settle,
  });

  const line = (a: Spot, b: Spot, key: string, width = 1.25) => {
    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const n = { x: (-(b.y - a.y) / length) * 6, y: ((b.x - a.x) / length) * 6 };
    return (
      <path
        key={key}
        strokeWidth={width}
        d={`M${a.x} ${a.y}L${b.x} ${b.y}M${a.x - n.x} ${a.y - n.y}L${a.x + n.x} ${a.y + n.y}M${b.x - n.x} ${b.y - n.y}L${b.x + n.x} ${b.y + n.y}`}
      />
    );
  };
  // The outer sizes are never cut by the edge of a small screen.
  const kept = (x: number) => (wide ? x : Math.min(Math.max(x, 34), view.width - 34));
  const label = (a: Spot, b: Spot, value: number, key: string, className?: string) => (
    <span
      key={key}
      className={cx("display absolute -translate-x-1/2 -translate-y-1/2 rounded-sm px-1.5 py-0.5 tabular-nums", className ?? "bg-paper text-measure")}
      style={{ left: kept((a.x + b.x) / 2), top: (a.y + b.y) / 2 }}
    >
      {formatNumber(value)}
    </span>
  );

  // On a narrow screen the two rows of widths need more air than the furniture's scale gives them.
  const near = mm(wide ? 26 : 14);
  // Where the numbers would touch, on a narrow phone or a narrow piece, the outer sizes stay, and inside the width of the chosen bay with them.
  const few = view.width < 380 || crowded(sections.map((s) => ({ at: at(s.x + s.w / 2, -near).x, px: s.w * scale, digits: formatNumber(s.w).length })), wide);
  const far = mm(wide ? 72 : few ? (editable ? 47 : 22) : 50);
  // In the plane of what is up there: hanging cabinets stand back from the worktop.
  const top = topDepthOf(build);
  // That plane is farther away and so nearer to the middle: keep clear of the line of the worktop.
  const left = -mm(top < D - 60 ? (wide ? 92 : 44) : wide ? 44 : 27);
  const outer = { width: [at(0, -far), at(W, -far)], height: [at(left, 0, top), at(left, H, top)] } as const;
  // Along the lower edge of the side that can be seen.
  const side = W + mm(wide ? 18 : 10);
  const deep = [at(side, 0, 0), at(side, 0, D)] as const;
  const beside = ({ x, y }: Spot): Spot => ({ x: x + (wide ? 48 : 24), y: y + (wide ? 16 : 24) });
  const big = wide ? "bg-paper text-measure text-4xl" : "bg-paper text-measure text-xl";
  const small = wide ? "text-xl" : "text-base";
  const levels = levelsOf(spec);
  const inner = -mm(wide ? 24 : 12);
  const active = Math.min(section, sections.length - 1);
  const measured = wide && !editable ? sections.map((_, k) => k) : [active];
  const heights =
    (few && !canEdit) || !(wardrobe || spec.kind === "walk-in") || (editable && !wide)
      ? []
      : measured.filter((k) => !wide || sections[k]!.w * scale > 52).flatMap((k) => freeGaps(spec, k).map((gap, i) => ({ key: `${k}-${i}`, x: sections[k]!.x + mm(wide ? 20 : 13), from: floor + gap.from, to: floor + gap.to })));

  // In a narrow bay the numbers of the heights and the handles of the dividers want the same place.
  const grip = editable && wide && sections[active]!.w * scale < 84 ? at(0, floor + (ceiling - floor) * GRIP).y : null;

  // Beside the line of the height and the number on it, on the floor, as tall as the furniture's own scale makes them.
  const stand = left - mm(wide ? 74 : 36) - PERSON_MM.width / 2;
  const [feet, crown] = [at(stand, 0, top), at(stand, PERSON_MM.height, top)];

  const frame = sections[active]!;
  const [low, high] = [at(frame.x, floor), at(frame.x + frame.w, ceiling)];
  const blocked = design.reason !== null;

  return (
    <div ref={host} data-testid="overlay" className="pointer-events-none absolute inset-0 select-none">
      {canEdit ? null : <Person feet={feet} height={feet.y - crown.y} wide={wide} />}
      <svg aria-hidden className="absolute inset-0 h-full w-full" stroke="var(--color-measure)" fill="none">
        {sections.map((s, i) => (few && !(editable && i === active)) ? null : line(at(s.x, -near), at(s.x + s.w, -near), `w${i}`, editable && i === active ? 2.5 : 1.25))}
        {line(...outer.width, "W", 1.5)}
        {line(...outer.height, "H", 1.5)}
        {canEdit ? null : line(...deep, "D", 1.5)}
        {levels.map((y) => line(at(inner, 0), at(inner, y), `l${y}`))}
        {heights.map((h) => line(at(h.x, h.from), at(h.x, h.to), `h${h.key}`))}
        {editable ? <rect x={low.x} y={high.y} width={Math.max(0, high.x - low.x)} height={Math.max(0, low.y - high.y)} strokeWidth="2.5" /> : null}
      </svg>
      <div aria-hidden>
        {label(...outer.width, W, "W", big)}
        {label(...outer.height, H, "H", big)}
        {/* Beside its line, which is too short to carry a number. */}
        {levels.map((y) => label(at(inner, 0), at(inner, y), y, `l${y}`, cx(small, "bg-paper text-measure")))}
        {canEdit ? null : label(beside(deep[0]), beside(deep[1]), D, "D", big)}
        {heights.map((h) => ({ ...h, y: clearOf(grip, (at(h.x, h.from).y + at(h.x, h.to).y) / 2, at(h.x, h.to).y) })).map((h) => h.y === null ? null : (
          <span
            key={h.key}
            className={cx("display absolute -translate-y-1/2 rounded-sm bg-paper px-1.5 py-0.5 tabular-nums text-measure", wide ? "text-lg" : "text-sm")}
            style={{ left: at(h.x, h.from).x + 5, top: h.y }}
          >
            {formatNumber(h.to - h.from)}
          </span>
        ))}
        {sections.map((s, i) => (few && !(editable && i === active)) ? null :
          label(at(s.x, -near), at(s.x + s.w, -near), s.w, `s${i}`, cx(!wide && s.w < mm(28) ? "px-0.5! text-sm" : small, editable && i === active ? "bg-measure text-white" : "bg-paper text-measure")),
        )}
      </div>

      {(hasBays(spec) ? sections : []).map((s, k) => {
        const [a, b] = [at(s.x, floor), at(s.x + s.w, reach)];
        const own = wardrobe ? shelvesOf(k) : [];
        return (
          <button
            key={k}
            type="button"
            aria-label={nameOf(k + 1)}
            aria-pressed={k === active}
            className={cx("pointer-events-auto absolute", editable ? "touch-none" : "cursor-pointer")}
            style={{ left: a.x, top: b.y, width: Math.max(0, b.x - a.x), height: Math.max(0, a.y - b.y) }}
            onClick={(event) => {
              // A pointer has already chosen on the way down.
              if (event.detail === 0 || !editable) onPick(k, null);
            }}
            onPointerDown={(event) => {
              if (!editable || event.button !== 0) return;
              const box = host.current?.getBoundingClientRect();
              if (!box) return;
              const y = event.clientY - box.top;
              const nearest = own
                .map((board, i) => ({ i, off: Math.abs(at(0, board.y + board.h / 2).y - y) }))
                .reduce<{ i: number; off: number } | null>((best, next) => (best && best.off <= next.off ? best : next), null);
              if (nearest && nearest.off <= REACH) {
                onPick(k, nearest.i);
                start(event, { type: "shelf", section: k, shelf: nearest.i });
              } else onPick(k, null);
            }}
            onPointerMove={follow}
            onPointerUp={drop}
            onPointerCancel={drop}
          />
        );
      })}

      {editable && wardrobe
        ? shelvesOf(active).map((board, i) => {
            const spot = at(board.x + board.w / 2, board.y + board.h / 2);
            const target: Target = { type: "shelf", section: active, shelf: i };
            const on = i === shelf;
            return (
              <span
                key={board.id}
                role="slider"
                tabIndex={0}
                aria-orientation="vertical"
                aria-label={text.inside.shelfHandle(active + 1, i + 1)}
                aria-valuemin={0}
                aria-valuemax={ceiling - floor}
                aria-valuenow={valueOf(spec, target) ?? 0}
                aria-valuetext={`${valueOf(spec, target)} mm`}
                onFocus={() => onPick(active, i)}
                {...keys(target)}
                className={cx(
                  "absolute grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-white transition-[width,height]",
                  on ? "h-5 border-2" : "h-2 border",
                  dragged === tagOf(target) && blocked ? "bg-danger" : "bg-measure",
                )}
                // Never over the side of a narrow bay, where the number of the height stands.
                style={{ left: spot.x, top: spot.y, width: Math.min(on ? 56 : 36, board.w * scale - 6) }}
              >
                {on ? <span className="h-0.5 w-2/5 rounded-full bg-white" /> : null}
              </span>
            );
          })
        : null}
      {editable
        ? sections.slice(0, -1).map((s, i) => {
            const target = uprightAfter(spec, i);
            if (!target) return null;
            const spot = at(s.x + s.w + (kitchen ? 0 : BOARD / 2), floor + (ceiling - floor) * (wide ? GRIP : 0.12) + (kitchen ? 160 : 0));
            const value = valueOf(spec, target) ?? 0;
            return (
              <span
                key={i}
                role="slider"
                tabIndex={0}
                aria-label={(kitchen ? text.options.handle : text.inside.dividerHandle)(i + 1, i + 2)}
                aria-valuemin={0}
                aria-valuemax={s.w + sections[i + 1]!.w}
                aria-valuenow={value}
                aria-valuetext={`${value} mm`}
                {...keys(target)}
                onPointerDown={(event) => event.button === 0 && start(event, target)}
                onPointerMove={follow}
                onPointerUp={drop}
                onPointerCancel={drop}
                className="pointer-events-auto absolute grid h-16 w-11 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize touch-none place-items-center rounded-full"
                style={{ left: spot.x, top: spot.y }}
              >
                <span
                  className={cx(
                    "grid place-items-center rounded-full border-2 border-white",
                    wide ? "h-14 w-5" : "h-10 w-4",
                    dragged === tagOf(target) && blocked ? "bg-danger" : "bg-measure",
                  )}
                >
                  <span className="h-4 w-0.5 rounded-full bg-white" />
                </span>
              </span>
            );
          })
        : null}
    </div>
  );
}

/** Steps with the same name in a row are one step back. */
export const tagOf = (target: Target): string => Object.values(target).join(":");
