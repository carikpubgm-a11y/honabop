import type { NestPlacement, NumberedPart, Sheet } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";

interface CutSheetProps {
  sheet: Sheet;
  placements: NestPlacement[];
  /** For the numbers: the same as in the drawing above. */
  parts: NumberedPart[];
  color: string;
  label: string;
  /** Of the numbers; the blue of sizes is hard to read on wood. */
  ink?: string;
  /** Turned by a quarter and without sizes, for a narrow place. */
  upright?: boolean;
}

/** One board at true proportions with the numbered pieces that are sawn from it. */
export function CutSheet({ sheet, placements, parts, color, label, ink = "#2b59e0", upright = false }: CutSheetProps) {
  return (
    <svg role="img" aria-label={label} viewBox={upright ? `0 0 ${sheet.width} ${sheet.length}` : `0 0 ${sheet.length} ${sheet.width}`} className={cx("block bg-graphite-soft", upright ? "h-full max-md:w-full" : "w-full")}>
      {(upright ? placements.map(({ id, x, y, w, h }) => ({ id, x: y, y: x, w: h, h: w })) : placements).map(({ id, x, y, w, h }) => {
        const no = parts.find((part) => part.partIds.includes(partOf(id)))?.no;
        const big = Math.min(210, Math.min(w, h) * (upright ? 0.86 : 0.72));
        const small = !upright && Math.min(w, h) > 330;
        return (
          <g key={id} transform={`translate(${x} ${y})`}>
            <rect width={w} height={h} fill={color} stroke="#23262a" strokeWidth="6" />
            <text x={w / 2} y={h / 2 - (small ? 30 : 0)} dy="0.33em" textAnchor="middle" fontSize={big} fill={ink} className="display">
              {no}
            </text>
            {small ? (
              <text x={w / 2} y={h / 2 + big * 0.5 + 40} textAnchor="middle" fontSize={64} fill="#23262a" className="max-md:hidden">
                {formatNumber(w)} × {formatNumber(h)}
              </text>
            ) : null}
            {!upright && h > 300 && w > 480 ? (
              <text x={w / 2} y={h / 2 + big * 0.5 + 56} textAnchor="middle" fontSize={96} fill="#23262a" className="md:hidden">
                {formatNumber(w)} × {formatNumber(h)}
              </text>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}
/** "order:part-3" and "part-3" are the same board. */
const partOf = (id: string) => id.slice(id.lastIndexOf(":") + 1);
