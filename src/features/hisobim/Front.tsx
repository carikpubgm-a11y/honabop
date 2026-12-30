"use client";

import { useId, useMemo } from "react";
import { buildOf } from "@/features/konstruktor/logic/edit";
import { FlatFront } from "@/features/viewer3d/room-flat";
import { topOf } from "@/features/viewer3d/room-shape";
import { hash01 } from "@/features/viewer3d/boards";
import { piecesOf } from "@/features/viewer3d/pieces";
import { handleBars } from "@/features/viewer3d/room-furniture-handles";
import { MATERIALS, type Design, type FurnitureBuild, type MaterialId } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { appliancesOf, specForSelection } from "@/lib/engine";

const coveredOf = ({ spec, selection }: Design) => buildOf(specForSelection(spec, selection));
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
export function Front({ design, scale, doors = "closed", className }: { design: Design; scale: string; doors?: Doors; className?: string }) {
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
      <FlatFront build={build} selection={design.selection} doors={open ? "off" : "closed"} />
      <Depth build={build} open={open} />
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

/**
 * What tells one door from the next: each is cut from another place of the board, its left edge
 * catches the light and its right one does not.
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
        <linearGradient id={`${uid}sheen`}>
          <stop offset="0" stopColor="#fff" stopOpacity="0.16" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.55" stopColor="#1d150c" stopOpacity="0" />
          <stop offset="1" stopColor="#1d150c" stopOpacity="0.1" />
        </linearGradient>
        {faces.map(({ part, finish }) =>
          MATERIALS[finish as MaterialId].look === "wood" ? (
            <pattern key={part.id} id={`${uid}${part.id}`} width="620" height="2600" patternUnits="userSpaceOnUse" patternTransform={`translate(${Math.round(hash01(part.id) * 620)} ${Math.round(hash01(`${part.id}y`) * 2600)})`}>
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
            <path d={`M${x + 4} ${y + h}V${y + 4}H${x + w}`} fill="none" stroke="#fff" strokeOpacity="0.34" strokeWidth="8" />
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
        <rect width={build.spec.width} height={H} fill="#fffaf0" opacity="0.45" />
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
