import type { NestSheet, Sheet } from "@/lib/contracts";
import { ORDER_TONE } from "./logic/colors";
import type { ExampleId } from "./logic/savings";

/** One sheet of a cutting plan at true proportions, pieces in the colour and with the letter of their order. */
export function SheetMap({ sheet, placements, grain, label }: { sheet: Sheet; placements: NestSheet["placements"]; grain: boolean; label: string }) {
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${sheet.length} ${sheet.width}`} className="block w-full">
      <rect width={sheet.length} height={sheet.width} fill={grain ? "#efe2cb" : "#ffffff"} />
      {placements.map(({ id, orderRef, x, y, w, h }) => {
        const tone = ORDER_TONE[orderRef as ExampleId];
        const size = Math.min(w, h) * 0.62;
        return (
          <g key={id}>
            <rect x={x} y={y} width={w} height={h} fill={tone.fill} stroke="#17191c" strokeWidth="9" />
            {size > 150 ? (
              <text x={x + w / 2} y={y + h / 2} dy="0.35em" textAnchor="middle" fontSize={Math.min(300, size)} fill={tone.ink} className="display">
                {orderRef}
              </text>
            ) : null}
          </g>
        );
      })}
      <rect x="6" y="6" width={sheet.length - 12} height={sheet.width - 12} fill="none" stroke="#17191c" strokeWidth="12" />
    </svg>
  );
}
