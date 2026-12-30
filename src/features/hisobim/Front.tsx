"use client";

import { useId, useMemo } from "react";
import { buildOf } from "@/features/konstruktor/logic/edit";
import { FlatFront } from "@/features/viewer3d/room-flat";
import { topOf } from "@/features/viewer3d/room-shape";
import type { Design, FurnitureBuild } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { appliancesOf, specForSelection } from "@/lib/engine";

const coveredOf = ({ spec, selection }: Design) => buildOf(specForSelection(spec, selection));
export const heightOf = (design: Design) => topOf(coveredOf(design));
export const hasDoors = (design: Design) => coveredOf(design).parts.some(({ name }) => name === "door");

/** How many of the doors are seen: all, none, or about a third of them from the left, so that both the front and the inside show. */
type Doors = "closed" | "open" | "some";

/** The front with one metre as long as `scale`, standing on its bottom edge. */
export function Front({ design, scale, doors = "closed", className }: { design: Design; scale: string; doors?: Doors; className?: string }) {
  const build = useMemo(() => coveredOf(design), [design]);
  const left = useMemo((): FurnitureBuild | null => {
    const all = build.parts.filter(({ name }) => name === "door").sort((a, b) => a.x - b.x);
    if (doors !== "some" || all.length < 2) return null;
    const end = build.spec.width * 0.42;
    const kept = all.filter(({ x, w }, i) => i === 0 || x + w <= end);
    return { ...build, parts: kept, hardwareItems: build.hardwareItems.filter(({ type }) => type === "handle") };
  }, [build, doors]);
  const top = topOf(build);
  const { width, height } = design.spec;
  const open = doors === "open" || left !== null;
  return (
    <svg
      aria-hidden
      viewBox={`0 ${height - top} ${width} ${top}`}
      className={cx("block overflow-visible", className)}
      style={{ width: `calc(${scale} * ${width / 1000})`, height: `calc(${scale} * ${top / 1000})` }}
    >
      <FlatFront build={build} selection={design.selection} doors={open ? "off" : "closed"} />
      <Depth build={build} open={open} />
      {left ? <FlatFront build={left} selection={design.selection} /> : null}
    </svg>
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
        {boards.filter(({ w, h }) => h < 60 && w > 100).map(({ id, x, y, w }) => <rect key={id} x={x} y={H - y} width={w} height="230" fill={`url(#${uid}under)`} />)}
        {boards.filter(({ w, h }) => w < 60 && h > 100).map(({ id, x, y, w, h }) => <rect key={id} x={x + w} y={H - y - h} width="150" height={h} fill={`url(#${uid}beside)`} />)}
      </g>
    </g>
  );
}
