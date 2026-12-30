"use client";

import { useEffect, useId, useImperativeHandle, useMemo, useRef, useState, type Ref } from "react";
import { MATERIALS, type FurnitureBuild, type MaterialId, type TierSelection } from "@/lib/contracts";
import { hash01 } from "./boards";
import { piecesOf } from "./pieces";
import { handleBars } from "./room-furniture-handles";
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
  // Handles of drawers behind a closed door are not seen.
  const doorIds = new Set(pieces.filter(({ part }) => part.name === "door").map(({ part }) => part.id));
  const hidden = new Set(pieces.filter(({ part }) => part.name === "drawer-front" && pieces.some(({ part: door }) => door.name === "door" && door.section === part.section)).map(({ part }) => part.id));
  const bars = handleBars(build).filter(({ partId }) => shown.has(partId) && (doorIds.has(partId) || !hidden.has(partId)));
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
          <pattern key={id} id={`${uid}${id}`} width="96" height="1400" patternUnits="userSpaceOnUse">
            <rect width="96" height="1400" fill={MATERIALS[id].color} />
            {[8, 21, 30, 47, 58, 71, 88].map((x, i) => (
              <path key={x} d={`M${x} 0 C${x + 9} 350 ${x - 9} 1050 ${x} 1400`} stroke={MATERIALS[id].accent} strokeWidth={i % 3 ? 2.5 : 5} opacity={0.5} fill="none" />
            ))}
          </pattern>
        ))}
        <linearGradient id={`${uid}mirror`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#eef2f2" />
          <stop offset="0.45" stopColor="#bfc9cb" />
          <stop offset="0.55" stopColor="#e6ebeb" />
          <stop offset="1" stopColor="#aab5b8" />
        </linearGradient>
      </defs>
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
            strokeWidth={glass ? 36 : 3}
            strokeOpacity={glass ? 1 : 0.5 + 0.1 * hash01(part.id)}
            style={part.role === "back" ? { filter: "brightness(0.8)" } : undefined}
          />
        );
      })}
      {bars.map(({ partId, box }) => (
        <rect key={`${partId}h`} x={box.x} y={H - box.y - box.h} width={box.w} height={box.h} fill="#34373a" />
      ))}
    </g>
  );
}

interface RoomFlatProps extends FlatFrontProps {
  pad: { x: number; top: number; bottom: number };
  inset: Inset;
  ref: Ref<StageHandle>;
}

/** The stage without 3D. Handles and lines work over it the same way. */
export function RoomFlat({ build, selection, doors, pad, inset, ref }: RoomFlatProps) {
  const svg = useRef<SVGSVGElement>(null);
  const listeners = useRef(new Set<(p: Projection) => void>());
  const [size, setSize] = useState({ width: 0, height: 0 });
  const { width: W, height: H } = build.spec;
  const place = useMemo((): (Projection & { scale: number; x: number; y: number }) | null => {
    const w = size.width - inset.left - inset.right;
    const h = size.height - inset.top - inset.bottom;
    if (w < 20 || h < 20) return null;
    const scale = Math.min(w / (W + 2 * pad.x), h / (H + pad.top + pad.bottom));
    const x = inset.left + (w - W * scale) / 2;
    const y = inset.top + (h - (H + pad.top + pad.bottom) * scale) / 2 + pad.top * scale;
    return {
      ...size,
      scale,
      x,
      y,
      toScreen: (px, py) => ({ x: x + px * scale, y: y + (H - py) * scale }),
      toPlane: (px, py) => ({ x: (px - x) / scale, y: H - (py - y) / scale }),
    };
  }, [size, inset, pad, W, H]);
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
