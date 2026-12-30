"use client";
import { useState } from "react";
import { Slider } from "@/components/ui";
import { buildFurniture, fitToRoom } from "@/lib/engine";
import type { WardrobeSpec } from "@/lib/contracts";
import { formatMm } from "@/lib/format";
import { t } from "@/lib/i18n";
import { BLUE, Dim } from "./Dim";
import { EXAMPLE_ROOM, Fitted } from "./drawings";
import { NICHE } from "./room";

const text = t.pages.olchash.ceiling;
const DEPTH = 600;
const INK = "#23262a";

/** The tallest standing wardrobe the engine lets under this ceiling. */
export const tallestUnder = (ceiling: number) =>
  fitToRoom({ ...EXAMPLE_ROOM, ceiling, heights: [ceiling, ceiling, ceiling], depth: DEPTH });

/** Side view at the worst moment of standing the wardrobe up: one corner is straight above the other. */
function TiltDrawing({ ceiling, spec, unit }: { ceiling: number; spec: WardrobeSpec; unit: number }) {
  const { height } = spec;
  // Seen from the side many parts lie behind each other: each outline once.
  const outlines = [...new Map(buildFurniture(spec).parts.map(({ y, z, h, d }) => [`${y}/${z}/${h}/${d}`, { y, z, h, d }])).values()];
  const diagonal = Math.hypot(height, DEPTH);
  // Turned from lying (0) to standing (90 degrees) around the lower back corner at 0, 0.
  const turned = (angle: number) => {
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    return `matrix(${cos} ${-sin} ${-sin} ${-cos} 0 0)`;
  };
  return (
    <svg viewBox="-900 -3160 3700 3330" role="img" aria-label={text.drawing(formatMm(height), formatMm(ceiling))} className="block w-full">
      {[0, Math.PI / 2].map((angle) => (
        <rect key={angle} width={height} height={DEPTH} transform={turned(angle)} fill="none" stroke={INK} strokeWidth="6" strokeDasharray="26 20" opacity="0.55" />
      ))}
      <g transform={turned(Math.atan2(height, DEPTH))} stroke={INK} strokeLinejoin="round">
        <rect width={height} height={DEPTH} fill="#e6cfae" strokeWidth="12" />
        {outlines.map(({ y, z, h, d }) => (
          <rect key={`${y}/${z}/${h}/${d}`} x={y} y={z} width={h} height={d} fill="#c79a63" fillOpacity="0.28" strokeWidth="4" />
        ))}
      </g>
      <path d="M-900 0H2800" stroke={INK} strokeWidth="16" />
      <path d={`M-900 ${-ceiling}H2800V${-ceiling - 300}H-900Z`} fill="#c9c8c0" />
      <path d={`M-900 ${-ceiling}H2800`} stroke={INK} strokeWidth="16" />
      <Dim unit={unit} strong={false} from={{ x: 0, y: 0 }} to={{ x: 0, y: -diagonal }} at={0.55} label={formatMm(Math.floor(diagonal))} />
      <Dim unit={unit * 0.9} from={{ x: 2290, y: 0 }} to={{ x: 2290, y: -ceiling }} at={0.6} label={formatMm(ceiling)} />
      <circle cx="0" cy={-diagonal} r="26" fill={BLUE} />
    </svg>
  );
}

export function Tilt() {
  const [ceiling, setCeiling] = useState<number>(NICHE.ceiling);
  const spec = tallestUnder(ceiling);
  return (
    <div className="grid items-end gap-x-14 gap-y-10 md:grid-cols-[1fr_1.35fr]">
      <div className="md:pb-6">
        <h2 className="text-title">{text.title}</h2>
        <p className="mt-6 max-w-[46ch] text-lg">{text.text}</p>
        <p className="mt-10 flex items-baseline justify-between gap-4 text-lg">
          <span className="font-semibold">{text.slider}</span>
          <output className="font-semibold text-measure">{formatMm(ceiling)}</output>
        </p>
        <Slider label={text.slider} value={ceiling} onChange={setCeiling} min={2200} max={3000} step={10} valueText={formatMm(ceiling)} className="mt-2" />
        <p className="mt-8 text-lg font-semibold">{text.result}</p>
        <p className="display text-poster" aria-live="polite">
          {formatMm(spec.height)}
        </p>
        <p className="mt-4 max-w-[46ch] text-graphite-soft">{text.note(formatMm(DEPTH))}</p>
      </div>
      <div className="mm-paper rounded-md bg-white [--mm:5px] md:[--mm:7px]">
        <Fitted wide={6.4} phone={9.6} draw={(unit) => <TiltDrawing ceiling={ceiling} spec={spec} unit={unit} />} />
      </div>
    </div>
  );
}
