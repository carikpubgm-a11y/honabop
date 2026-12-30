import type { ReactNode } from "react";
import { buildFurniture, fitToRoom } from "@/lib/engine";
import type { RoomInput } from "@/lib/contracts";
import { formatMm } from "@/lib/format";
import { t } from "@/lib/i18n";
import { Dim } from "./Dim";
import { beam, NICHE, rightWall } from "./room";

const INK = "#23262a";
const WALL = "#d9d8d1";
const least = (values: readonly number[]) => Math.min(...values);

/** The niche as the engine sees it. */
export const EXAMPLE_ROOM: RoomInput = {
  widths: [...NICHE.widths],
  heights: [...NICHE.heights],
  ceiling: NICHE.ceiling,
  depth: NICHE.depth,
  mount: "freestanding",
  sections: ["rail", "shelves"],
  doors: true,
};

/** Front view of the room, in millimetres and at true proportions. The floor is y = 0. */
export const FRONT = { x: -420, y: -2860, width: 2700, height: 3010 };

export function FrontView({ children }: { children?: ReactNode }) {
  const { x, width } = FRONT;
  const [low, middle, high] = NICHE.widthsAt;
  const heights = [0, low, middle, high, beam(rightWall(high))];
  const niche = [`M0 0V${-beam(0)}`, ...NICHE.heightsAt.map((at) => `L${at} ${-beam(at)}`), ...heights.toReversed().map((y) => `L${rightWall(y)} ${-y}`), "Z"].join("");
  const { socket, skirting } = NICHE;
  return (
    <>
      {/* Side walls and the beam are cut through, the niche is the hole in them. */}
      <path d={`M${x} 0V${-NICHE.ceiling}H${x + width}V0Z${niche}`} fill={WALL} fillRule="evenodd" />
      <path d={niche} fill="#ffffff" fillOpacity="0.75" stroke={INK} strokeWidth="9" strokeLinejoin="round" />
      <path d={`M${x} ${-NICHE.ceiling}H${x + width}`} stroke={INK} strokeWidth="14" />
      <path d={`M${x} 0H${x + width}V130H${x}Z`} fill={WALL} />
      <path d={`M${x} 0H${x + width}`} stroke={INK} strokeWidth="14" />
      <path d={`M0 ${-skirting.height}H${rightWall(skirting.height)}`} stroke={INK} strokeWidth="4" />
      <g transform={`translate(${socket.x} ${-socket.y})`} fill="none" stroke={INK} strokeWidth="5">
        <rect x={-socket.size / 2} y={-socket.size / 2} width={socket.size} height={socket.size} rx="8" />
        <circle r="26" />
        <path d="M-10 0h.1M10 0h.1" strokeWidth="11" strokeLinecap="round" />
      </g>
      {children}
    </>
  );
}

const box = (view: { x: number; y: number; width: number; height: number }) => `${view.x} ${view.y} ${view.width} ${view.height}`;

export function WidthDrawing({ className }: { className?: string }) {
  const min = least(NICHE.widths);
  return (
    <svg viewBox={box(FRONT)} role="img" aria-label={t.pages.olchash.width.drawing} className={className}>
      <FrontView>
        {NICHE.widthsAt.map((y, i) => (
          <Dim key={y} unit={5.6} strong={NICHE.widths[i] === min} from={{ x: 0, y: -y }} to={{ x: rightWall(y), y: -y }} label={formatMm(NICHE.widths[i]!)} />
        ))}
      </FrontView>
    </svg>
  );
}

export function HeightDrawing({ className }: { className?: string }) {
  const min = least(NICHE.heights);
  return (
    <svg viewBox={box(FRONT)} role="img" aria-label={t.pages.olchash.height.drawing} className={className}>
      <FrontView>
        {NICHE.heightsAt.map((x, i) => (
          <Dim key={x} unit={5.6} strong={NICHE.heights[i] === min} from={{ x, y: 0 }} to={{ x, y: -beam(x) }} at={0.4 + i * 0.1} label={formatMm(NICHE.heights[i]!)} />
        ))}
      </FrontView>
    </svg>
  );
}

export const TOP = { x: -420, y: -170, width: 2700, height: 1470 };

/** From above: back wall at the top, the room below. The wardrobe is the biggest one the engine allows here. */
export function TopView({ cabinet = true, children }: { cabinet?: boolean; children?: ReactNode }) {
  const { x, width } = TOP;
  const right = rightWall(NICHE.widthsAt[1]);
  const spec = fitToRoom({ ...EXAMPLE_ROOM, depth: 600 });
  const doors = buildFurniture(spec).parts.filter(({ role }) => role === "door");
  const left = (right - spec.width) / 2;
  const back = NICHE.skirting.depth;
  const front = back + spec.depth;
  return (
    <>
      <path d={`M${x} -120H${x + width}V${NICHE.depth}H${right}V0H0V${NICHE.depth}H${x}Z`} fill={WALL} stroke={INK} strokeWidth="9" />
      {cabinet ? (
        <g fill="none" stroke={INK}>
          <rect x={left} y={back} width={spec.width} height={spec.depth} fill="#c79a63" fillOpacity="0.35" strokeWidth="7" />
          {doors.map((door, i) => {
            // Doors open in pairs, hinged on the outer side of each pair.
            const hingeLeft = i % 2 === 0;
            const hinge = left + door.x + (hingeLeft ? 0 : door.w);
            const free = hinge + (hingeLeft ? door.w : -door.w);
            return (
              <g key={door.id} strokeWidth="5">
                <path d={`M${free} ${front}A${door.w} ${door.w} 0 0 ${hingeLeft ? 1 : 0} ${hinge} ${front + door.w}`} strokeDasharray="22 16" />
                <path d={`M${hinge} ${front}V${front + door.w}`} strokeWidth="12" />
              </g>
            );
          })}
        </g>
      ) : null}
      {children}
    </>
  );
}

export function DepthDrawing({ className }: { className?: string }) {
  const spec = fitToRoom({ ...EXAMPLE_ROOM, depth: 600 });
  const doors = buildFurniture(spec).parts.filter(({ role }) => role === "door");
  const swing = Math.max(...doors.map(({ w }) => w));
  const right = rightWall(NICHE.widthsAt[1]);
  const front = NICHE.skirting.depth + spec.depth;
  const text = t.pages.olchash.depth;
  return (
    <svg viewBox={box(TOP)} role="img" aria-label={text.drawing} className={className}>
      <TopView>
        <text x={right / 2} y={NICHE.depth / 2} textAnchor="middle" fontSize="72" fontWeight="600" fill={INK}>
          {text.cabinet} {formatMm(spec.depth)}
        </text>
        <text x={right / 2} y={front + swing * 0.82} textAnchor="middle" fontSize="64" fill={INK}>
          {text.door}
        </text>
        <Dim unit={4.2} from={{ x: right + 170, y: 0 }} to={{ x: right + 170, y: NICHE.depth }} label={formatMm(NICHE.depth)} />
        <Dim unit={4.2} strong={false} from={{ x: right + 170, y: front }} to={{ x: right + 170, y: front + swing }} at={0.72} label={formatMm(swing)} />
      </TopView>
    </svg>
  );
}
