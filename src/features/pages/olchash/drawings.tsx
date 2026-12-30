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

/** Letters in a drawing shrink with it, so a phone gets the same drawing with bigger ones. */
export function Fitted({ draw, wide, phone, className }: { draw: (unit: number) => ReactNode; wide: number; phone: number; className?: string }) {
  return (
    <div className={className}>
      <div className="md:hidden">{draw(phone)}</div>
      <div className="max-md:hidden">{draw(wide)}</div>
    </div>
  );
}

/** Length of a tape that hangs `sag` below a straight line of `span`: a parabola is close enough for a tape. */
export function saggingLength(span: number, sag: number): number {
  const k = (4 * sag) / span;
  return Math.round((span / 2) * (Math.sqrt(1 + k * k) + Math.asinh(k) / k));
}

const SAG = 170;
/** Two tapes between the same walls: a hanging one reads too much. Everything to scale, the sag too. */
export function WidthDrawing() {
  const text = t.pages.olchash.width;
  const span = least(NICHE.widths);
  const wrong = saggingLength(span, SAG);
  const [top, low] = [150, 560];
  const draw = (unit: number) => (
    <svg viewBox="-230 -40 2306 780" role="img" aria-label={text.drawing(formatMm(wrong), formatMm(span))} className="block w-full">
      <path d="M-230 -40H0V740H-230ZM1846 -40H2076V740H1846Z" fill={WALL} />
      <path d="M0 -40V740M1846 -40V740" stroke={INK} strokeWidth="9" />
      <path d={`M0 ${top}Q${span / 2} ${top + SAG * 2} ${span} ${top}`} fill="none" stroke="#dcae45" strokeWidth="26" />
      <path d={`M0 ${top}H${span}`} stroke={INK} strokeWidth="4" strokeDasharray="22 16" opacity="0.5" />
      <text x={span / 2} y={top + SAG + 22 + unit * 15} textAnchor="middle" fontSize={unit * 17} fontWeight="600" fill="#a8321f">
        {text.sagging}: {formatMm(wrong)}
      </text>
      <path d={`M0 ${low}H${span}`} stroke="#dcae45" strokeWidth="26" />
      <Dim unit={unit} from={{ x: 0, y: low + 13 }} to={{ x: span, y: low + 13 }} label={`${text.taut}: ${formatMm(span)}`} />
    </svg>
  );
  return <Fitted draw={draw} wide={2.7} phone={5.6} />;
}

export function HeightDrawing() {
  const min = least(NICHE.heights);
  const draw = (unit: number) => (
    <svg viewBox={box(FRONT)} role="img" aria-label={t.pages.olchash.height.drawing} className="block w-full">
      <FrontView>
        {NICHE.heightsAt.map((x, i) => (
          <Dim key={x} unit={unit} strong={NICHE.heights[i] === min} from={{ x, y: 0 }} to={{ x, y: -beam(x) }} at={0.36 + i * 0.13} shift={i === 0 ? 60 : i === 2 ? -80 : 0} label={formatMm(NICHE.heights[i]!)} />
        ))}
      </FrontView>
    </svg>
  );
  return <Fitted draw={draw} wide={4.6} phone={6.5} />;
}

export const TOP = { x: -540, y: -170, width: 2940, height: 1470 };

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

export function DepthDrawing() {
  const spec = fitToRoom({ ...EXAMPLE_ROOM, depth: 600 });
  const doors = buildFurniture(spec).parts.filter(({ role }) => role === "door");
  const swing = Math.max(...doors.map(({ w }) => w));
  const right = rightWall(NICHE.widthsAt[1]);
  const front = NICHE.skirting.depth + spec.depth;
  const text = t.pages.olchash.depth;
  const draw = (unit: number) => (
    <svg viewBox={box(TOP)} role="img" aria-label={text.drawing} className="mx-auto block w-full max-w-5xl">
      <TopView>
        <text x={right / 2} y={NICHE.depth / 2} textAnchor="middle" fontSize={unit * 18} fontWeight="600" fill={INK}>
          {text.cabinet} {formatMm(spec.depth)}
        </text>
        <text x={right / 2} y={front + swing + unit * 26} textAnchor="middle" fontSize={unit * 17} fill={INK}>
          {text.door}
        </text>
        <Dim unit={unit} from={{ x: right + 262, y: 0 }} to={{ x: right + 262, y: NICHE.depth }} label={formatMm(NICHE.depth)} />
        <Dim unit={unit} strong={false} from={{ x: -262, y: front }} to={{ x: -262, y: front + swing }} at={0.56} label={formatMm(swing)} />
      </TopView>
    </svg>
  );
  return <Fitted draw={draw} wide={3.8} phone={6.6} />;
}
