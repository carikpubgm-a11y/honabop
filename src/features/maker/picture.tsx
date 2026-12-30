"use client";

import { memo, useId, useMemo, type CSSProperties } from "react";
import { MATERIALS, type FurnitureBuild, type FurnitureSpec, type MaterialId, type TierSelection } from "@/lib/contracts";
import { buildFurniture } from "@/lib/engine";
import { piecesOf } from "@/features/viewer3d/pieces";
import { handleBars } from "@/features/viewer3d/room-furniture-handles";
import { cx } from "@/lib/cx";

/** One picture is 620 mm across and 2600 mm along the grain, as in the 3D view. */
const GRAIN = { across: 620, along: 2600 };
/** Gap between two doors. On a dark finish a dark line disappears, so its edge catches the light. */
const JOINT = { on: { light: "#2c2722", dark: "#0c0e10" }, opacity: { light: 0.55, dark: 1 } };
const isDark = (finish: string) => {
  if (!(finish in MATERIALS)) return false;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(MATERIALS[finish as MaterialId].color.slice(i, i + 2), 16)) as [number, number, number];
  return 0.299 * r + 0.587 * g + 0.114 * b < 96;
};

/** Filled with a gradient. */
const shiny = (finish: string) => finish in MATERIALS && ["mirror", "glass"].includes(MATERIALS[finish as MaterialId].look);

/** A steady pseudo-random number, so that no two doors show the same grain. */
const spread = (id: string) => [...id].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) % 997, 7) / 997;

/**
 * The front of a piece of furniture in millimetres, y down from its top. Every
 * rectangle is a board of the engine: nothing here is drawn by hand.
 */
export const FrontPicture = memo(function FrontPicture({ build, selection, open = false, small = false }: { build: FurnitureBuild; selection: TierSelection; open?: boolean; small?: boolean }) {
  const uid = useId().replaceAll(":", "");
  const { height: H } = build.spec;
  const { pieces, bars, woods } = useMemo(() => {
    const pieces = piecesOf(build, selection)
      .filter(({ part }) => !open || part.name !== "door")
      .sort((a, b) => a.part.z + a.part.d - (b.part.z + b.part.d));
    const shown = new Set(pieces.map(({ part }) => part.id));
    const doors = pieces.filter(({ part }) => part.name === "door").map(({ part }) => part);
    // A handle behind a closed door is not seen.
    const hidden = ({ x, y, z, w, h }: { x: number; y: number; z: number; w: number; h: number }) =>
      doors.some((d) => d.z >= z && d.x < x + w && x < d.x + d.w && d.y < y + h && y < d.y + d.h);
    const bars = handleBars(build).filter(({ partId, box }) => shown.has(partId) && !hidden(box));
    const woods = [...new Set(pieces.map((p) => p.finish))].filter((f): f is MaterialId => f in MATERIALS && MATERIALS[f as MaterialId].look === "wood");
    return { pieces, bars, woods };
  }, [build, selection, open]);
  const front = Math.max(...pieces.map(({ part }) => part.z + part.d));

  const fill = (finish: string, grain: "x" | "y" | "z") => {
    if (!(finish in MATERIALS)) return "#8f9396";
    const { look, color } = MATERIALS[finish as MaterialId];
    if (look === "wood") return `url(#${uid}${finish}${grain === "x" ? "-x" : ""})`;
    return look === "mirror" || look === "glass" ? `url(#${uid}${look})` : color;
  };
  return (
    <g>
      <defs>
        {woods.flatMap((id) =>
          (["", "-x"] as const).map((turn) => (
            <pattern
              key={id + turn}
              id={uid + id + turn}
              width={GRAIN.across}
              height={GRAIN.along}
              patternUnits="userSpaceOnUse"
              patternTransform={turn ? "rotate(90)" : undefined}
            >
              <rect width={GRAIN.across} height={GRAIN.along} fill={MATERIALS[id].color} />
              <image href={`/textures/${id}.webp`} width={GRAIN.across} height={GRAIN.along} preserveAspectRatio="none" />
            </pattern>
          )),
        )}
        <linearGradient id={`${uid}mirror`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f3f6f6" />
          <stop offset="0.42" stopColor="#b4c0c3" />
          <stop offset="0.5" stopColor="#e9eeee" />
          <stop offset="1" stopColor="#8e9ca0" />
        </linearGradient>
        <linearGradient id={`${uid}glass`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#dfe8e9" stopOpacity="0.55" />
          <stop offset="0.5" stopColor="#a9b9bc" stopOpacity="0.3" />
          <stop offset="1" stopColor="#c9d6d8" stopOpacity="0.5" />
        </linearGradient>
        <linearGradient id={`${uid}light`} x1="0" y1="0" x2="1" y2="0.35">
          <stop offset="0" stopColor="#fff" stopOpacity="0.16" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.2" />
        </linearGradient>
      </defs>
      {pieces.map(({ part, finish }, i) => {
        const glass = finish === "glass-alu";
        const inset = glass ? 14 : 0;
        const tone = isDark(finish) ? "dark" : "light";
        const shift = Math.round(spread(part.id) * GRAIN.across);
        // The deeper inside, the less light.
        const dark = Math.min(0.5, ((front - part.z - part.d) / Math.max(1, build.spec.depth)) * 0.42);
        const box = { x: part.x + inset, y: H - part.y - part.h + inset, width: Math.max(1, part.w - 2 * inset), height: Math.max(1, part.h - 2 * inset) };
        return (
          <g key={part.id} clipPath={shiny(finish) ? `url(#${uid}own-${i})` : undefined}>
            {/* Without a clip of its own, some PDF readers (poppler) lose every second mirror in a row. */}
            {shiny(finish) ? (
              <clipPath id={`${uid}own-${i}`}>
                <rect x={part.x - 5} y={H - part.y - part.h - 5} width={part.w + 10} height={part.h + 10} />
              </clipPath>
            ) : null}
            <g transform={`translate(${shift} 0)`}>
              <rect
                {...box}
                x={box.x - shift}
                fill={fill(finish, part.grain)}
                stroke={glass ? MATERIALS["glass-alu"].accent : JOINT.on[tone]}
                strokeWidth={glass ? 28 : small ? 22 : tone === "dark" ? 9 : 5}
                strokeOpacity={glass ? 1 : JOINT.opacity[tone]}
              />
              {tone === "dark" && !small ? <rect x={box.x - shift + 6} y={box.y + 6} width="5" height={Math.max(1, box.height - 12)} fill="#fff" opacity="0.22" /> : null}
            </g>
            {dark > 0.03 ? <rect {...box} fill="#1b140d" fillOpacity={dark} /> : null}
          </g>
        );
      })}
      {bars.map(({ partId, box }) => (
        <g key={partId}>
          {small ? null : <rect x={box.x + 7} y={H - box.y - box.h + 9} width={box.w} height={box.h} rx="4" fill="#000" opacity="0.28" />}
          <rect x={box.x} y={H - box.y - box.h} width={small ? Math.max(box.w, 22) : box.w} height={box.h} rx="4" fill="#26282b" />
        </g>
      ))}
      {/* Light falls on the furniture, not on the wall between its cabinets. */}
      <clipPath id={`${uid}body`}>
        {pieces.map(({ part }) => (
          <rect key={part.id} x={part.x} y={H - part.y - part.h} width={Math.max(1, part.w)} height={Math.max(1, part.h)} />
        ))}
      </clipPath>
      <rect width={build.spec.width} height={H} fill={`url(#${uid}light)`} clipPath={`url(#${uid}body)`} />
    </g>
  );
});

interface FurnitureProps {
  spec: FurnitureSpec;
  selection: TierSelection;
  open?: boolean;
  /** CSS pixels per millimetre. The same number everywhere on one screen: sizes can be compared by eye. */
  scale: number | string;
  /** Empty: decoration next to a text that says the same. */
  label?: string;
  /** Stands on a floor and throws a shadow on the wall. */
  shadow?: "dark" | "light";
  /** Under about 100 px: fewer and thicker lines, or the seams break up. */
  small?: boolean;
  className?: string;
}

/** Furniture as it is, at a scale. An order that today's rules cannot build is a dashed box of its size. */
export function Furniture({ spec, selection, open, scale, label, shadow, small, className }: FurnitureProps) {
  const build = useMemo(() => buildFurniture(spec), [spec]);
  const { width, height } = spec;
  const style = { width: `calc(${scale} * ${width}px)`, height: `calc(${scale} * ${height}px)` } as CSSProperties;
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      style={style}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cx("block shrink-0 overflow-visible", className)}
    >
      {shadow ? (
        <>
          <rect x="60" y="70" width={width} height={height - 70} fill="#000" opacity={shadow === "dark" ? 0.4 : 0.1} style={{ filter: "blur(50px)" }} />
          <ellipse cx={width / 2} cy={height} rx={width * 0.53} ry={shadow === "dark" ? 44 : 26} fill="#000" opacity={shadow === "dark" ? 0.8 : 0.2} style={{ filter: "blur(14px)" }} />
        </>
      ) : null}
      {build.ok ? (
        <FrontPicture build={build} selection={selection} open={open} small={small} />
      ) : (
        <rect x="10" y="10" width={width - 20} height={height - 20} fill="none" stroke="currentColor" strokeWidth="20" strokeDasharray="70 45" />
      )}
    </svg>
  );
}
