"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";
import type { Opening, Plan } from "@/lib/projects";
import { Dimension, Drawing, RoomLines, WALL_PX, wallOf } from "./Drawing";
import { alongWall, wallLength } from "./logic/geometry";
import { GRID_MM, moveTo, nudge, openingAt, rectIn, remove, setOpening, snap, turnRound, turnTo, wallNear, type Snap } from "./logic/place";
import type { RoomState } from "./useRoom";

const text = t.xona;
/** A finger that moved less than this only wanted to choose. */
const TAP_PX = 4;
/** How near a wall or a neighbour takes hold of a dragged piece, px. */
const HOLD_PX = 12;
const TURN_MM = 260;

export interface Inset {
  top: number;
  right: number;
  bottom: number;
  left: number;
}
interface StageProps {
  room: RoomState;
  selected: string | null;
  onSelect: (id: string | null) => void;
  /** Room left free for buttons over the picture, px. */
  inset: Inset;
  wide: boolean;
  className?: string;
}

/** The plan to work on: pieces and openings are dragged, moved by keys and chosen here. */
export function Stage({ room, selected, onSelect, inset, wide, className }: StageProps) {
  const { plan, problems, edit, settle } = room;
  const host = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [lines, setLines] = useState<Snap["lines"]>([]);
  const drag = useRef<{ id: string; x: number; y: number; at: { x: number; y: number }; moved: boolean; u: number } | null>(null);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const watch = new ResizeObserver(() => setSize({ w: element.clientWidth, h: element.clientHeight }));
    watch.observe(element);
    return () => watch.disconnect();
  }, []);

  const near = wide ? 34 : 27;
  const edge = { left: near + (wide ? 34 : 28), bottom: near + (wide ? 34 : 28), top: WALL_PX + 8, right: WALL_PX + 8 };
  const freeW = size.w - inset.left - inset.right - edge.left - edge.right;
  const freeH = size.h - inset.top - inset.bottom - edge.top - edge.bottom;
  const ready = freeW > 40 && freeH > 40;
  const u = ready ? Math.max(plan.width / freeW, plan.length / freeH) : 1;
  const origin = { x: inset.left + edge.left + (freeW - plan.width / u) / 2, y: inset.top + edge.top + (freeH - plan.length / u) / 2 };
  /** From the window to millimetres of the room. */
  const inRoom = (event: { clientX: number; clientY: number }) => {
    const box = host.current!.getBoundingClientRect();
    return { x: (event.clientX - box.left - origin.x) * u, y: (event.clientY - box.top - origin.y) * u };
  };

  const down = (event: PointerEvent<SVGGElement>, id: string) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    onSelect(id);
    const point = inRoom(event);
    const rect = rectIn(plan, id);
    const opening = plan.openings.find((one) => one.id === id);
    // Scale of the start: a piece never changes the room, so it stays.
    drag.current = { id, ...point, at: rect ?? { x: opening?.offset ?? 0, y: 0 }, moved: false, u };
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const now = drag.current;
    if (!now) return;
    const point = inRoom(event);
    const [dx, dy] = [point.x - now.x, point.y - now.y];
    if (!now.moved && Math.hypot(dx, dy) < TAP_PX * u) return;
    now.moved = true;
    const tag = `drag:${now.id}`;
    const opening = plan.openings.find(({ id }) => id === now.id);
    if (opening) return edit((old) => setOpening(old, now.id, openingAt(old, opening.width, point)), tag);
    const item = plan.items.find(({ id }) => id === now.id);
    // Brought to another wall, a piece puts its back to it.
    const wall = item ? wallNear(plan, point, TURN_MM) : null;
    if (item && wall !== null && wall * 90 !== item.turn) {
      const turned = turnTo(plan, now.id, (wall * 90) as typeof item.turn);
      const rect = rectIn(turned, now.id)!;
      now.at = { x: point.x - rect.w / 2, y: point.y - rect.h / 2 };
      [now.x, now.y] = [point.x, point.y];
      const to = snap(turned, now.id, now.at, HOLD_PX * u);
      setLines(to.lines);
      return edit(() => moveTo(turned, now.id, to), tag);
    }
    const to = snap(plan, now.id, { x: now.at.x + dx, y: now.at.y + dy }, HOLD_PX * u);
    setLines(to.lines);
    edit((old) => moveTo(old, now.id, to), tag);
  };
  const up = () => {
    if (!drag.current) return;
    drag.current = null;
    setLines([]);
    settle();
  };

  const keys = (event: KeyboardEvent<SVGGElement>, id: string) => {
    const by = event.shiftKey ? 10 * GRID_MM : GRID_MM;
    const opening = plan.openings.find((one) => one.id === id);
    const [dx, dy] = event.key === "ArrowLeft" ? [-by, 0] : event.key === "ArrowRight" ? [by, 0] : event.key === "ArrowUp" ? [0, -by] : event.key === "ArrowDown" ? [0, by] : [0, 0];
    if (dx !== 0 || dy !== 0) {
      event.preventDefault();
      const tag = `key:${id}`;
      if (!opening) return edit((old) => nudge(old, id, dx, dy), tag);
      // Along the wall, whichever way it runs in the plan.
      const along = [dx, dy, -dx, -dy][opening.wall]!;
      return edit((old) => setOpening(old, id, { offset: old.openings.find((one) => one.id === id)!.offset + along }), tag);
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onSelect(id);
    }
    if (event.key === "Escape") onSelect(null);
    if (event.key.toLowerCase() === "r" && !event.ctrlKey && !event.metaKey && !opening) edit((old) => turnRound(old, id));
    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      onSelect(null);
      edit((old) => remove(old, id));
    }
  };

  const metre = 1000 / u;
  const chosen = plan.openings.find(({ id }) => id === selected);
  return (
    <div
      ref={host}
      data-testid="plan"
      className={cx("relative overflow-hidden bg-white", className)}
      onPointerDown={(event) => event.button === 0 && onSelect(null)}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onKeyUp={(event) => event.key.startsWith("Arrow") && settle()}
    >
      {ready ? (
        <>
          {/* One square is one metre of the room. */}
          <div aria-hidden className="mm-paper absolute inset-0" style={{ ["--mm" as string]: `${metre / 10}px`, backgroundPosition: `${origin.x}px ${origin.y}px` }} />
          <svg
            role="group"
            aria-label={text.stage.label(`${formatNumber(plan.width)} × ${formatNumber(plan.length)} mm`, plan.items.length + plan.taken.length)}
            viewBox={`${-origin.x * u} ${-origin.y * u} ${size.w * u} ${size.h * u}`}
            width={size.w}
            height={size.h}
            className="absolute inset-0 select-none"
          >
            <Drawing plan={plan} u={u} problems={problems} selected={selected} lines={lines} onBodyDown={down} onBodyKey={keys} />
            {plan.openings.map((opening) => (
              <Handle key={opening.id} plan={plan} opening={opening} u={u} on={opening.id === selected} onDown={down} onKey={keys} />
            ))}
            <RoomLines plan={plan} u={u} near={near} letter={wallOf(u) / u / 2} />
            {chosen ? <OpeningLines plan={plan} opening={chosen} u={u} /> : null}
          </svg>
        </>
      ) : null}
    </div>
  );
}

interface HandleProps {
  plan: Plan;
  opening: Opening;
  u: number;
  on: boolean;
  onDown: (event: PointerEvent<SVGGElement>, id: string) => void;
  onKey: (event: KeyboardEvent<SVGGElement>, id: string) => void;
}
/** A door or a window is thin in the plan, a finger is not. */
function Handle({ plan, opening, u, on, onDown, onKey }: HandleProps) {
  const wall = wallOf(u);
  const grow = 15 * u;
  const r = alongWall(plan, opening.wall, opening.offset, opening.width, -wall);
  const box = { x: Math.min(r.x, r.x + r.w), y: Math.min(r.y, r.y + r.h), w: Math.abs(r.w), h: Math.abs(r.h) };
  const flat = opening.wall % 2 === 0;
  return (
    <g
      role="button"
      tabIndex={0}
      aria-pressed={on}
      aria-label={`${text.opening.of(text.opening[opening.kind], text.walls[opening.wall]!)}, ${formatNumber(opening.width)} mm`}
      data-opening={opening.id}
      onPointerDown={(event) => onDown(event, opening.id)}
      onKeyDown={(event) => onKey(event, opening.id)}
      className={cx("touch-none outline-none", flat ? "cursor-ew-resize" : "cursor-ns-resize")}
    >
      <rect x={box.x - (flat ? 0 : grow)} y={box.y - (flat ? grow : 0)} width={box.w + (flat ? 0 : 2 * grow)} height={box.h + (flat ? 2 * grow : 0)} fill="transparent" />
      <rect x={box.x} y={box.y} width={box.w} height={box.h} fill="none" stroke={on ? "var(--color-graphite)" : "transparent"} strokeWidth={4 * u} className="[[role=button]:focus-visible>&]:stroke-measure" />
    </g>
  );
}

/** Distances of a chosen door or window from both corners of its wall. */
function OpeningLines({ plan, opening, u }: { plan: Plan; opening: Opening; u: number }) {
  const { wall, offset, width } = opening;
  const length = wallLength(plan, wall);
  // From the left corner seen from inside, which runs backwards on the near and the left wall.
  const turned = wall === 2 || wall === 3;
  const marks = [0, offset, offset + width, length].map((v) => (turned ? length - v : v)).sort((a, b) => a - b);
  const inside = 24 * u;
  const at = [inside, plan.width - inside, plan.length - inside, inside][wall]!;
  return (
    <g pointerEvents="none">
      {marks.slice(1).map((to, i) => {
        const from = marks[i]!;
        return to > from ? <Dimension key={i} chip axis={wall % 2 === 0 ? "x" : "y"} at={at} from={from} to={to} u={u} value={to - from} /> : null;
      })}
    </g>
  );
}
