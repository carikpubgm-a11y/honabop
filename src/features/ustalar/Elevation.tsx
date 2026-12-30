import type { FurnitureBuild } from "@/lib/contracts";

const FILL: Record<string, string> = { body: "#ffffff", front: "#c79a63", door: "#c79a63", back: "#ebeae4", metal: "#565b61" };

/** Front view without doors: every rectangle is a part of the build, back to front. One unit is one millimetre. */
export function Elevation({ build, className }: { build: FurnitureBuild; className?: string }) {
  const { width, height } = build.spec;
  const parts = build.parts.filter(({ role }) => role !== "door").sort((a, b) => a.z + a.d - (b.z + b.d));
  return (
    <svg aria-hidden viewBox={`-8 -8 ${width + 16} ${height + 16}`} className={className}>
      {parts.map(({ id, role, x, y, w, h }) => (
        <rect key={id} x={x} y={height - y - h} width={w} height={h} fill={FILL[role]} stroke="#23262a" strokeWidth="10" />
      ))}
    </svg>
  );
}
