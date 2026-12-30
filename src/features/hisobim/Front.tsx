"use client";

import { useId, useMemo, type ReactNode } from "react";
import { buildOf } from "@/features/konstruktor/logic/edit";
import { FlatFront } from "@/features/viewer3d/room-flat";
import { topOf } from "@/features/viewer3d/room-shape";
import { hash01 } from "@/features/viewer3d/boards";
import { piecesOf } from "@/features/viewer3d/pieces";
import { handleBars } from "@/features/viewer3d/room-furniture-handles";
import { MATERIALS, kindOf, type Design, type FurnitureBuild, type MaterialId } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { appliancesOf, specForSelection } from "@/lib/engine";

/** With its doors, handles and appliances. */
export const coveredOf = ({ spec, selection }: Design) => buildOf(specForSelection(spec, selection));
export const heightOf = (design: Design) => topOf(coveredOf(design));
export const hasDoors = (design: Design) => coveredOf(design).parts.some(({ name }) => name === "door");

/** Without what stands behind closed doors: in the thin gaps between them it would look like dirt. */
function unseen(build: FurnitureBuild): FurnitureBuild {
  const doors = build.parts.filter(({ name }) => name === "door");
  if (doors.length === 0) return build;
  const hidden = (x: number, y: number) => doors.some((door) => x > door.x - 5 && x < door.x + door.w + 5 && y > door.y - 5 && y < door.y + door.h + 5);
  return { ...build, parts: build.parts.filter(({ name, x, y, w, h }) => !((name === "shelf" || name === "rail" || name === "divider") && [0.02, 0.5, 0.98].every((share) => hidden(x + w * share, y + h * share)))) };
}

type Doors = "closed" | "open";

/** The front with one metre as long as `scale`, standing on its bottom edge. */
export function Front({ design, scale, doors = "closed", full = false, className }: { design: Design; scale: string; doors?: Doors; /** With clothes and linen in it, as it will be used. */ full?: boolean; className?: string }) {
  const build = useMemo(() => (doors === "closed" ? unseen(coveredOf(design)) : coveredOf(design)), [design, doors]);
  const top = topOf(build);
  const { width, height } = design.spec;
  const open = doors === "open";
  return (
    <svg
      aria-hidden
      viewBox={`0 ${height - top} ${width} ${top}`}
      className={cx("block overflow-visible", className)}
      style={{ width: `calc(${scale} * ${width / 1000})`, height: `calc(${scale} * ${top / 1000})` }}
    >
      {/* The drawing's own lines are for reading sizes. Here light and shadow tell the boards apart. */}
      <g className="[&_[vector-effect]]:[stroke-opacity:0.3]">
        <FlatFront build={build} selection={design.selection} doors={open ? "off" : "closed"} />
      </g>
      {kindOf(design.spec) === "desk" ? <Knees build={build} /> : null}
      <Depth build={build} open={open} />
      {full && open ? <Things build={build} /> : null}
      <Faces build={build} selection={design.selection} open={open} />
      {appliancesOf(build).filter(({ type }) => type === "screen").map(({ x, y, w, h }) => (
        // Glass, not a hole in the wall.
        <g key={x} transform={`translate(${x} ${height - y - h})`}>
          <path d={`M${w * 0.5} 0H${w * 0.78}L${w * 0.46} ${h}H${w * 0.18}zM${w * 0.84} 0H${w * 0.9}L${w * 0.58} ${h}H${w * 0.52}z`} fill="#fff" opacity="0.07" />
          <rect x="7" y="7" width={w - 14} height={h - 14} fill="none" stroke="#5d646a" strokeWidth="14" />
        </g>
      ))}
    </svg>
  );
}

/** The place for the legs is as deep as the table: it is darker at the top and behind, and one looks at the inner side of the leg. */
function Knees({ build }: { build: FurnitureBuild }) {
  const uid = useId();
  const H = build.spec.height;
  const ups = build.parts.filter(({ name, h }) => (name === "side" || name === "divider") && h > 300).sort((a, b) => a.x - b.x);
  const gaps = ups.slice(1).map((next, i) => ({ x: ups[i]!.x + ups[i]!.w, w: next.x - ups[i]!.x - ups[i]!.w }));
  const drawers = build.parts.filter(({ name }) => name === "drawer-front");
  const free = gaps.filter(({ x, w }) => w > 250 && !drawers.some((one) => one.x < x + w / 2 && one.x + one.w > x + w / 2));
  return (
    <g>
      <defs>
        <linearGradient id={`${uid}knees`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1d150c" stopOpacity="0.42" />
          <stop offset="0.3" stopColor="#1d150c" stopOpacity="0.16" />
          <stop offset="1" stopColor="#1d150c" stopOpacity="0.1" />
        </linearGradient>
      </defs>
      {free.map(({ x, w }) => (
        <g key={x}>
          <rect x={x} y={26} width={w} height={H - 26} fill={`url(#${uid}knees)`} />
          <path d={`M${x} 26L${x + 74} 74V${H - 46}L${x} ${H}z`} fill="#d9d5ca" />
          <path d={`M${x + 74} 74V${H - 46}`} stroke="#2a2016" strokeOpacity="0.35" strokeWidth="4" />
          <path d={`M${x + w} 26L${x + w - 40} 74V${H - 46}L${x + w} ${H}z`} fill="#a39d90" />
        </g>
      ))}
    </g>
  );
}

const CLOTHES = ["#8d968a", "#b9a68c", "#5f6a70", "#c9bfae", "#a5806a", "#dcd6c8", "#77706a"];
/** Clothes on the rails, linen on some of the shelves. */
function Things({ build }: { build: FurnitureBuild }) {
  const H = build.spec.height;
  const solid = build.parts.filter(({ role, name }) => role !== "back" && role !== "metal" && name !== "door" && name !== "rail");
  const flat = solid.filter(({ h, w, name }) => h < 60 && w > 100 && !name.startsWith("drawer"));
  /** The highest board or drawer under this place. */
  const under = (x: number, y: number) => Math.max(0, ...solid.filter((one) => one.x < x && one.x + one.w > x && one.y + one.h <= y).map((one) => one.y + one.h));
  const over = (x: number, y: number) => Math.min(H, ...solid.filter((one) => one.x < x && one.x + one.w > x && one.y >= y).map((one) => one.y));
  const drawers = solid.filter(({ name }) => name === "drawer-front");
  return (
    <g>
      {build.parts.filter(({ name }) => name === "rail").flatMap((rail) => {
        const drop = rail.y - under(rail.x + rail.w / 2, rail.y);
        const top = H - rail.y + 40;
        const list: ReactNode[] = [];
        // Each covers the edge of the one before it, as on a real rail. Similar ones hang together.
        for (let x = rail.x + rail.w * 0.05, i = 0; x < rail.x + rail.w; i++) {
          const [a, b, group] = [hash01(`${rail.id}w${i}`), hash01(`${rail.id}l${i}`), hash01(`${rail.id}g${Math.floor(i / 3)}`)];
          const w = 78 + 60 * a;
          if (x + w > rail.x + rail.w * 0.96) break;
          const long = Math.min(drop - 110, 620 + 560 * group + 120 * b);
          const [neck, low] = [x + w * 0.52, top + long];
          list.push(
            <g key={`${rail.id}${i}`}>
              <path d={`M${neck} ${top + 8}V${top - 30}q0 -26 -16 -22`} fill="none" stroke="#5d5f61" strokeWidth="6" />
              <path
                d={`M${neck - 12} ${top}Q${x + w * 0.2} ${top + 12} ${x} ${top + 66}L${x - 6} ${low - 14}Q${x + w * 0.25} ${low + 12} ${x + w * 0.5} ${low - 4}T${x + w + 6} ${low - 10}L${x + w} ${top + 58}Q${x + w * 0.82} ${top + 10} ${neck + 12} ${top}Q${neck} ${top + 18} ${neck - 12} ${top}z`}
                fill={CLOTHES[(i * 3 + Math.floor(hash01(rail.id) * CLOTHES.length)) % CLOTHES.length]}
                stroke="#2a2016"
                strokeOpacity="0.32"
                strokeWidth="4"
              />
              {/* A sleeve and two folds. */}
              <path d={`M${x + w * 0.3} ${top + 74}Q${x + w * 0.38} ${top + long * 0.32} ${x + w * 0.26} ${top + Math.min(long * 0.62, 520)}`} fill="none" stroke="#2a2016" strokeOpacity="0.26" strokeWidth="5" />
              <path d={`M${x + w * 0.58} ${top + long * 0.42}L${x + w * 0.54} ${low - 16}M${x + w * 0.8} ${top + long * (0.24 + 0.2 * b)}L${x + w * 0.84} ${low - 22}`} stroke="#2a2016" strokeOpacity="0.16" strokeWidth="9" strokeLinecap="round" />
              <path d={`M${x + w * 0.44} ${top + long * 0.3}L${x + w * 0.42} ${low - 26}`} stroke="#fff" strokeOpacity="0.2" strokeWidth="9" strokeLinecap="round" />
            </g>,
          );
          x += w * (0.5 + 0.2 * b);
        }
        return list;
      })}
      {flat.map((board) => {
        const [middle, top] = [board.x + board.w / 2, board.y + board.h];
        const clear = over(middle, top) - top;
        const pick = hash01(`${board.id}s`);
        if (clear < 200 || clear > 700 || pick < 0.25 || drawers.some((one) => middle > one.x && middle < one.x + one.w && one.y < top + clear && one.y + one.h > top)) return null;
        const wide = Math.min(board.w * 0.46, 270);
        const stack = (x: number, n: number, key: string) => {
          let y = H - top;
          return Array.from({ length: n }, (_, i) => {
            const [a, b] = [hash01(`${board.id}${key}${i}`), hash01(`${i}${key}${board.id}`)];
            const h = 34 + 22 * a;
            const w = wide - 46 * b;
            y -= h;
            if (H - top - y > clear * 0.8) return null;
            const left = x + (wide - w) * a;
            return (
              <g key={`${key}${i}`}>
                <rect x={left} y={y} width={w} height={h - 2} rx={h * 0.4} fill={CLOTHES[Math.floor(hash01(`${board.id}${key}c${i}`) * CLOTHES.length)]} stroke="#2a2016" strokeOpacity="0.26" strokeWidth="3" />
                <path d={`M${left + w * 0.05} ${y + h * 0.52}H${left + w * 0.9}`} stroke="#2a2016" strokeOpacity="0.22" strokeWidth="4" strokeLinecap="round" />
              </g>
            );
          });
        };
        const at = (share: number) => board.x + board.w * 0.05 + (board.w * 0.9 - wide) * share;
        // A box with a handle hole on some of them.
        if (pick < 0.36) {
          const [bw, bh] = [Math.min(board.w * (0.55 + pick), 400), Math.min(clear * (0.4 + 0.7 * pick), 230)];
          const x = board.x + (board.w - bw) / 2;
          return (
            <g key={board.id}>
              <rect x={x} y={H - top - bh} width={bw} height={bh} rx="10" fill="#b79c78" stroke="#2a2016" strokeOpacity="0.35" strokeWidth="4" />
              <path d={`M${x} ${H - top - bh * 0.78}H${x + bw}`} stroke="#2a2016" strokeOpacity="0.25" strokeWidth="5" />
              <rect x={x + bw / 2 - 40} y={H - top - bh * 0.56} width="80" height="24" rx="12" fill="#5b4a35" />
            </g>
          );
        }
        return (
          <g key={board.id}>
            {stack(at(pick < 0.7 ? 0.08 : pick < 0.85 ? 0.92 : 0), 3 + Math.floor(pick * 4), "a")}
            {pick > 0.85 ? stack(at(1), 3, "b") : null}
          </g>
        );
      })}
    </g>
  );
}

/**
 * What tells one door from the next: each is cut from another place of the board, its left edge
 * catches the light and there is a dark gap at its right.
 */
function Faces({ build, selection, open }: { build: FurnitureBuild; selection: Design["selection"]; open: boolean }) {
  const uid = useId();
  const H = build.spec.height;
  const closed = !open && build.parts.some(({ name }) => name === "door");
  const faces = piecesOf(build, selection).filter(({ part, finish }) => part.name === (closed ? "door" : "drawer-front") && finish in MATERIALS && !["mirror", "glass"].includes(MATERIALS[finish as MaterialId].look));
  const bars = handleBars(build).filter(({ partId }) => faces.some(({ part }) => part.id === partId));
  return (
    <g>
      <defs>
        {/* One window lights the whole piece: from the upper left to the lower right, over all its doors. */}
        <linearGradient id={`${uid}sheen`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={build.spec.width} y2={H}>
          <stop offset="0" stopColor="#fff" stopOpacity="0.2" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0.02" />
          <stop offset="0.5" stopColor="#1d150c" stopOpacity="0.01" />
          <stop offset="1" stopColor="#1d150c" stopOpacity="0.16" />
        </linearGradient>
        {faces.map(({ part, finish }) =>
          MATERIALS[finish as MaterialId].look === "wood" ? (
            <pattern key={part.id} id={`${uid}${part.id}`} width="620" height="2600" patternUnits="userSpaceOnUse" patternTransform={`translate(${Math.round(part.x - hash01(part.id) * Math.max(0, 620 - part.w))} ${Math.round(H - part.y - part.h - hash01(`${part.id}y`) * Math.max(0, 2600 - part.h))})`}>
              <image href={`/textures/${finish}.webp`} width="620" height="2600" preserveAspectRatio="none" />
            </pattern>
          ) : null,
        )}
      </defs>
      {faces.map(({ part, finish }) => {
        const [x, y, w, h] = [part.x + 3, H - part.y - part.h + 3, part.w - 6, part.h - 6];
        const tone = hash01(`${part.id}t`) - 0.5;
        return (
          <g key={part.id}>
            {MATERIALS[finish as MaterialId].look === "wood" ? <rect x={x} y={y} width={w} height={h} fill={`url(#${uid}${part.id})`} /> : null}
            <rect x={x} y={y} width={w} height={h} fill={tone > 0 ? "#fff" : "#1d150c"} opacity={Math.abs(tone) * 0.1} />
            <rect x={x} y={y} width={w} height={h} fill={`url(#${uid}sheen)`} />
            <path d={`M${x + 4} ${y + h}V${y + 4}H${x + w}`} fill="none" stroke="#fff" strokeOpacity="0.3" strokeWidth="6" />
            {/* The gap to the next one. */}
            <path d={`M${x + w} ${y}V${y + h}H${x}`} fill="none" stroke="#1d150c" strokeOpacity="0.42" strokeWidth="6" />
          </g>
        );
      })}
      {bars.map(({ partId, box }) => <rect key={partId} x={box.x} y={H - box.y - box.h} width={box.w} height={box.h} fill="#34373a" />)}
    </g>
  );
}

/** The inside is lit from the front and the left: brighter at the back wall, darker under each shelf and beside each upright. */
function Depth({ build, open }: { build: FurnitureBuild; open: boolean }) {
  const uid = useId();
  const H = build.spec.height;
  const flat = (part: { x: number; y: number; w: number; h: number }) => ({ x: part.x, y: H - part.y - part.h, width: part.w, height: part.h });
  const backs = build.parts.filter(({ role }) => role === "back");
  const rest = build.parts.filter(({ role, name }) => role !== "back" && !(open && name === "door"));
  const boards = rest.filter(({ role }) => role !== "metal");
  const uprights = boards.filter(({ name }) => name === "side" || name === "divider");
  if (backs.length === 0) return null;
  return (
    <g>
      <defs>
        <mask id={`${uid}back`} maskUnits="userSpaceOnUse" x="0" y="0" width={build.spec.width} height={H}>
          {backs.map((part) => <rect key={part.id} {...flat(part)} fill="#fff" />)}
          {rest.map((part) => <rect key={part.id} {...flat(part)} fill="#000" />)}
          {appliancesOf(build).map(({ type, x, y, w, h }) => <rect key={`${type}${x}`} {...flat({ x, y, w, h })} fill="#000" />)}
        </mask>
        <linearGradient id={`${uid}under`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a2016" stopOpacity="0.42" />
          <stop offset="0.35" stopColor="#2a2016" stopOpacity="0.16" />
          <stop offset="1" stopColor="#2a2016" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${uid}beside`}>
          <stop offset="0" stopColor="#2a2016" stopOpacity="0.3" />
          <stop offset="1" stopColor="#2a2016" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g mask={`url(#${uid}back)`}>
        <rect width={build.spec.width} height={H} fill="#fffcf5" opacity="0.72" />
        {boards.filter(({ name, w, h }) => h < 60 && w > 100 && !name.startsWith("drawer")).map(({ id, x, y, w }) => <rect key={id} x={x} y={H - y} width={w} height="230" fill={`url(#${uid}under)`} />)}
        {uprights.map(({ id, x, y, w, h }) => {
          // Up to the next upright: light does not go through a partition.
          const next = Math.min(...uprights.filter((one) => one.x >= x + w && one.y < y + h && one.y + one.h > y).map((one) => one.x), x + w + 150);
          return <rect key={id} x={x + w} y={H - y - h} width={next - x - w} height={h} fill={`url(#${uid}beside)`} />;
        })}
      </g>
    </g>
  );
}
