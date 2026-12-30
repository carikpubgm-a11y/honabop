import { formatNumber } from "@/lib/format";
import type { NestSheet, Sheet } from "@/lib/contracts";
import { ORDER_TONE } from "./logic/colors";
import type { ExampleId } from "./logic/savings";

/** The bare board under the pieces: what is left over. */
export const SHEET_FILL = { plain: "#ffffff", grain: "#efe2cb" };

/** One sheet of a cutting plan at true proportions, pieces in the colour and with the letter of their order. */
export function SheetMap({ sheet, placements, grain, label, large, plain }: { sheet: Sheet; placements: NestSheet["placements"]; grain: boolean; label: string; /** Shown big: small pieces get their letter too. */ large?: boolean; /** One order only: no letters, one wood colour. */ plain?: boolean }) {
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${sheet.length} ${sheet.width}`} className="block w-full border border-graphite" style={{ background: SHEET_FILL[grain ? "grain" : "plain"] }}>
      {placements.map(({ id, orderRef, x, y, w, h }) => {
        const tone = plain ? { fill: "#c79a63", ink: "#17191c" } : ORDER_TONE[orderRef as ExampleId];
        // Small maps show about 45 px per metre: a letter that would be unreadable is left out, the colour stays.
        const side = Math.min(w, h);
        const size = large ? Math.min(260, side * 0.62) : 310;
        return (
          <g key={id}>
            <rect x={x} y={y} width={w} height={h} fill={tone.fill} stroke={large ? "#17191c" : tone.ink} strokeWidth="10" />
            {!plain && side > (large ? 60 : 340) ? (
              <text x={x + w / 2} y={y + h / 2} dy="0.35em" textAnchor="middle" fontSize={size} fill={tone.ink} className="display">
                {orderRef}
              </text>
            ) : null}
            {large && h > 380 && w > 560 ? (
              <text x={x + 36} y={y + 96} fontSize="68" fontWeight="600" fill={tone.ink} className="max-md:hidden">
                {formatNumber(w)} × {formatNumber(h)}
              </text>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}
