import { MATERIALS, type Design } from "@/lib/contracts";
import { buildFurniture, numberParts, specForSelection } from "@/lib/engine";
import { formatNumber } from "@/lib/format";

/** The furniture from the front without its doors, with width and height as on a drawing. One unit is one millimetre. */
export function FrontSizes({ design, className }: { design: Design; className?: string }) {
  const build = buildFurniture(specForSelection(design.spec, design.selection));
  const { width, height } = build.spec;
  const parts = build.parts.filter(({ role }) => role !== "door").sort((a, b) => a.z + a.d - (b.z + b.d));
  const materials = new Map(numberParts(build, design.selection).flatMap(({ partIds, material }) => partIds.map((id) => [id, material] as const)));
  const colour = (id: string) => MATERIALS[materials.get(id)!]?.color ?? "#565b61";
  const [gap, tick, room] = [150, 34, 400];
  return (
    <svg aria-hidden viewBox={`${-room} ${-room} ${width + room + 20} ${height + room + 20}`} className={className}>
      {parts.map(({ id, x, y, w, h }) => (
        <rect key={id} x={x} y={height - y - h} width={w} height={h} fill={colour(id)} stroke="#23262a" strokeWidth="7" />
      ))}
      <g stroke="var(--color-measure)" strokeWidth="9">
        <path d={`M0 ${-gap}H${width}M0 -30V${-gap - 40}M${width} -30V${-gap - 40}M${-gap} 0V${height}M-30 0H${-gap - 40}M-30 ${height}H${-gap - 40}`} />
        {[
          [0, -gap],
          [width, -gap],
          [-gap, 0],
          [-gap, height],
        ].map(([x, y]) => (
          <path key={`${x} ${y}`} d={`M${x! - tick} ${y! + tick}L${x! + tick} ${y! - tick}`} strokeWidth="14" />
        ))}
      </g>
      <g className="display text-[190px] max-md:text-[250px]" fill="var(--color-measure)"  textAnchor="middle">
        <text x={width / 2} y={-gap - 45}>
          {formatNumber(width)}
        </text>
        <text transform={`translate(${-gap - 45} ${height / 2}) rotate(-90)`}>{formatNumber(height)}</text>
      </g>
    </svg>
  );
}
