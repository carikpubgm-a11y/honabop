import { t } from "@/lib/i18n";

const MEASURE = "#2b59e0";

/** Where to hold the tape: three places across, or three places up. */
export function MeasureGuide({ kind, active }: { kind: "width" | "height"; active: number | null }) {
  const text = t.configurator.size;
  // The niche leans a little on purpose: that is why there are three readings.
  const wall = { left: (y: number) => 22 + (y - 14) * 0.035, right: (y: number) => 122 - (y - 14) * 0.045 };
  const lines =
    kind === "width"
      ? [92, 60, 28].map((y) => ({ x1: wall.left(y) + 1, x2: wall.right(y) - 1, y1: y, y2: y }))
      : [36, 71, 106].map((x) => ({ x1: x, x2: x, y1: 103, y2: 16 }));
  return (
    <svg viewBox="0 0 144 122" role="img" aria-label={kind === "width" ? text.guideWidth : text.guideHeight} className="w-36 shrink-0 max-[374px]:w-28">
      <path d="M0 0H144V104H0Z" fill="#ebeae4" />
      <path d={`M${wall.left(14)} 14H${wall.right(14)}L${wall.right(104)} 104H${wall.left(104)}Z`} fill="#ffffff" stroke="#23262a" strokeWidth="1.5" />
      <path d="M0 104H144V122H0Z" fill="#d3d2ca" />
      <path d="M0 104H144" stroke="#23262a" strokeWidth="1.5" />
      {lines.map((l, i) => {
        const dim = active !== null && active !== i;
        const cx = (l.x1 + l.x2) / 2;
        const cy = (l.y1 + l.y2) / 2;
        const arrows =
          kind === "width"
            ? `M${l.x1 + 6} ${l.y1 - 4}L${l.x1} ${l.y1}L${l.x1 + 6} ${l.y1 + 4}M${l.x2 - 6} ${l.y1 - 4}L${l.x2} ${l.y1}L${l.x2 - 6} ${l.y1 + 4}`
            : `M${l.x1 - 4} ${l.y2 + 6}L${l.x1} ${l.y2}L${l.x1 + 4} ${l.y2 + 6}M${l.x1 - 4} ${l.y1 - 6}L${l.x1} ${l.y1}L${l.x1 + 4} ${l.y1 - 6}`;
        return (
          <g key={i} opacity={dim ? 0.3 : 1} className="transition-opacity">
            <path d={`M${l.x1} ${l.y1}L${l.x2} ${l.y2}${arrows}`} stroke={MEASURE} strokeWidth={active === i ? 3 : 2} fill="none" />
            <circle cx={cx} cy={cy} r="9" fill="#23262a" />
            <text x={cx} y={cy + 4} textAnchor="middle" fontSize="12" fontWeight="600" fill="#f6f6f3">
              {i + 1}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
