"use client";

import { memo, useId, useMemo, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { hash01 } from "@/features/viewer3d/boards";
import { piecesOf, type Piece } from "@/features/viewer3d/pieces";
import { handleBars } from "@/features/viewer3d/room-furniture-handles";
import { ROOM_LOOKS } from "@/features/viewer3d/room-styles";
import { MATERIALS, kindOf, type Finish, type MaterialId } from "@/lib/contracts";
import { appliancesOf } from "@/lib/engine";
import { t } from "@/lib/i18n";
import type { Opening, Plan, PlanItem } from "@/lib/projects";
import { alongWall, bodiesOf, bottom, builtOf, doorEnds, extentOf, fromFront, itemRect, right, roomRect, swingOf, turnOf, wallLength, type Body, type Rect } from "./logic/geometry";
import type { Problem } from "./logic/issues";
import { gapsOf } from "./logic/place";

const { floor } = ROOM_LOOKS.light;
const INK = "var(--color-graphite)";
const BLUE = "var(--color-measure)";
const PAPER = "var(--color-paper)";
const RED = "var(--color-danger)";
/** A warning is not an error, so it is not red. */
const CLAY = "var(--color-clay)";
/** What is higher than this hangs over the rest, as a dashed line does in every plan. */
const HANGS_MM = 1200;
const HANGING = new Set(["kitchen", "tv", "desk"]);

/** Place of a piece in the plan: its left back corner and the way it looks. */
function frameOf(rect: Rect, turn: PlanItem["turn"]): string {
  if (turn === 0) return `matrix(1 0 0 1 ${rect.x} ${rect.y})`;
  if (turn === 90) return `matrix(0 1 -1 0 ${right(rect)} ${rect.y})`;
  if (turn === 180) return `matrix(-1 0 0 -1 ${right(rect)} ${bottom(rect)})`;
  return `matrix(0 -1 1 0 ${rect.x} ${bottom(rect)})`;
}

interface Seen {
  low: Piece[];
  hanging: Piece[];
}
/** Boards that can be seen from above, the lowest first. */
function seenOf(item: PlanItem): Seen {
  const build = builtOf(item);
  const hangs = HANGING.has(kindOf(build.spec));
  const from = piecesOf(build, item.selection).sort((a, b) => b.part.y + b.part.h - (a.part.y + a.part.h));
  const show = (list: Piece[]) => {
    const kept: Piece[] = [];
    for (const piece of list) {
      const { x, z, w, d } = piece.part;
      if (!kept.some(({ part: p }) => p.x <= x && p.z <= z && p.x + p.w >= x + w && p.z + p.d >= z + d)) kept.push(piece);
    }
    return kept.reverse();
  };
  return { low: show(from.filter(({ part }) => !hangs || part.y < HANGS_MM)), hanging: hangs ? show(from.filter(({ part }) => part.y >= HANGS_MM)) : [] };
}

const wood = (finish: Finish): finish is MaterialId => finish in MATERIALS && MATERIALS[finish as MaterialId].look === "wood";
const plain = (finish: Finish) => (finish in MATERIALS ? MATERIALS[finish as MaterialId].color : "#9da1a3");

function Woods({ uid, items, plain: noPictures = false }: { uid: string; items: PlanItem[]; plain?: boolean }) {
  const ids = [...new Set(items.flatMap((item) => piecesOf(builtOf(item), item.selection).map(({ finish }) => finish)))].filter(wood);
  return ids.flatMap((id) =>
    (["", "x"] as const).map((along) => (
      <pattern key={id + along} id={`${uid}${id}${along}`} width="620" height="2600" patternUnits="userSpaceOnUse" patternTransform={along ? "rotate(90)" : undefined}>
        <rect width="620" height="2600" fill={MATERIALS[id].color} />
        {noPictures ? null : <image href={`/textures/${id}.webp`} width="620" height="2600" preserveAspectRatio="none" />}
      </pattern>
    )),
  );
}

/** One piece from above on its own, turned as it stands in the room. */
export function TopView({ item, className }: { item: PlanItem; className?: string }) {
  const uid = useId();
  const rect = itemRect({ ...item, x: 0, y: 0 });
  const u = Math.max(rect.w / 150, rect.h / 100);
  return (
    <svg aria-hidden viewBox={`${rect.x - 2 * u} ${rect.y - 2 * u} ${rect.w + 4 * u} ${rect.h + 4 * u}`} className={className}>
      <defs>
        <Woods uid={uid} items={[item]} />
      </defs>
      <g transform={frameOf(rect, item.turn)}>
        <FromAbove item={item} uid={uid} print={false} u={u} />
      </g>
      <rect x={rect.x} y={rect.y} width={rect.w} height={rect.h} fill="none" stroke={INK} strokeWidth={1.5 * u} />
    </svg>
  );
}

/** One piece from above, from the engine's own boards. */
const FromAbove = memo(function FromAbove({ item, uid, print, u }: { item: PlanItem; uid: string; print: boolean; u: number }) {
  const seen = useMemo(() => seenOf(item), [item]);
  const build = builtOf(item);
  const { w, d } = extentOf(build);
  const fill = ({ part, finish }: Piece) => (print ? "#fff" : wood(finish) ? `url(#${uid}${finish}${part.grain === "x" ? "x" : ""})` : plain(finish));
  const bars = handleBars(build);
  // From above a front is a line; a little wider, it still tells the colour of the piece.
  const fronts = print ? [] : piecesOf(build, item.selection).filter(({ part }) => (part.name === "door" || part.name === "drawer-front") && part.z + part.d > d - 20);
  return (
    <g>
      {/* Below every board, so that the back slit of a wardrobe is dark and not floor. */}
      <rect width={w} height={d} fill={print ? "none" : "#5d5548"} fillOpacity={HANGING.has(kindOf(build.spec)) ? 0.12 : 0.9} />
      {bars.map(({ partId, box }) => (
        <rect key={partId} x={box.x} y={box.z} width={box.w} height={box.d} fill={print ? "#fff" : "#8d8880"} stroke={print ? "#4a443c" : "none"} strokeWidth={0.7 * u} />
      ))}
      {seen.low.map((piece) => (
        <rect
          key={piece.part.id}
          x={piece.part.x}
          y={piece.part.z}
          width={piece.part.w}
          height={piece.part.d}
          fill={fill(piece)}
          stroke="#4a443c"
          strokeOpacity={print ? 0.9 : 0.35 + 0.1 * hash01(piece.part.id)}
          strokeWidth={(print ? 0.7 : 0.8) * u}
        />
      ))}
      {fronts.map((piece) => {
        const deep = Math.max(piece.part.d, 5 * u);
        return <rect key={piece.part.id} x={piece.part.x} y={piece.part.z + piece.part.d - deep} width={piece.part.w} height={deep} fill={fill(piece)} />;
      })}
      {appliancesOf(build).map(({ type, x, z, w: aw, d: ad }) =>
        type === "sink" ? (
          <g key={`${type}${x}`} stroke="#6f7679" strokeWidth={u}>
            <rect x={x} y={z} width={aw} height={ad} rx="30" fill={print ? "#fff" : "#c9cdcf"} />
            <rect x={x + 40} y={z + 60} width={aw - 80} height={ad - 100} rx="50" fill={print ? "#fff" : "#a9afb2"} />
            <circle cx={x + aw / 2} cy={z + ad / 2} r="25" fill="none" />
          </g>
        ) : type === "hob" ? (
          <g key={`${type}${x}`} stroke={print ? "#4a443c" : "#5a5f63"} strokeWidth={u} fill={print ? "#fff" : "#25282b"}>
            <rect x={x} y={z} width={aw} height={ad} rx="12" />
            {[0.28, 0.72].flatMap((cx) => [0.29, 0.71].map((cz) => <circle key={`${cx}${cz}`} cx={x + aw * cx} cy={z + ad * cz} r={aw * 0.14} fill="none" />))}
          </g>
        ) : type === "screen" ? (
          <rect key={`${type}${x}`} x={x} y={z} width={aw} height={ad} fill="#25282b" />
        ) : null,
      )}
      {seen.hanging.map(({ part }) =>
        part.w > 100 && part.d > 100 ? (
          <rect key={part.id} x={part.x} y={part.z} width={part.w} height={part.d} fill="#fff" fillOpacity={print ? 0 : 0.22} stroke="#4a443c" strokeWidth={1.2 * u} strokeDasharray={`${6 * u} ${4 * u}`} />
        ) : null,
      )}
    </g>
  );
});

/** The light comes in at the first window and goes a little to the right or down, as in the 3D view. Shadows go the same way. */
function shadowWay(plan: Plan): { x: 1 | -1; y: 1 | -1 } {
  const wall = plan.openings.find(({ kind }) => kind === "window")?.wall;
  return { x: wall === 1 ? -1 : 1, y: wall === 2 ? -1 : 1 };
}
/** Longer behind a tall piece. */
const shadowOf = ({ high }: Pick<Body, "high">) => Math.round(30 + Math.min(high, 2400) * 0.05);
function shadowPath(r: Rect, by: number, way: { x: number; y: number }): string {
  // Two corners stay at the piece, the rest is its own shape moved aside.
  const [near, far] = way.x > 0 ? [r.x, right(r)] : [right(r), r.x];
  const [low, high] = way.y > 0 ? [bottom(r), r.y] : [r.y, bottom(r)];
  const [dx, dy] = [by * way.x, by * way.y];
  return `M${near} ${low}L${near + dx} ${low + dy}H${far + dx}V${high + dy}L${far} ${high}V${low}z`;
}

export interface DrawingEvents {
  onBodyDown?: (event: PointerEvent<SVGGElement>, id: string) => void;
  onBodyKey?: (event: KeyboardEvent<SVGGElement>, id: string) => void;
  onBodyFocus?: (id: string) => void;
}

interface DrawingProps extends DrawingEvents {
  plan: Plan;
  /** Millimetres of the room in one pixel, or in 1/96 inch of the paper. */
  u: number;
  /** "small": a picture in a list, without words and lines. */
  mode?: "screen" | "print" | "small";
  problems?: Problem[];
  selected?: string | null;
  /** Lines a dragged piece holds on to. */
  lines?: { axis: "x" | "y"; at: number }[];
}

export const WALL_PX = 13;
export const wallOf = (u: number) => Math.max(90, WALL_PX * u);

/**
 * The room from above in millimetres. Everything that is not a thing of the
 * room (words, lines, numbers) keeps its size on the screen through `u`.
 */
export function Drawing({ plan, u, mode = "screen", problems = [], selected = null, lines = [], onBodyDown, onBodyKey, onBodyFocus }: DrawingProps) {
  const uid = useId();
  const print = mode === "print";
  const small = mode === "small";
  const { width: W, length: L } = plan;
  const wall = small ? Math.max(90, 5 * u) : print ? Math.max(100, 6 * u) : wallOf(u);
  const bodies = useMemo(() => bodiesOf(plan), [plan]);
  // Low things first: a tall wardrobe throws its shadow over them.
  const order = [...bodies].sort((a, b) => a.high - b.high);
  const number = new Map(bodies.map(({ id }, i) => [id, i + 1]));
  const wrong = new Map<string, Problem["level"]>();
  for (const { bodies: ids, level } of problems) for (const id of ids) if (wrong.get(id) !== "error") wrong.set(id, level);
  const interactive = Boolean(onBodyDown);
  const chosen = bodies.find(({ id }) => id === selected);
  const way = shadowWay(plan);
  /** Behind something as wide as half of the window no light reaches the floor. */
  const shaded = (window: Opening) => {
    const zone = alongWall(plan, window.wall, window.offset, window.width, 400);
    const flat = window.wall % 2 === 0;
    return bodies.some(({ rect }) => {
      const [w, h] = [Math.min(right(rect), right(zone)) - Math.max(rect.x, zone.x), Math.min(bottom(rect), bottom(zone)) - Math.max(rect.y, zone.y)];
      return w > 0 && h > 0 && (flat ? w : h) > window.width / 2;
    });
  };

  return (
    <g>
      <defs>
        <pattern id={`${uid}floor`} width="1600" height="3200" patternUnits="userSpaceOnUse">
          <Planks />
        </pattern>
        <Woods uid={uid} items={plan.items} plain={small} />
        <pattern id={`${uid}own`} width={9 * u} height={9 * u} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width={9 * u} height={9 * u} fill={print ? "#fff" : "#f3f1ea"} fillOpacity={print ? 1 : 0.62} />
          <path d={`M0 0V${9 * u}`} stroke={INK} strokeOpacity={print ? 0.45 : 0.22} strokeWidth={1.4 * u} />
        </pattern>
        <pattern id={`${uid}wrong`} width={8 * u} height={8 * u} patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
          <path d={`M0 0V${8 * u}`} stroke={RED} strokeWidth={4 * u} />
        </pattern>
        <pattern id={`${uid}tight`} width={8 * u} height={8 * u} patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
          <path d={`M0 0V${8 * u}`} stroke={CLAY} strokeWidth={4 * u} />
        </pattern>
        <clipPath id={`${uid}room`}>
          <rect width={W} height={L} />
        </clipPath>
        {/* From each wall into the room, and gone before it ends. */}
        {[[0, 0, 0, 1], [1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0]].map(([x1, y1, x2, y2], i) => (
          <linearGradient key={i} id={`${uid}sun${i}`} x1={x1} y1={y1} x2={x2} y2={y2}>
            <stop offset="0" stopColor="#fff6e2" stopOpacity="0.8" />
            <stop offset="1" stopColor="#fff6e2" stopOpacity="0" />
          </linearGradient>
        ))}
      </defs>

      <rect width={W} height={L} fill={print ? "#fff" : `url(#${uid}floor)`} />
      <g clipPath={`url(#${uid}room)`}>
        {print ? null : (
          <>
            {plan.openings.filter((one) => one.kind === "window" && !shaded(one)).map((window) => <Sunlight key={window.id} plan={plan} window={window} fill={`url(#${uid}sun${window.wall})`} />)}
            {/* The far and the left wall stand between the light and the floor. */}
            <path d={`M0 0H${W}V110H110V${L}H0z`} fill="#2a2016" opacity="0.16" />
          </>
        )}
        {plan.openings.filter(({ kind }) => kind === "door").map((door) => <DoorSwing key={door.id} plan={plan} door={door} u={u} print={print} />)}
      </g>

      {order.map((body) => {
        const { rect, item, id } = body;
        const on = id === selected;
        const state = wrong.get(id);
        const handlers = interactive
          ? {
              role: "button",
              tabIndex: 0,
              "aria-pressed": on,
              "aria-label": t.xona.stage.body(number.get(id)!, body.name, `${rect.w} × ${rect.h} mm`),
              "data-body": id,
              onPointerDown: (event: PointerEvent<SVGGElement>) => onBodyDown?.(event, id),
              onKeyDown: (event: KeyboardEvent<SVGGElement>) => onBodyKey?.(event, id),
              onFocus: () => onBodyFocus?.(id),
              className: "cursor-grab touch-none outline-none active:cursor-grabbing",
            }
          : {};
        return (
          <g key={id} {...handlers}>
            {print ? null : <path d={shadowPath(rect, shadowOf(body), way)} fill="#2a2016" opacity="0.28" clipPath={`url(#${uid}room)`} />}
            {item ? (
              <g transform={frameOf(rect, item.turn)}>
                <FromAbove item={item} uid={uid} print={print} u={u} />
              </g>
            ) : (
              <rect x={rect.x} y={rect.y} width={rect.w} height={rect.h} rx={2 * u} fill={`url(#${uid}own)`} stroke={INK} strokeOpacity="0.55" strokeWidth={1.2 * u} strokeDasharray={`${7 * u} ${4 * u}`} />
            )}
            <rect
              x={rect.x}
              y={rect.y}
              width={rect.w}
              height={rect.h}
              fill="transparent"
              stroke={state === "error" && !small ? RED : INK}
              strokeWidth={(on ? 3.5 : state === "error" && !small ? 3 : print ? 1.6 : small ? 0.8 : 1.2) * u}
            />
            {interactive ? (
              <rect
                x={rect.x - 5 * u}
                y={rect.y - 5 * u}
                width={rect.w + 10 * u}
                height={rect.h + 10 * u}
                rx={5 * u}
                fill="none"
                stroke={INK}
                strokeWidth={2 * u}
                className="opacity-0 [[role=button]:focus-visible>&]:opacity-100"
              />
            ) : null}
          </g>
        );
      })}

      <Walls plan={plan} wall={wall} u={u} print={print} />

      <g pointerEvents="none">
        {small ? null : problems.map((problem, i) => (problem.area ? <Wrong key={i} area={problem.area} fill={`url(#${uid}${problem.level === "warning" ? "tight" : "wrong"})`} u={u} soft={problem.level === "warning"} tight={problem.code === "passage" ? problem.has : undefined} /> : null))}
        {lines.map(({ axis, at }) => (
          <path key={`${axis}${at}`} d={axis === "x" ? `M${at} 0V${L}` : `M0 ${at}H${W}`} stroke={BLUE} strokeWidth={1.4 * u} strokeDasharray={`${5 * u} ${4 * u}`} />
        ))}
        {small ? bodies.map((body) => <Name key={body.id} body={body} u={u} />) : (
          <>
            {bodies.map((body) => (
              <Label key={body.id} body={body} n={number.get(body.id)!} u={u} print={print} words={!print} />
            ))}
            {chosen && !print ? <Gaps plan={plan} body={chosen} u={u} /> : null}
          </>
        )}
      </g>
    </g>
  );
}

/** Eighteen boards, the same size as in the 3D room. */
const Planks = memo(function Planks() {
  const w = 1600 / 9;
  return (
    <>
      <rect width="1600" height="3200" fill={floor.color} />
      <image href="/textures/ldsp-oak.webp" width="1600" height="3200" preserveAspectRatio="none" opacity="0.28" />
      {Array.from({ length: 9 }, (_, c) => {
        const cut = Math.round(hash01(`c${c}`) * 1500);
        return [-1600, 0, 1600].map((dy) => {
          const y = cut + dy;
          const tone = hash01(`${c}`, ((dy + 3200) % 3200) + 1);
          return (
            <g key={`${c}${dy}`}>
              <rect x={c * w} y={y} width={w} height={1600} fill={tone < 0.5 ? "#fff3dc" : "#5b3b1e"} opacity={tone < 0.5 ? 0.1 + 0.34 * (0.5 - tone) : 0.05 + 0.2 * (tone - 0.5)} />
              <path d={`M${c * w} ${y}v1600M${c * w} ${y}h${w}`} stroke={floor.dark} strokeOpacity="0.55" strokeWidth="5" />
            </g>
          );
        });
      })}
      <rect width="1600" height="3200" fill="#fbf5ea" opacity="0.3" />
    </>
  );
});

/** What the window lights on the floor, almost two metres deep and a little aside. */
function Sunlight({ plan, window: { wall, offset, width }, fill }: { plan: Plan; window: Opening; fill: string }) {
  const half = width / 2;
  // To the right or down in the plan, whichever way the wall is measured.
  const middle = wall < 2 ? 1 : -1;
  const pane = (from: number, to: number) => {
    const points = [[from, 0], [to, 0], [to + middle * 420, 1700], [from + middle * 420, 1700]] as const;
    const at = points.map(([x, y]) => fromFront(roomRect(plan), turnOf(wall), { x, y, w: 0, h: 0 }));
    return `M${at.map(({ x, y }) => `${x} ${y}`).join("L")}z`;
  };
  return (
    <g fill={fill}>
      <path d={pane(offset + 50, offset + half - 25)} />
      <path d={pane(offset + half + 25, offset + width - 50)} />
    </g>
  );
}

function DoorSwing({ plan, door, u, print }: { plan: Plan; door: Opening; u: number; print: boolean }) {
  if (swingOf(door) === "out") return null;
  const { hinge, open, shut, sweep } = doorEnds(plan, door);
  return (
    <g>
      <path d={`M${hinge.x} ${hinge.y}L${open.x} ${open.y}A${door.width} ${door.width} 0 0 ${sweep} ${shut.x} ${shut.y}z`} fill={print ? "none" : "#fff"} fillOpacity="0.32" />
      <path d={`M${open.x} ${open.y}A${door.width} ${door.width} 0 0 ${sweep} ${shut.x} ${shut.y}`} fill="none" stroke={INK} strokeOpacity="0.7" strokeWidth={1.2 * u} strokeDasharray={`${5 * u} ${4 * u}`} />
      <path d={`M${hinge.x} ${hinge.y}L${open.x} ${open.y}`} stroke={INK} strokeWidth={Math.max(40, 3 * u)} />
    </g>
  );
}

function Walls({ plan, wall, u, print }: { plan: Plan; wall: number; u: number; print: boolean }) {
  const { width: W, length: L } = plan;
  return (
    <g>
      <path d={`M${-wall} ${-wall}H${W + wall}V${L + wall}H${-wall}zM0 0V${L}H${W}V0z`} fill={print ? "#3a3d41" : INK} />
      {plan.openings.map((opening) => {
        const r = alongWall(plan, opening.wall, opening.offset, opening.width, -wall);
        // `alongWall` measures into the room, the wall lies the other way.
        const gap = { x: Math.min(r.x, r.x + r.w), y: Math.min(r.y, r.y + r.h), w: Math.abs(r.w), h: Math.abs(r.h) };
        const flat = opening.wall % 2 === 0;
        const middle = flat ? gap.y + gap.h / 2 : gap.x + gap.w / 2;
        return (
          <g key={opening.id}>
            <rect x={gap.x} y={gap.y} width={gap.w} height={gap.h} fill={print ? "#fff" : PAPER} />
            {opening.kind === "window" ? (
              <>
                <rect x={gap.x} y={gap.y} width={gap.w} height={gap.h} fill={print ? "#fff" : "#dcebf3"} stroke={INK} strokeWidth={1.4 * u} />
                <path d={flat ? `M${gap.x} ${middle}H${right(gap)}` : `M${middle} ${gap.y}V${bottom(gap)}`} stroke={INK} strokeWidth={1.4 * u} />
              </>
            ) : swingOf(opening) === "out" ? (
              <path d={flat ? `M${gap.x} ${middle}H${right(gap)}` : `M${middle} ${gap.y}V${bottom(gap)}`} stroke={INK} strokeWidth={Math.max(40, 3 * u)} />
            ) : null}
          </g>
        );
      })}
    </g>
  );
}

/** Thin problems, like one centimetre of overlap, still have to be seen. */
function Wrong({ area, fill, u, soft, tight = 0 }: { area: Rect; fill: string; u: number; soft: boolean; /** Width of the passage, mm. */ tight?: number }) {
  const least = 12 * u;
  const w = Math.max(area.w, least);
  const h = Math.max(area.h, least);
  const x = area.x - (w - area.w) / 2;
  const y = area.y - (h - area.h) / 2;
  const across = Math.abs(area.w - tight) < Math.abs(area.h - tight);
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill={PAPER} fillOpacity="0.55" />
      <rect x={x} y={y} width={w} height={h} fill={fill} fillOpacity={soft ? 0.7 : 1} stroke={soft ? CLAY : RED} strokeWidth={1.6 * u} />
      {tight > 0 ? across ? <Dimension chip axis="x" at={area.y + area.h * 0.7} from={area.x} to={right(area)} u={u} value={tight} /> : <Dimension chip axis="y" at={area.x + area.w * 0.7} from={area.y} to={bottom(area)} u={u} value={tight} /> : null}
    </g>
  );
}

/** The name along a piece or, on a narrow one, up its side. Nothing where it would not fit. `badge`: px kept for the number above it. */
function Name({ body: { name, rect }, u, badge = 0 }: { body: Body; u: number; badge?: number }) {
  const long = name.length * 6.6;
  const [w, h] = [rect.w / u, rect.h / u];
  const lies = w > long + 4 && h > 20 + badge;
  if (!lies && !(w > 20 && h > long + 6 + badge)) return null;
  const x = rect.x + rect.w / 2;
  const y = rect.y + rect.h / 2 + (badge / 2) * u;
  return (
    <g transform={`translate(${x} ${y})${lies ? "" : " rotate(-90)"}`}>
      <rect x={(-long / 2 - 4) * u} y={-10 * u} width={(long + 8) * u} height={20 * u} rx={3 * u} fill="#fff" fillOpacity="0.92" />
      <text dy="0.355em" textAnchor="middle" fontFamily="var(--font-sans)" fontSize={14 * u} fontWeight="600" fill={INK}>
        {name}
      </text>
    </g>
  );
}

function Label({ body, n, u, print, words }: { body: Body; n: number; u: number; print: boolean; words: boolean }) {
  const { rect, name } = body;
  const r = (print ? 10 : 13) * u;
  const [w, h] = [rect.w / u, rect.h / u];
  const long = name.length * 6.6;
  const lies = w > long + 6 && h > 50;
  const stands = !lies && w > 20 && h > long + 36;
  const x = rect.x + rect.w / 2;
  const y = rect.y + rect.h / 2 - (words ? (lies ? 12 : stands ? long / 2 + 3 : 0) : 0) * u;
  return (
    <g textAnchor="middle" fontFamily="var(--font-sans)">
      {words && (lies || stands) ? <Name body={body} u={u} badge={30} /> : null}
      <circle cx={x} cy={y} r={r} fill={BLUE} stroke="#fff" strokeWidth={1.8 * u} />
      <text x={x} y={y} dy="0.355em" fontSize={(print ? 12 : 15) * u} fontWeight="700" fill="#fff">
        {n}
      </text>
    </g>
  );
}

/** What is free in front of every piece, for the sheet that a maker takes to the room. */
export function Fronts({ plan, u }: { plan: Plan; u: number }) {
  const bodies = bodiesOf(plan);
  return bodies.map(({ id, item, rect }) => {
    if (!item) return null;
    const gaps = gapsOf(plan, id);
    const side = (["down", "left", "up", "right"] as const)[item.turn / 90]!;
    const value = gaps[side];
    if (value < 100) return null;
    const flat = side === "left" || side === "right";
    // Off the middle, where the number of the piece behind it may stand, and where the line meets what it measures to.
    const start = flat ? rect.y : rect.x;
    const length = flat ? rect.h : rect.w;
    const end = side === "down" ? bottom(rect) + value : side === "up" ? rect.y - value : side === "left" ? rect.x - value : right(rect) + value;
    const meets = (at: number) =>
      end <= 0 || end >= (flat ? plan.width : plan.length) ||
      bodies.some(({ id: other, rect: r }) => other !== id && (flat ? r.y < at && bottom(r) > at && (r.x === end || right(r) === end) : r.x < at && right(r) > at && (r.y === end || bottom(r) === end)));
    const at = [0.3, 0.7, 0.5, 0.15, 0.85, 0.05, 0.95].map((share) => start + length * share).find(meets) ?? start + length * 0.3;
    const [from, to] = side === "down" ? [bottom(rect), bottom(rect) + value] : side === "up" ? [rect.y - value, rect.y] : side === "left" ? [rect.x - value, rect.x] : [right(rect), right(rect) + value];
    return <Dimension key={id} chip axis={flat ? "x" : "y"} at={at} from={from} to={to} u={u} value={value} />;
  });
}

/** A line with ticks at both ends and its length on it. */
export function Dimension({ from, to, at, axis, u, value, chip = false, side = -1, small = false, aside = 0 }: { from: number; to: number; at: number; axis: "x" | "y"; u: number; value: number; chip?: boolean; side?: 1 | -1; small?: boolean; /** The number moves along the line, px. */ aside?: number }) {
  const tick = 5 * u;
  const middle = (from + to) / 2;
  const [x, y] = axis === "x" ? [middle, at] : [at, middle];
  const text = String(value);
  const size = (small ? 17 : chip ? 19 : 22) * u;
  const path = axis === "x" ? `M${from} ${at}H${to}M${from} ${at - tick}V${at + tick}M${to} ${at - tick}V${at + tick}` : `M${at} ${from}V${to}M${at - tick} ${from}H${at + tick}M${at - tick} ${to}H${at + tick}`;
  // A short gap has its number beside the line.
  const beside = chip && Math.abs(to - from) < (axis === "x" ? text.length * 9 + 14 : 24) * u;
  const tx = x + (beside && axis === "y" ? (text.length * 4.5 + 10) * u : 0);
  const ty = y - (beside && axis === "x" ? 18 * u : 0);
  return (
    <g>
      <path d={path} stroke={BLUE} strokeWidth={1.5 * u} fill="none" />
      {chip ? <rect x={tx - (text.length * 4.5 + 5) * u} y={ty - 11 * u} width={(text.length * 9 + 10) * u} height={22 * u} rx={4 * u} fill="#fff" /> : null}
      <text
        transform={chip ? `translate(${tx} ${ty})` : axis === "x" ? `translate(${x + aside * u} ${y + side * (small ? 10 : 14) * u})` : `translate(${x + side * (small ? 10 : 14) * u} ${y + aside * u}) rotate(-90)`}
        dy="0.355em"
        textAnchor="middle"
        fontSize={size}
        fontWeight="700"
        fill={BLUE}
        fontFamily="var(--font-display)"
      >
        {text}
      </text>
    </g>
  );
}

/** Free space on the four sides of the chosen piece. */
function Gaps({ plan, body: { id, rect }, u }: { plan: Plan; body: Body; u: number }) {
  const gaps = gapsOf(plan, id);
  const x = rect.x + rect.w / 2;
  const y = rect.y + rect.h / 2;
  const list: ReactNode[] = [];
  if (gaps.up > 0) list.push(<Dimension key="up" chip axis="y" at={x} from={rect.y - gaps.up} to={rect.y} u={u} value={gaps.up} />);
  if (gaps.down > 0) list.push(<Dimension key="down" chip axis="y" at={x} from={bottom(rect)} to={bottom(rect) + gaps.down} u={u} value={gaps.down} />);
  if (gaps.left > 0) list.push(<Dimension key="left" chip axis="x" at={y} from={rect.x - gaps.left} to={rect.x} u={u} value={gaps.left} />);
  if (gaps.right > 0) list.push(<Dimension key="right" chip axis="x" at={y} from={right(rect)} to={right(rect) + gaps.right} u={u} value={gaps.right} />);
  return <g>{list}</g>;
}

/** Middle of the longest stretch of a wall without a door or a window, along the wall in the plan. */
function solidMiddle(plan: Plan, wall: number): number {
  const length = wallLength(plan, wall);
  const holes = plan.openings.filter((one) => one.wall === wall).sort((a, b) => a.offset - b.offset);
  const starts = [0, ...holes.map(({ offset, width }) => offset + width)];
  const ends = [...holes.map(({ offset }) => offset), length];
  const best = starts.map((from, i) => ({ from, to: ends[i]! })).reduce((a, b) => (b.to - b.from > a.to - a.from ? b : a));
  const middle = (best.from + best.to) / 2;
  return wall === 2 || wall === 3 ? length - middle : middle;
}

/** Size of the room along two sides and the letters of the walls. */
export function RoomLines({ plan, u, near, letter, dark = false }: { plan: Plan; u: number; /** Distance of the lines and the letters from the inside of the wall, px. */ near: number; letter: number; /** The letters stand in circles of their own, for thin walls on paper. */ dark?: boolean }) {
  const { width: W, length: L } = plan;
  const out = [-letter * u, W + letter * u, L + letter * u, -letter * u] as const;
  const places = out.map((at, wall) => (wall % 2 === 0 ? [solidMiddle(plan, wall), at] : [at, solidMiddle(plan, wall)]) as [number, number]);
  return (
    <g pointerEvents="none">
      <Dimension axis="x" at={L + near * u} from={0} to={W} u={u} value={W} side={1} />
      <Dimension axis="y" at={-near * u} from={0} to={L} u={u} value={L} />
      {places.map(([x, y], i) => (
        <g key={i}>
          {dark ? <circle cx={x} cy={y} r={8.5 * u} fill="#fff" stroke={INK} strokeWidth={1.5 * u} /> : null}
          <text x={x} y={y} dy="0.355em" textAnchor="middle" fontSize={(dark ? 11 : 13) * u} fontWeight="700" fill={dark ? INK : "#fff"}>
            {t.xona.walls[i]}
          </text>
        </g>
      ))}
    </g>
  );
}
