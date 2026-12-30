import { useId } from "react";
import type { NestPlacement, Sheet } from "@/lib/contracts";
import { formatNumber } from "@/lib/format";
import { cx } from "@/lib/cx";
import { t } from "@/lib/i18n";
import { pairText } from "./parts";

const text = t.maker.plan;
const INK = "#23262a";
/** Room for the dimension lines, in mm of the drawing. */
const MARGIN = { top: 130, left: 130 };
/** Width of a digit of the display face at its bold cut, in ems. */
const DIGIT = 0.46;

/** A fill for every order cut together. Kept pale: the numbers on top are what is read. */
export const ORDER_TINTS = ["#ffffff", "#cbd5e1", "#f0dcc0", "#cfe0cf", "#efcfc6", "#dcd8cc"] as const;
export const tintOf = (index: number) => ORDER_TINTS[index % ORDER_TINTS.length]!;

export interface MapPiece {
  /** Number from the parts table. */
  no: string;
  /** Which of the orders cut together. */
  order: number;
}

interface SheetMapProps {
  sheet: Sheet;
  placements: NestPlacement[];
  /** Pieces that go back on the shelf. */
  offcuts?: { x: number; y: number; w: number; h: number }[];
  grain: boolean;
  pieceOf: (piece: NestPlacement) => MapPiece;
  title: string;
  /** The pieces for the shelf are what the drawing is about. */
  highlight?: boolean;
  /** Turned upright, for a phone held in one hand. */
  upright?: boolean;
  className?: string;
}

/** One sheet as it is sawn: every rectangle is a placement of the engine. */
export function SheetMap({ sheet: { length, width, trim }, placements, offcuts = [], grain, pieceOf, title, highlight, upright, className }: SheetMapProps) {
  const hatch = useId();
  const box = [-MARGIN.left, -MARGIN.top, length + MARGIN.left + 8, width + MARGIN.top + 8] as const;
  const drawing = (
    <>
      <defs>
        <pattern id={hatch} width="46" height="46" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 0V46" stroke="#8b8a83" strokeWidth="5" />
        </pattern>
      </defs>
      <rect width={length} height={width} fill="#dcdbd3" />
      <rect width={length} height={width} fill={`url(#${hatch})`} />
      <g className="fill-measure stroke-measure print:fill-black print:stroke-black" fontSize="86" fontFamily="var(--font-display)" fontWeight="640">
        <path d={`M0 -34H${length}M-14 -20L14 -48M${length - 14} -20l28 -28M-34 0V${width}M-48 14l28 -28M-48 ${width + 14}l28 -28`} strokeWidth="6" fill="none" />
        <text x={length / 2} y={-56} textAnchor="middle" stroke="none">{formatNumber(length)}</text>
        <text transform={`translate(-56 ${width / 2}) rotate(-90)`} textAnchor="middle" stroke="none">{formatNumber(width)}</text>
      </g>
      {grain ? (
        <g fill={INK} stroke={INK}>
          <text x="0" y="-56" fontSize="62" stroke="none">{text.grain}</text>
          <path d="M660 -76h230M684 -92l-24 16l24 16M866 -92l24 16l-24 16" fill="none" strokeWidth="6" />
        </g>
      ) : null}
      {offcuts.map(({ x, y, w, h }) => (
        <g key={`${x}-${y}`}>
          <rect x={x} y={y} width={w} height={h} fill={highlight ? "#e9c79a" : "#f6f6f3"} stroke={INK} strokeWidth={highlight ? 14 : 6} strokeDasharray={highlight ? undefined : "34 22"} />
          <Label x={x} y={y} w={w} h={h} no={text.offcut} size={pairText(w, h)} soft />
        </g>
      ))}
      {placements.map((piece) => {
        const { no, order } = pieceOf(piece);
        const { x, y, w, h, a, b } = piece;
        return (
          <g key={piece.id}>
            <rect x={x} y={y} width={w} height={h} fill={tintOf(order)} stroke={INK} strokeWidth="6" />
            {highlight && Math.min(w, h) < 200 ? null : <Label x={x} y={y} w={w} h={h} no={no} size={pairText(a, b)} />}
          </g>
        );
      })}
      <rect width={length} height={width} fill="none" stroke={INK} strokeWidth="12" />
      {trim ? <rect x={trim} y={trim} width={length - 2 * trim} height={width - 2 * trim} fill="none" stroke={INK} strokeWidth="2" strokeDasharray="16 12" /> : null}
    </>
  );
  const viewBox = upright ? `0 0 ${box[3]} ${box[2]}` : box.join(" ");
  return (
    <svg role="img" aria-label={title} viewBox={viewBox} className={cx("block w-full tabular-nums", className)}>
      {upright ? <g transform={`translate(${width + 8} ${MARGIN.left}) rotate(90)`}>{drawing}</g> : drawing}
    </svg>
  );
}

/** Runs along the longer side and shrinks until it fits. */
function Label({ x, y, w, h, no, size, soft }: { x: number; y: number; w: number; h: number; no: string; size: string; soft?: boolean }) {
  const turned = h > w;
  const along = Math.max(w, h) - 30;
  const across = Math.min(w, h) - 16;
  const fit = (chars: number, wanted: number, height: number) => Math.min(wanted, along / (chars * DIGIT), height);
  const stacked = across >= 230;
  const line = fit(no.length + size.length + 2, 112, across < 110 ? Math.min(w, h) * 0.98 : across * 0.86);
  const alone = no === "";
  const big = alone ? 0 : fit(no.length, soft ? 110 : 190, across * 0.5);
  const small = fit(size.length, 104, across * 0.32);
  return (
    <g
      transform={`translate(${x + w / 2} ${y + h / 2})${turned ? " rotate(-90)" : ""}`}
      textAnchor="middle"
      fill={INK}
      fontFamily="var(--font-display)"
      fontWeight="720"
    >
      {stacked ? (
        <>
          <text fontSize={big} y={big * 0.08}>{no}</text>
          <text fontSize={small} y={alone ? small * 0.35 : big * 0.08 + small * 1.05} fontWeight="600">{size}</text>
        </>
      ) : (
        <text fontSize={line} y={line * 0.35}>
          {no}
          <tspan fontWeight="560">{"\u00A0\u00A0"}{size}</tspan>
        </text>
      )}
    </g>
  );
}
