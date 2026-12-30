import type { NestPlacement, NumberedPart, Sheet } from "@/lib/contracts";
import { formatNumber } from "@/lib/format";

interface CutSheetProps {
  sheet: Sheet;
  placements: NestPlacement[];
  /** For the numbers: the same as in the drawing above. */
  parts: NumberedPart[];
  color: string;
  label: string;
}

/** One board at true proportions with the numbered pieces that are sawn from it. */
export function CutSheet({ sheet, placements, parts, color, label }: CutSheetProps) {
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${sheet.length} ${sheet.width}`} className="block w-full bg-graphite-soft">
      {placements.map(({ id, x, y, w, h }) => {
        const no = parts.find((part) => part.partIds.includes(partOf(id)))?.no;
        const upright = h > w;
        const big = Math.min(210, Math.min(w, h) * 0.72);
        const small = Math.min(w, h) > 330;
        return (
          <g key={id} transform={`translate(${x} ${y})`}>
            <rect width={w} height={h} fill={color} stroke="#23262a" strokeWidth="6" />
            <text x={w / 2} y={h / 2 - (small ? 30 : 0)} dy="0.33em" textAnchor="middle" fontSize={big} fill="#2b59e0" className="display">
              {no}
            </text>
            {small ? (
              <text x={w / 2} y={h / 2 + big * 0.5 + 40} textAnchor="middle" fontSize={upright ? 60 : 72} fill="#23262a" className="max-md:hidden">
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
