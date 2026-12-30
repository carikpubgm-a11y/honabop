import { useId } from "react";
import { MATERIALS, VARIANTS, type MaterialId, type Part, type WardrobeViewerProps } from "@/lib/contracts";
import { formatMm } from "@/lib/format";
import { hash01, PERSON, sectionBounds } from "./geometry";

const MEASURE = "#2b59e0";
const JOINT = "#4a443c";

/** Flat front view from the same parts: shown while 3D loads and when there is no WebGL. */
export function FrontView({
  build,
  selection,
  doorsOpen = false,
  selectedSection = null,
  onSelectSection,
  showDimensions = false,
  showPerson = false,
}: Omit<WardrobeViewerProps, "label" | "className" | "lite">) {
  const uid = useId();
  const { width: W, height: H } = build.spec;
  const variant = VARIANTS[selection.tier][selection.variant];
  const materialOf = (part: Part): MaterialId =>
    part.role === "back" ? "hdf" : part.role === "door" ? (variant.door ?? variant.front) : part.role === "front" ? variant.front : variant.body;
  const look = (material: MaterialId) => MATERIALS[material].look;
  const fill = (material: MaterialId) =>
    look(material) === "wood" ? `url(#${uid}${material})` : look(material) === "mirror" ? `url(#${uid}mirror)` : MATERIALS[material].color;

  const parts = build.parts
    .filter((p) => !(doorsOpen && p.name === "door"))
    .sort((a, b) => a.z + a.d - (b.z + b.d));
  const woods = [...new Set([variant.body, variant.front, variant.door])].filter((m): m is MaterialId => m !== null && look(m) === "wood");

  const left = showPerson ? 890 : showDimensions ? 330 : 60;
  const top = showDimensions ? 230 : 60;
  const view = `${-left} ${-top} ${W + left + 60} ${Math.max(H, showPerson ? 1700 : 0) + top + 90}`;
  const flip = (y: number) => H - y;

  return (
    <svg viewBox={view} className="absolute inset-0 h-full w-full" aria-hidden>
      <defs>
        {woods.map((id) => (
          <pattern key={id} id={`${uid}${id}`} width="96" height="1400" patternUnits="userSpaceOnUse">
            <rect width="96" height="1400" fill={MATERIALS[id].color} />
            {[8, 21, 30, 47, 58, 71, 88].map((x, i) => (
              <path
                key={x}
                d={`M${x} 0 C${x + 9} 350 ${x - 9} 1050 ${x} 1400`}
                stroke={MATERIALS[id].accent}
                strokeWidth={i % 3 === 0 ? 5 : 2.5}
                opacity={0.55}
                fill="none"
              />
            ))}
          </pattern>
        ))}
        <linearGradient id={`${uid}mirror`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#eef2f2" />
          <stop offset="0.45" stopColor="#bfc9cb" />
          <stop offset="0.55" stopColor="#e6ebeb" />
          <stop offset="1" stopColor="#aab5b8" />
        </linearGradient>
      </defs>
      <ellipse cx={W / 2} cy={H + 8} rx={W / 2 + 40} ry={26} fill={JOINT} opacity={0.25} />
      {parts.length === 0 ? (
        <rect width={W} height={H} fill="none" stroke={JOINT} strokeWidth={8} strokeDasharray="40 28" />
      ) : null}
      {parts.map((p) => {
        const material = materialOf(p);
        const glass = p.name === "door" && look(material) === "glass";
        const metal = p.role === "metal";
        const depth = p.role === "back" ? 0.78 : 1;
        return (
          <g key={p.id} style={{ filter: depth < 1 ? `brightness(${depth})` : undefined }}>
            <rect
              x={p.x + (glass ? 18 : 0)}
              y={flip(p.y + p.h) + (glass ? 18 : 0)}
              width={Math.max(1, p.w - (glass ? 36 : 0))}
              height={Math.max(1, p.h - (glass ? 36 : 0))}
              fill={metal ? "#9da1a3" : fill(material)}
              fillOpacity={glass ? 0.45 : 1}
              stroke={glass ? MATERIALS[material].accent : JOINT}
              strokeWidth={glass ? 36 : 3}
              strokeOpacity={glass ? 1 : 0.5 + 0.1 * hash01(p.id)}
            />
            {p.name === "door" ? (
              <rect
                x={p.hinge === "right" ? p.x + 32 : p.x + p.w - 44}
                y={flip(Math.max(p.y + p.h * 0.42, 860) + 192)}
                width={12}
                height={192}
                fill="#34373a"
              />
            ) : null}
            {p.name === "drawer-front" ? <rect x={p.x + p.w / 2 - 96} y={flip(p.y + p.h - 34)} width={192} height={12} fill="#34373a" /> : null}
          </g>
        );
      })}
      {parts.length > 0
        ? sectionBounds(build.parts, W).map(([from, to], i) => (
            <rect
              key={i}
              x={from}
              y={0}
              width={to - from}
              height={H}
              fill="transparent"
              stroke={selectedSection === i ? "#c9785c" : "none"}
              strokeWidth={22}
              className={onSelectSection ? "cursor-pointer" : undefined}
              onClick={onSelectSection ? () => onSelectSection(i) : undefined}
            />
          ))
        : null}
      {showPerson ? (
        <g transform={`translate(-600 ${H}) scale(1 -1)`} fill="#23262a" opacity={0.34}>
          <polygon points={PERSON.outline.map((p) => p.join(",")).join(" ")} />
          <ellipse cx={0} cy={PERSON.head.y} rx={PERSON.head.rx} ry={PERSON.head.ry} />
        </g>
      ) : null}
      {showDimensions ? (
        <g stroke={MEASURE} strokeWidth={9} fill={MEASURE} fontSize={110} fontWeight={600} textAnchor="middle">
          <path d={`M0 -70H${W}M0 -105V-35M${W} -105V-35M-70 0V${H}M-105 0H-35M-105 ${H}H-35`} fill="none" />
          <text x={W / 2} y={-110} stroke="none">
            {formatMm(W)}
          </text>
          <text transform={`translate(-120 ${H / 2}) rotate(-90)`} stroke="none">
            {formatMm(H)}
          </text>
        </g>
      ) : null}
    </svg>
  );
}
