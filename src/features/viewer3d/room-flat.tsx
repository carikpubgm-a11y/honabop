"use client";

import { useEffect, useId, useImperativeHandle, useMemo, useRef, useState, type Ref } from "react";
import { appliancesOf } from "@/lib/engine";
import { MATERIALS, type FurnitureBuild, type MaterialId, type TierSelection } from "@/lib/contracts";
import { hash01 } from "./boards";
import { handleFinish, piecesOf } from "./pieces";
import { handleBars } from "./room-furniture-handles";
import { topOf, type Pad } from "./room-shape";
import type { DoorState, Inset, Projection } from "./room-render";
import type { StageHandle } from "./room-stage";

const JOINT = "#4a443c";

interface FlatFrontProps {
  build: FurnitureBuild;
  selection: TierSelection;
  doors?: DoorState;
}

/** The front of the furniture from the engine's parts, in millimetres with y down from the top. */
export function FlatFront({ build, selection, doors = "closed" }: FlatFrontProps) {
  const uid = useId();
  const { height: H } = build.spec;
  const pieces = useMemo(
    () =>
      piecesOf(build, selection)
        .filter(({ part }) => doors === "closed" || part.name !== "door")
        .sort((a, b) => a.part.z + a.part.d - (b.part.z + b.part.d)),
    [build, selection, doors],
  );
  const shown = new Set(pieces.map(({ part }) => part.id));
  // Handles of drawers behind closed doors are not seen.
  const closed = pieces.some(({ part }) => part.name === "door");
  const covered = new Set(closed ? pieces.filter(({ part }) => part.name === "drawer-front").map(({ part }) => part.id) : []);
  const finishes = new Map(pieces.map(({ part, finish }) => [part.id, finish]));
  const bars = handleBars(build).filter(({ partId }) => shown.has(partId) && !covered.has(partId));
  const woods = [...new Set(pieces.map((p) => p.finish))].filter((f): f is MaterialId => f in MATERIALS && MATERIALS[f as MaterialId].look === "wood");
  const fill = (finish: string) => {
    if (!(finish in MATERIALS)) return "#9da1a3";
    const { look, color } = MATERIALS[finish as MaterialId];
    return look === "wood" ? `url(#${uid}${finish})` : look === "mirror" ? `url(#${uid}mirror)` : color;
  };
  return (
    <g>
      <defs>
        {woods.map((id) => (
          // The picture and its size in the 3D view (`surfaces.ts`, not imported: it brings three along).
          <pattern key={id} id={`${uid}${id}`} width="620" height="2600" patternUnits="userSpaceOnUse">
            <rect width="620" height="2600" fill={MATERIALS[id].color} />
            <image href={`/textures/${id}.webp`} width="620" height="2600" preserveAspectRatio="none" />
          </pattern>
        ))}
        <linearGradient id={`${uid}mirror`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#eef2f2" />
          <stop offset="0.45" stopColor="#bfc9cb" />
          <stop offset="0.55" stopColor="#e6ebeb" />
          <stop offset="1" stopColor="#aab5b8" />
        </linearGradient>
      </defs>
      {/* First, so that the skirting hides the legs behind it. */}
      {build.hardwareItems
        .filter((item) => item.type === "leg")
        .flatMap((item) => item.places.map(({ id, box: b }) => <path key={id} d={`M${b.x + 4} ${H - b.y - b.h}h${b.w - 8}l-6 ${b.h}h${20 - b.w}z`} fill="#34373a" />))}
      {pieces.map(({ part, finish }) => {
        const glass = finish === "glass-alu";
        const edge = glass ? 18 : 0;
        return (
          <rect
            key={part.id}
            x={part.x + edge}
            y={H - part.y - part.h + edge}
            width={Math.max(1, part.w - 2 * edge)}
            height={Math.max(1, part.h - 2 * edge)}
            fill={fill(finish)}
            fillOpacity={glass ? 0.45 : 1}
            stroke={glass ? MATERIALS["glass-alu"].accent : JOINT}
            strokeWidth={glass ? 36 : 1}
            // One pixel at any size: thinner lines come and go in the small pictures.
            vectorEffect={glass ? undefined : "non-scaling-stroke"}
            strokeOpacity={glass ? 1 : 0.6 + 0.1 * hash01(part.id)}
            style={part.role === "back" ? { filter: "brightness(0.8)" } : undefined}
          />
        );
      })}
      {appliancesOf(build).map(({ type, x, y, w, h }) =>
        type === "sink" ? (
          <path key={`${type}${x}`} d={`M${x + w / 2 - 80} ${H - y - h}v-260a60 60 0 0 1 120 0v30`} fill="none" stroke="#8d9296" strokeWidth="22" />
        ) : type === "hob" ? (
          <rect key={`${type}${x}`} x={x} y={H - y - h - 14} width={w} height={14} fill="#25282b" />
        ) : (
          <rect key={`${type}${x}`} x={x} y={H - y - h} width={w} height={h} rx="6" fill={type === "hood" || type === "dishwasher" ? "#c3c6c8" : "#25282b"} stroke={JOINT} strokeWidth="3" />
        ),
      )}
      {bars.map(({ partId, box }) => (
        <rect key={`${partId}h`} x={box.x} y={H - box.y - box.h} width={box.w} height={box.h} fill={handleFinish(finishes.get(partId)) === "metal-light" ? "#a3a7a9" : "#34373a"} />
      ))}
    </g>
  );
}

interface RoomFlatProps extends FlatFrontProps {
  pad: Pad;
  inset: Inset;
  ref: Ref<StageHandle>;
}

/** The stage without 3D. Handles and lines work over it the same way. */
export function RoomFlat({ build, selection, doors, pad, inset, ref }: RoomFlatProps) {
  const svg = useRef<SVGSVGElement>(null);
  const listeners = useRef(new Set<(p: Projection) => void>());
  const [size, setSize] = useState({ width: 0, height: 0 });
  const { width: W, height: H } = build.spec;
  /** Over the height of the desk itself, when something stands on it. */
  const over = topOf(build) - H;
  const place = useMemo((): (Projection & { scale: number; x: number; y: number }) | null => {
    const w = size.width - inset.left - inset.right;
    const h = size.height - inset.top - inset.bottom;
    if (w < 20 || h < 20) return null;
    const head = Math.max(over + pad.top, (pad.tall ?? 0) - H);
    const before = pad.left ?? pad.x;
    const all = H + head + pad.bottom;
    const scale = Math.min(w / (W + before + pad.x), h / all);
    const x = inset.left + (w - (W + before + pad.x) * scale) / 2 + before * scale;
    const y = inset.top + (h - all * scale) / 2 + head * scale;
    return {
      ...size,
      scale,
      x,
      y,
      toScreen: (px, py) => ({ x: x + px * scale, y: y + (H - py) * scale }),
      toPlane: (px, py) => ({ x: (px - x) / scale, y: H - (py - y) / scale }),
    };
  }, [size, inset, pad, W, H, over]);
  const latest = useRef(place);

  useEffect(() => {
    latest.current = place;
    if (place) listeners.current.forEach((listener) => listener(place));
  }, [place]);
  useEffect(() => {
    const element = svg.current;
    if (!element) return;
    const watch = new ResizeObserver(() => setSize({ width: element.clientWidth, height: element.clientHeight }));
    watch.observe(element);
    return () => watch.disconnect();
  }, []);
  useImperativeHandle(ref, () => ({
    turn() {},
    subscribe(listener) {
      listeners.current.add(listener);
      if (latest.current) listener(latest.current);
      return () => void listeners.current.delete(listener);
    },
  }), []);

  const floor = place ? place.y + H * place.scale : 0;
  return (
    <svg ref={svg} aria-hidden className="absolute inset-0 h-full w-full bg-paper-deep">
      {place ? (
        <>
          <rect x="0" y={floor} width="100%" height={Math.max(0, size.height - floor)} fill="#d3d2ca" />
          <ellipse cx={place.x + (W * place.scale) / 2} cy={floor} rx={W * place.scale * 0.55} ry={7} fill={JOINT} opacity={0.3} />
          <g transform={`translate(${place.x} ${place.y}) scale(${place.scale})`}>
            <FlatFront build={build} selection={selection} doors={doors} />
          </g>
        </>
      ) : null}
    </svg>
  );
}
