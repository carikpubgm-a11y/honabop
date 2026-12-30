import { cx } from "@/lib/cx";
import type { Point } from "./room";

/** The blue of `--color-measure`: only dimension lines have it. */
export const BLUE = "#2b59e0";

interface DimProps {
  from: Point;
  to: Point;
  /** One screen unit of the drawing: strokes and letters are sized from it. */
  unit: number;
  label?: string;
  /** The reading that counts. The others stay behind it. */
  strong?: boolean;
  /** Where on the line the label sits, 0 to 1. */
  at?: number;
  /** Moves the label off its line, in drawing units to the right. */
  shift?: number;
  /** Colour under the label. */
  paper?: string;
  className?: string;
}

/** A dimension line that ends in ticks across it, with its number on the line. */
export function Dim({ from, to, unit, label, strong = true, at = 0.5, shift = 0, paper = "#ffffff", className }: DimProps) {
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  const [nx, ny] = [(-(to.y - from.y) / length) * unit * 7, ((to.x - from.x) / length) * unit * 7];
  const x = from.x + (to.x - from.x) * at + shift;
  const y = from.y + (to.y - from.y) * at;
  const size = unit * (strong ? 19 : 16);
  const width = label ? label.length * size * 0.56 + size * 0.9 : 0;
  return (
    <g className={cx("transition-opacity", className)}>
      <path
        d={`M${from.x} ${from.y}L${to.x} ${to.y}M${from.x - nx} ${from.y - ny}L${from.x + nx} ${from.y + ny}M${to.x - nx} ${to.y - ny}L${to.x + nx} ${to.y + ny}`}
        stroke={BLUE}
        strokeWidth={unit * (strong ? 2.6 : 1.5)}
        fill="none"
      />
      {label ? (
        <>
          <rect x={x - width / 2} y={y - size * 0.8} width={width} height={size * 1.6} rx={unit * 4} fill={strong ? BLUE : paper} stroke={BLUE} strokeWidth={strong ? 0 : unit} />
          <text x={x} y={y} dy="0.35em" textAnchor="middle" fontSize={size} fontWeight="600" fill={strong ? "#ffffff" : BLUE}>
            {label}
          </text>
        </>
      ) : null}
    </g>
  );
}
