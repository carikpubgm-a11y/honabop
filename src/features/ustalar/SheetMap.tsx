import type { NestSheet, Sheet } from "@/lib/contracts";
import { ORDER_TONE } from "./logic/colors";
import type { ExampleId } from "./logic/savings";

/** The bare board under the pieces: what is left over. */
export const SHEET_FILL = { plain: "#ffffff", grain: "#efe2cb" };

/** One sheet of a cutting plan at true proportions, pieces in the colour and with the letter of their order. */
export function SheetMap({ sheet, placements, grain, label, large }: { sheet: Sheet; placements: NestSheet["placements"]; grain: boolean; label: string; /** Shown big: small pieces get their letter too. */ large?: boolean }) {
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${sheet.length} ${sheet.width}`} className="block w-full border border-graphite" style={{ background: SHEET_FILL[grain ? "grain" : "plain"] }}>
      {placements.map(({ id, orderRef, x, y, w, h }) => {
        const tone = ORDER_TONE[orderRef as ExampleId];
        const size = Math.min(w, h) * 0.62;
        return (
          <g key={id}>
            <rect x={x} y={y} width={w} height={h} fill={tone.fill} stroke={tone.ink} strokeWidth="10" />
            {size > (large ? 50 : 150) ? (
              <text x={x + w / 2} y={y + h / 2} dy="0.35em" textAnchor="middle" fontSize={Math.min(300, size)} fill={tone.ink} className="display">
                {orderRef}
              </text>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}
