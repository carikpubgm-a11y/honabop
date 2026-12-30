"use client";

import { Fragment, memo, useId, useMemo, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { hash01 } from "@/features/viewer3d/boards";
import { piecesOf, type Piece } from "@/features/viewer3d/pieces";
import { handleBars } from "@/features/viewer3d/room-furniture-handles";
import { ROOM_LOOKS } from "@/features/viewer3d/room-styles";
import { MATERIALS, kindOf, type Finish, type MaterialId } from "@/lib/contracts";
import { appliancesOf } from "@/lib/engine";
import { formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";
import type { Opening, Plan, PlanItem } from "@/lib/projects";
import { alongWall, blanketOf, bodiesOf, bottom, builtOf, doorEnds, extentOf, fromFront, hits, isBed, itemRect, pillowsOf, sofaOf, right, roomRect, swingOf, turnOf, wallLength, type Body, type Rect } from "./logic/geometry";
import type { Problem } from "./logic/issues";
import { doorSides, gapsOf, type Gaps } from "./logic/place";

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
      {bars.map(({ partId, box }) => {
        // A bar is thin: on the screen it is never less than a line.
        const wide = print ? box.w : Math.max(box.w, 4 * u);
        return <rect key={partId} x={box.x - (wide - box.w) / 2} y={box.z} width={wide} height={box.d} fill={print ? "#fff" : "#2b2e32"} stroke={print ? "#4a443c" : "none"} strokeWidth={0.7 * u} />;
      })}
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
        return <rect key={piece.part.id} x={piece.part.x} y={piece.part.z + piece.part.d - deep} width={piece.part.w} height={deep} fill={fill(piece)} stroke="#4a443c" strokeOpacity="0.75" strokeWidth={0.8 * u} />;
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

type Thing = Pick<Body, "item" | "name" | "high" | "rect">;
export const isKnown = (plan: Plan, body: Thing) => isBed(body) || sofaOf(plan, body) !== null;
/** A bed or a sofa of the customer's own. Only its size is known, so it has no colour of its own. */
export function Known({ plan, body, print = false, u }: { plan: Plan; body: Thing; print?: boolean; u: number }) {
  const { rect } = body;
  const sofa = sofaOf(plan, body);
  const blanket = sofa ? null : blanketOf(plan, rect);
  const soft = (r: Rect, color: string, round: number) => <rect key={`${r.x} ${r.y} ${r.w} ${r.h}`} x={r.x} y={r.y} width={r.w} height={r.h} rx={round} fill={print ? "#fff" : color} />;
  return (
    <g stroke={INK} strokeOpacity={print ? 0.6 : 0.3} strokeWidth={1.1 * u}>
      {soft(rect, "#cfc8b9", 0)}
      {sofa ? (
        <>
          {sofa.cushions.map((r) => soft(r, "#ece6d9", 50))}
          {sofa.arms.map((r) => soft(r, "#dbd4c5", 50))}
          {soft(sofa.back, "#d3ccbc", 50)}
        </>
      ) : (
        <>
          {soft({ x: rect.x + 45, y: rect.y + 45, w: rect.w - 90, h: rect.h - 90 }, "#f1ede3", 60)}
          {pillowsOf(plan, rect).map((r) => soft(r, "#fffdf8", 70))}
          {blanket ? (
            <>
              {soft({ x: blanket.cover.x + 12, y: blanket.cover.y + 12, w: blanket.cover.w - 24, h: blanket.cover.h - 24 }, "#d9cfbb", 50)}
              {soft({ x: blanket.fold.x + 12, y: blanket.fold.y + 12, w: blanket.fold.w - 24, h: blanket.fold.h - 24 }, "#f3ecdd", 40)}
            </>
          ) : null}
        </>
      )}
    </g>
  );
}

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
  /** Size of the names in a small picture. */
  words?: number;
  /** Lines a dragged piece holds on to. */
  lines?: { axis: "x" | "y"; at: number }[];
}

export const WALL_PX = 16;
export const wallOf = (u: number) => Math.max(90, WALL_PX * u);

/**
 * The room from above in millimetres. Everything that is not a thing of the
 * room (words, lines, numbers) keeps its size on the screen through `u`.
 */
export function Drawing({ plan, u, mode = "screen", problems = [], selected = null, words = 1, lines = [], onBodyDown, onBodyKey, onBodyFocus }: DrawingProps) {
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
  /** Behind something as high as the sill and as wide as half of the window no light reaches the floor. */
  const shaded = (window: Opening) => {
    const zone = alongWall(plan, window.wall, window.offset, window.width, 400);
    const flat = window.wall % 2 === 0;
    return bodies.some(({ rect, high }) => {
      if (high <= window.sill) return false;
      const [w, h] = [Math.min(right(rect), right(zone)) - Math.max(rect.x, zone.x), Math.min(bottom(rect), bottom(zone)) - Math.max(rect.y, zone.y)];
      return w > 0 && h > 0 && (flat ? w : h) > window.width / 2;
    });
  };

  // It falls over a bed as well as over the floor, but not on what stands higher than the sill.
  const windows = print ? [] : plan.openings.filter((one) => one.kind === "window" && !shaded(one));
  const sill = Math.min(...windows.map((one) => one.sill));
  const low = order.filter(({ high }) => high <= sill).length;
  const sunlight = (
    <g clipPath={`url(#${uid}room)`} pointerEvents="none">
      {windows.map((window) => (
        <g key={window.id} filter={`url(#${uid}soft)`}>
          <Sunlight plan={plan} window={window} fill={`url(#${uid}sun${window.wall})`} />
        </g>
      ))}
    </g>
  );
  const marks = new Map(small || print ? [] : problems.flatMap((problem) => (problem.code === "overlap" && problem.area ? [[problem, overlapMark(plan, bodies, problem.area, problem.has ?? 0, problem.bodies, u)] as const] : [])));
  const beside = print ? null : namesBeside(plan, bodies, problems, words * u, small ? 0 : BADGE, [...(chosen ? gapLines(plan, chosen, u) : []), ...marks.values()].flatMap((one) => ("box" in one ? one.box : one)));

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
        <filter id={`${uid}soft`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="26" />
        </filter>
        <clipPath id={`${uid}room`}>
          <rect width={W} height={L} />
        </clipPath>
        {/* From each wall into the room, and gone before it ends. */}
        {[[0, 0, 0, 1], [1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0]].map(([x1, y1, x2, y2], i) => (
          <linearGradient key={i} id={`${uid}sun${i}`} x1={x1} y1={y1} x2={x2} y2={y2}>
            <stop offset="0" stopColor="#fff6e2" stopOpacity="0.66" />
            <stop offset="1" stopColor="#fff6e2" stopOpacity="0" />
          </linearGradient>
        ))}
      </defs>

      <rect width={W} height={L} fill={print ? "#fff" : `url(#${uid}floor)`} />
      <g clipPath={`url(#${uid}room)`}>
        {print ? null : (
          <>
            {/* The far and the left wall stand between the light and the floor. */}
            <path d={`M0 0H${W}V110H110V${L}H0z`} fill="#2a2016" opacity="0.16" />
          </>
        )}
        {plan.openings.filter(({ kind }) => kind === "door").map((door) => <DoorSwing key={door.id} plan={plan} door={door} u={u} print={print} />)}
      </g>

      {order.map((body, i) => {
        const { rect, item, id } = body;
        const on = id === selected;
        const state = wrong.get(id);
        const handlers = interactive
          ? {
              role: "button",
              tabIndex: 0,
              "aria-pressed": on,
              "aria-label": t.xona.stage.body(number.get(id)!, body.name, `${formatNumber(rect.w)} × ${formatNumber(rect.h)} mm`),
              "data-body": id,
              onPointerDown: (event: PointerEvent<SVGGElement>) => onBodyDown?.(event, id),
              onKeyDown: (event: KeyboardEvent<SVGGElement>) => onBodyKey?.(event, id),
              onFocus: () => onBodyFocus?.(id),
              className: "cursor-grab touch-none outline-none active:cursor-grabbing",
            }
          : {};
        return (
          <Fragment key={id}>
          {i === low ? sunlight : null}
          <g {...handlers}>
            {print ? null : (
              <g clipPath={`url(#${uid}room)`}>
                <path d={shadowPath(rect, shadowOf(body), way)} fill="#2a2016" opacity="0.36" filter={`url(#${uid}soft)`} />
              </g>
            )}
            {item ? (
              <g transform={frameOf(rect, item.turn)}>
                <FromAbove item={item} uid={uid} print={print} u={u} />
              </g>
            ) : isKnown(plan, body) ? (
              <Known plan={plan} body={body} print={print} u={u} />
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
              strokeWidth={(state === "error" && !small ? 3 : print ? 1.6 : small ? 0.8 : 1.2) * u}
            />
            {/* What is not being moved steps back. */}
            {chosen && !on && !print ? <rect x={rect.x} y={rect.y} width={rect.w} height={rect.h} fill="#e9dfcd" opacity="0.5" /> : null}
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
          </Fragment>
        );
      })}
      {low === order.length ? sunlight : null}
      {/* Light on the floor does not make a mistake any paler. */}
      {small ? null : order.filter(({ id }) => wrong.get(id) === "error").map(({ id, rect }) => <rect key={id} x={rect.x} y={rect.y} width={rect.w} height={rect.h} fill="none" stroke={RED} strokeWidth={3 * u} pointerEvents="none" />)}

      <Walls plan={plan} wall={wall} u={u} print={print} />
      {/* All of it on the piece itself: right behind it are the walls and their letters. */}
      {chosen && !print ? (
        <g fill="none" pointerEvents="none">
          <rect x={chosen.rect.x + 1.25 * u} y={chosen.rect.y + 1.25 * u} width={chosen.rect.w - 2.5 * u} height={chosen.rect.h - 2.5 * u} stroke="#fff" strokeWidth={2.5 * u} />
          <rect x={chosen.rect.x + 4.5 * u} y={chosen.rect.y + 4.5 * u} width={chosen.rect.w - 9 * u} height={chosen.rect.h - 9 * u} stroke={wrong.get(chosen.id) === "error" ? RED : INK} strokeWidth={4 * u} />
        </g>
      ) : null}

      <g pointerEvents="none">
        {small ? null : problems.map((problem, i) => (problem.area ? <Wrong key={i} plan={plan} area={problem.area} fill={`url(#${uid}${problem.level === "warning" ? "tight" : "wrong"})`} u={u} soft={problem.level === "warning"} mark={marks.get(problem)} tight={problem.code === "passage" || problem.code === "overlap" ? problem.has : undefined} bodies={bodies} /> : null))}
        {lines.map(({ axis, at }) => (
          <path key={`${axis}${at}`} d={axis === "x" ? `M${at} 0V${L}` : `M0 ${at}H${W}`} stroke={BLUE} strokeWidth={1.4 * u} strokeDasharray={`${5 * u} ${4 * u}`} />
        ))}
        {beside?.map(({ id, name, x, y }) => (
          <g key={id} opacity={chosen && id !== chosen.id ? 0.6 : 1}>
            <Plate name={name} x={x} y={y} u={words * u} />
          </g>
        ))}
        {small ? bodies.map((body) => <Name key={body.id} body={body} u={words * u} />) : (
          <>
            {bodies.map((body) => (
              <g key={body.id} opacity={chosen && body !== chosen && !print ? 0.6 : 1}>
                <Label body={body} n={number.get(body.id)!} u={u} print={print} words={!print} />
              </g>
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

interface Mark {
  at: number;
  /** What the line and its number take. */
  box: Rect;
}
/** Free floor beside both pieces for the measure of their overlap, or its own edge if there is none. */
function overlapMark(plan: Plan, bodies: Body[], area: Rect, tight: number, ids: string[], u: number): Mark {
  const both = bodies.filter(({ id }) => ids.includes(id)).map(({ rect }) => rect);
  const across = Math.abs(area.w - tight) < Math.abs(area.h - tight);
  const [x0, x1] = [Math.min(...both.map(({ x }) => x)), Math.max(...both.map(right))];
  const [y0, y1] = [Math.min(...both.map(({ y }) => y)), Math.max(...both.map(bottom))];
  const doors = plan.openings.filter(({ kind }) => kind === "door").map((door) => alongWall(plan, door.wall, door.offset, door.width, swingOf(door) === "out" ? 0 : door.width));
  const taken = [...bodies.filter(({ id }) => !ids.includes(id)).map(({ rect }) => rect), ...doors];
  const boxAt = (at: number): Rect => (across ? { x: area.x + area.w / 2 - 26 * u, y: at - 14 * u, w: 52 * u, h: 28 * u } : { x: at - 24 * u, y: area.y - 4 * u, w: 48 * u, h: area.h + 8 * u });
  const [low, high, away] = across ? [y0, y1, 22 * u] : [x0, x1, 30 * u];
  const spot = [high + away, low - away].find((at) => {
    const box = boxAt(at);
    return box.x > 0 && box.y > 0 && right(box) < plan.width && bottom(box) < plan.length + 6 * u && !taken.some((other) => hits(other, box));
  });
  const at = spot ?? (across ? bottom(area) : right(area)) + 14 * u;
  return { at, box: boxAt(at) };
}

/** Thin problems, like one centimetre of overlap, still have to be seen. */
function Wrong({ area, fill, u, soft, bodies, mark, plan, tight = 0 }: { plan: Plan; area: Rect; /** The number stands next to the pieces and not on them. */ mark?: Mark; fill: string; u: number; soft: boolean; bodies: Body[]; /** Width of the passage or of the overlap, mm. */ tight?: number }) {
  const least = 12 * u;
  const w = Math.max(area.w, least);
  const h = Math.max(area.h, least);
  const x = area.x - (w - area.w) / 2;
  const y = area.y - (h - area.h) / 2;
  const across = Math.abs(area.w - tight) < Math.abs(area.h - tight);
  // Not over the number and the name in the middle of a piece next to it.
  const [start, length] = across ? [area.y, area.h] : [area.x, area.w];
  const words = bodies
    .map(({ rect }) => ({ x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 }))
    .filter(({ x: cx, y: cy }) => (across ? cx > area.x - 60 * u && cx < right(area) + 60 * u : cy > area.y - 20 * u && cy < bottom(area) + 20 * u))
    .map(({ x: cx, y: cy }) => (across ? cy : cx));
  const free = (at: number) => words.every((middle) => Math.abs(at - (across ? 12 * u : 0) - middle) > 35 * u);
  const inside = [0.7, 0.3, 0.85, 0.15, 0.95, 0.05].map((share) => start + length * share).find(free) ?? start + length * 0.7;
  const narrow = across && !mark && tight / u < formatNumber(tight).length * 9 + 14;
  const below = bottom(area) - 7 * u;
  if (narrow && plan.length - bottom(area) > 30 * u)
    return (
      <g>
        <rect x={x} y={y} width={w} height={h} fill={PAPER} fillOpacity="0.55" />
        <rect x={x} y={y} width={w} height={h} fill={fill} fillOpacity={soft ? 0.7 : 1} stroke={soft ? CLAY : RED} strokeWidth={1.6 * u} />
        <Dimension chip axis="x" at={below} drop={25} from={area.x} to={right(area)} u={u} value={tight} />
      </g>
    );
  const at = mark?.at ?? inside;
  // Thin lines from the place to its measure.
  const edge = at > start + length ? start + length : at < start ? start : null;
  const leader = edge === null ? "" : across ? `M${area.x} ${edge}V${at}M${right(area)} ${edge}V${at}` : `M${edge} ${area.y}H${at}M${edge} ${bottom(area)}H${at}`;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill={PAPER} fillOpacity="0.55" />
      <rect x={x} y={y} width={w} height={h} fill={fill} fillOpacity={soft ? 0.7 : 1} stroke={soft ? CLAY : RED} strokeWidth={1.6 * u} />
      {leader ? <path d={leader} stroke={BLUE} strokeWidth={u} /> : null}
      {tight > 0 ? across ? <Dimension chip axis="x" at={at} from={area.x} to={right(area)} u={u} value={tight} /> : <Dimension chip axis="y" at={at} from={area.y} to={bottom(area)} u={u} value={tight} /> : null}
    </g>
  );
}

const WIDE = /[mwMWOQ@]/;
const THIN = /[iljtfrI.,:;'\u02BB\u02BC\s()]/;
/** Width of a semibold word of 14 px, px. A little more than it takes, so that its plate is never too short. */
const wordWidth = (word: string) => [...word].reduce((sum, letter) => sum + (WIDE.test(letter) ? 12.4 : THIN.test(letter) ? 5.2 : /[A-Z]/.test(letter) ? 9.8 : 8.4), 0);
const PLATE = { edge: 5, h: 20 };

/** A name on a white plate, its middle at this place. */
function Plate({ name, x, y, u, stands = false }: { name: string; x: number; y: number; u: number; stands?: boolean }) {
  const w = wordWidth(name) + 2 * PLATE.edge;
  return (
    <g transform={`translate(${x} ${y})${stands ? " rotate(-90)" : ""}`} data-name={name}>
      <rect x={(-w / 2) * u} y={(-PLATE.h / 2) * u} width={w * u} height={PLATE.h * u} rx={3 * u} fill="#fff" fillOpacity="0.94" />
      <text dy="0.355em" textAnchor="middle" fontFamily="var(--font-sans)" fontSize={14 * u} fontWeight="600" fill={INK}>
        {name}
      </text>
    </g>
  );
}

/** How a name goes on its piece: along it, up its side, or not at all. `badge`: px kept for the number above it. */
function nameIn({ name, rect }: Body, u: number, badge: number): "lies" | "stands" | null {
  const long = wordWidth(name) + 2 * PLATE.edge;
  const [w, h] = [rect.w / u, rect.h / u];
  // In a small picture a plate as wide as its piece hides it: turned, it leaves something to see.
  if (badge === 0 && w * 0.8 < long && w > PLATE.h + 8 && h * 0.9 > long) return "stands";
  // Nor does it cover more than half of a shallow one.
  if (w > long && h > (badge === 0 ? PLATE.h * 1.75 : PLATE.h + 2 + badge)) return "lies";
  return w > PLATE.h + 2 && h > long + (badge === 0 ? -3 : 2 + badge) ? "stands" : null;
}
const BADGE = 30;

function Name({ body, u, badge = 0 }: { body: Body; u: number; badge?: number }) {
  const way = nameIn(body, u, badge);
  const { name, rect } = body;
  return way ? <Plate name={name} x={rect.x + rect.w / 2} y={rect.y + rect.h / 2 + (badge / 2) * u} u={u} stands={way === "stands"} /> : null;
}

/** Names that do not fit on their pieces stand next to them, on free floor. */
function namesBeside(plan: Plan, bodies: Body[], problems: Problem[], u: number, badge: number, lines: Rect[] = []): { id: string; name: string; x: number; y: number }[] {
  const doors = plan.openings.filter(({ kind }) => kind === "door").map((door) => alongWall(plan, door.wall, door.offset, door.width, swingOf(door) === "out" ? 0 : door.width));
  const taken = [...bodies.map(({ rect }) => rect), ...doors, ...problems.flatMap(({ area }) => area ?? []), ...lines];
  const list: { id: string; name: string; x: number; y: number }[] = [];
  for (const body of bodies) {
    if (nameIn(body, u, badge)) continue;
    const { name, rect } = body;
    const [w, h, away] = [(wordWidth(name) + 2 * PLATE.edge) * u, PLATE.h * u, 9 * u];
    const [x, y] = [rect.x + rect.w / 2, rect.y + rect.h / 2];
    const places = [[right(rect) + away + w / 2, y], [x, rect.y - away - h / 2], [x, bottom(rect) + away + h / 2], [rect.x - away - w / 2, y], [right(rect) + away + w / 2, rect.y + h / 2], [rect.x - away - w / 2, rect.y + h / 2]] as const;
    const found = places
      .map(([cx, cy]) => ({ x: cx - w / 2, y: cy - h / 2, w, h }))
      .find((spot) => spot.x > 0 && spot.y > 0 && right(spot) < plan.width && bottom(spot) < plan.length && !taken.some((other) => hits(other, spot)));
    if (!found) continue;
    taken.push(found);
    list.push({ id: body.id, name, x: found.x + w / 2, y: found.y + h / 2 });
  }
  return list;
}

function Label({ body, n, u, print, words }: { body: Body; n: number; u: number; print: boolean; words: boolean }) {
  const { rect, name } = body;
  const r = (print ? 11 : 13) * u;
  const way = words ? nameIn(body, u, BADGE) : null;
  const x = rect.x + rect.w / 2;
  const y = rect.y + rect.h / 2 - (way === "lies" ? 12 : way === "stands" ? wordWidth(name) / 2 + 4 : 0) * u;
  return (
    <g textAnchor="middle" fontFamily="var(--font-sans)">
      {way ? <Name body={body} u={u} badge={BADGE} /> : null}
      <circle cx={x} cy={y} r={r} fill={BLUE} stroke="#fff" strokeWidth={1.8 * u} />
      <text x={x} y={y} dy="0.355em" fontSize={(print ? 14 : 15) * u} fontWeight="700" fill="#fff">
        {n}
      </text>
    </g>
  );
}

const SIDES = ["up", "right", "down", "left"] as const;
/** What is free in front of every piece and next to a door, and around what has no front, for the sheet that a maker takes to the room. */
export function Fronts({ plan, u }: { plan: Plan; u: number }) {
  const bodies = bodiesOf(plan);
  // The same gap is measured once, from whichever side comes first.
  const said = new Set<string>();
  return bodies.flatMap(({ id, item, rect }) => {
    const gaps = gapsOf(plan, id);
    const sides: readonly (keyof Gaps)[] = item ? [SIDES[(item.turn / 90 + 2) % 4]!, ...doorSides(plan, id)] : SIDES;
    return [...new Set(sides)].flatMap((side) => {
      const value = gaps[side];
      const flat = side === "left" || side === "right";
      const [from, to] = side === "down" ? [bottom(rect), bottom(rect) + value] : side === "up" ? [rect.y - value, rect.y] : side === "left" ? [rect.x - value, rect.x] : [right(rect), right(rect) + value];
      const key = `${flat}${from}${to}`;
      if (value < 100 || said.has(key)) return [];
      said.add(key);
      // Off the middle, where the number of the piece behind it may stand, and where the line meets what it measures to.
      const start = flat ? rect.y : rect.x;
      const length = flat ? rect.h : rect.w;
      const end = side === "down" || side === "right" ? to : from;
      const meets = (at: number) =>
        end <= 0 || end >= (flat ? plan.width : plan.length) ||
        bodies.some(({ id: other, rect: r }) => other !== id && (flat ? r.y < at && bottom(r) > at && (r.x === end || right(r) === end) : r.x < at && right(r) > at && (r.y === end || bottom(r) === end)));
      const at = [0.3, 0.7, 0.5, 0.15, 0.85, 0.05, 0.95].map((share) => start + length * share).find(meets) ?? start + length * 0.5;
      return <Dimension key={`${id}${side}`} chip axis={flat ? "x" : "y"} at={at} from={from} to={to} u={u} value={value} />;
    });
  });
}

/** A line with ticks at both ends and its length on it. */
export function Dimension({ from, to, at, axis, u, value, chip = false, side = -1, small = false, aside = 0, drop = 0 }: { /** The number stands this much under the line, px. */ drop?: number; from: number; to: number; at: number; axis: "x" | "y"; u: number; value: number; chip?: boolean; side?: 1 | -1; small?: boolean; /** The number moves along the line, px. */ aside?: number }) {
  const tick = 5 * u;
  const middle = (from + to) / 2;
  const [x, y] = axis === "x" ? [middle, at] : [at, middle];
  const text = formatNumber(value);
  const size = (small ? 17 : chip ? 19 : 22) * u;
  const path = axis === "x" ? `M${from} ${at}H${to}M${from} ${at - tick}V${at + tick}M${to} ${at - tick}V${at + tick}` : `M${at} ${from}V${to}M${at - tick} ${from}H${at + tick}M${at - tick} ${to}H${at + tick}`;
  // A short gap has its number beside the line.
  const beside = chip && Math.abs(to - from) < (axis === "x" ? text.length * 9 + 14 : 24) * u;
  const tx = x + (beside && axis === "y" ? (text.length * 4.5 + 10) * u : 0);
  const ty = y - (drop ? -drop * u : beside && axis === "x" ? 18 * u : 0);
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

/** Where the lines and the numbers of the free space stand. */
function gapLines(plan: Plan, { id, rect }: Body, u: number): Rect[] {
  const gaps = gapsOf(plan, id);
  const [x, y, half] = [rect.x + rect.w / 2, rect.y + rect.h / 2, 26 * u];
  return [
    { x: x - half, y: rect.y - gaps.up, w: 2 * half, h: gaps.up },
    { x: x - half, y: bottom(rect), w: 2 * half, h: gaps.down },
    { x: rect.x - gaps.left, y: y - half, w: gaps.left, h: 2 * half },
    { x: right(rect), y: y - half, w: gaps.right, h: 2 * half },
  ];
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

/** A place on the longest stretch of a wall without a door or a window, along the wall in the plan. */
function solidAt(plan: Plan, wall: number, share: number): number {
  const length = wallLength(plan, wall);
  const holes = plan.openings.filter((one) => one.wall === wall).sort((a, b) => a.offset - b.offset);
  const starts = [0, ...holes.map(({ offset, width }) => offset + width)];
  const ends = [...holes.map(({ offset }) => offset), length];
  const best = starts.map((from, i) => ({ from, to: ends[i]! })).reduce((a, b) => (b.to - b.from > a.to - a.from ? b : a));
  const at = best.from + (best.to - best.from) * share;
  return wall === 2 || wall === 3 ? length - at : at;
}

/** Size of the room along two sides and the letters of the walls. */
export function RoomLines({ plan, u, near, letter, dark = false }: { plan: Plan; u: number; /** Distance of the lines and the letters from the inside of the wall, px. */ near: number; letter: number; /** The letters stand in circles of their own, for thin walls on paper. */ dark?: boolean }) {
  const { width: W, length: L } = plan;
  // On paper the middle belongs to the number of the chain.
  const share = dark ? 0.25 : 0.5;
  const out = [-letter * u, W + letter * u, L + letter * u, -letter * u] as const;
  const places = out.map((at, wall) => (wall % 2 === 0 ? [solidAt(plan, wall, share), at] : [at, solidAt(plan, wall, share)]) as [number, number]);
  return (
    <g pointerEvents="none">
      <Dimension axis="x" at={L + near * u} from={0} to={W} u={u} value={W} side={1} />
      <Dimension axis="y" at={-near * u} from={0} to={L} u={u} value={L} />
      {places.map(([x, y], i) => (
        <g key={i}>
          {dark ? <circle cx={x} cy={y} r={10.5 * u} fill="#fff" stroke={INK} strokeWidth={1.5 * u} /> : null}
          <text x={x} y={y} dy="0.355em" textAnchor="middle" fontSize={14 * u} fontWeight="700" fill={dark ? INK : "#fff"}>
            {t.xona.walls[i]}
          </text>
        </g>
      ))}
    </g>
  );
}
