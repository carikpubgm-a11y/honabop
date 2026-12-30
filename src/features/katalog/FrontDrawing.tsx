import { useId } from "react";
import { MATERIALS, type FurnitureBuild, type MaterialId, type RoomStyle, type TierSelection } from "@/lib/contracts";
import { appliancesOf } from "@/lib/engine";
import { piecesOf } from "@/features/viewer3d/pieces";
import { handleBars } from "@/features/viewer3d/room-furniture-handles";
import { topOf } from "@/features/viewer3d/room-shape";
import { ROOM_LOOKS } from "@/features/viewer3d/room-styles";

const JOINT = "#4a443c";
/** What closed doors hide. Left out, the drawing is a third of the size. */
const HIDDEN = new Set(["shelf", "rail", "divider", "drawer-front", "drawer-side", "drawer-inner-front", "drawer-back", "drawer-bottom", "drawer-liner"]);

interface FrontDrawingProps {
  build: FurnitureBuild;
  selection: TierSelection;
  /** Stands on the floor of this room. Without it only the furniture is drawn. */
  room?: RoomStyle;
  /** Width by height of the drawing when it stands in a room. */
  ratio?: number;
  /** Fixed millimetres per drawing instead: neighbours are then at one scale. */
  field?: { width: number; height: number };
  /** Empty: decoration next to words that say the same. */
  label?: string;
  className?: string;
}

/**
 * The front of the furniture from the engine's own boards, in millimetres and
 * in its colours. Made on the server, so it is there before any script or
 * picture and costs the phone nothing.
 */
export function FrontDrawing({ build, selection, room, ratio = 1.5, field, label, className }: FrontDrawingProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const { width: W, height: H } = build.spec;
  const top = topOf(build);
  const pieces = piecesOf(build, selection);
  const doors = pieces.filter(({ part }) => part.name === "door");
  // A wardrobe behind solid doors: nothing inside is seen. Glass shows everything.
  const sealed = doors.length > 0 && !doors.some(({ finish }) => finish === "glass-alu") && doors.reduce((sum, { part }) => sum + part.w * part.h, 0) > W * H * 0.8;
  const drawn = pieces
    .filter(({ part }) => !(sealed && HIDDEN.has(part.name)) && part.name !== "drawer-side" && part.name !== "drawer-bottom")
    .sort((a, b) => a.part.z + a.part.d - (b.part.z + b.part.d));
  const shown = new Set(drawn.map(({ part }) => part.id));
  const bars = handleBars(build).filter(({ partId }) => shown.has(partId));
  const woods = [...new Set(drawn.map(({ finish }) => finish))].filter((f): f is MaterialId => f in MATERIALS && MATERIALS[f as MaterialId].look === "wood");
  const fill = (finish: string) => {
    if (!(finish in MATERIALS)) return "#9da1a3";
    const { look, color } = MATERIALS[finish as MaterialId];
    return look === "wood" ? `url(#${uid}${finish})` : look === "mirror" ? `url(#${uid}mirror)` : color;
  };

  const box = (() => {
    if (field) return { x: (W - field.width) / 2, y: H - field.height, w: field.width, h: field.height };
    if (!room) return { x: -20, y: H - top - 20, w: W + 40, h: top + 40 };
    const low = top < 1300;
    let h = low ? Math.max(top + 950, 1500) : top * 1.24;
    let w = h * ratio;
    if (w < W * 1.16) [w, h] = [W * 1.16, (W * 1.16) / ratio];
    return { x: (W - w) / 2, y: H + h * 0.12 - h, w, h };
  })();
  const look = room ? ROOM_LOOKS[room] : null;
  const f = (value: number) => Math.round(value * 10) / 10;

  return (
    <svg
      viewBox={`${f(box.x)} ${f(box.y)} ${f(box.w)} ${f(box.h)}`}
      preserveAspectRatio={room ? "xMidYMax slice" : "xMidYMax meet"}
      className={className}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      <defs>
        {woods.map((id) => (
          <pattern key={id} id={`${uid}${id}`} width="620" height="2600" patternUnits="userSpaceOnUse">
            <rect width="620" height="2600" fill={MATERIALS[id].color} />
            <image href={`/textures/${id}.webp`} width="620" height="2600" preserveAspectRatio="none" />
          </pattern>
        ))}
        <linearGradient id={`${uid}mirror`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#eef2f2" />
          <stop offset="0.45" stopColor="#bfc9cb" />
          <stop offset="0.55" stopColor="#e6ebeb" />
          <stop offset="1" stopColor="#aab5b8" />
        </linearGradient>
      </defs>
      {look ? (
        <>
          <rect x={box.x - 5000} y={box.y - 5000} width={box.w + 10000} height={H + 5000 - box.y} fill={look.back} />
          <rect x={box.x - 5000} y={H - 70} width={box.w + 10000} height="70" fill={look.trim} />
          <rect x={box.x - 5000} y={H} width={box.w + 10000} height="5000" fill={look.floor.color} />
          <ellipse cx={W / 2} cy={H + 8} rx={W * 0.53} ry="26" fill={JOINT} opacity="0.35" />
        </>
      ) : null}
      {drawn.map(({ part, finish }) => {
        const glass = finish === "glass-alu";
        const edge = glass ? 18 : 0;
        return (
          <rect
            key={part.id}
            x={part.x + edge}
            y={H - part.y - part.h + edge}
            width={Math.max(1, part.w - 2 * edge)}
            height={Math.max(1, part.h - 2 * edge)}
            fill={fill(finish)}
            fillOpacity={glass ? 0.45 : undefined}
            stroke={glass ? MATERIALS["glass-alu"].accent : JOINT}
            strokeWidth={glass ? 36 : 1}
            strokeOpacity={glass ? undefined : 0.65}
            vectorEffect={glass ? undefined : "non-scaling-stroke"}
            opacity={part.role === "back" ? 0.86 : undefined}
          />
        );
      })}
      {build.hardwareItems
        .filter((item) => item.type === "leg")
        .flatMap((item) => item.places.map(({ id, box: b }) => <path key={id} d={`M${b.x + 4} ${H - b.y - b.h}h${b.w - 8}l-6 ${b.h}h${20 - b.w}z`} fill="#34373a" />))}
      {appliancesOf(build).map(({ type, x, y, w, h }) =>
        type === "sink" ? (
          <path key={`${type}${x}`} d={`M${x + w / 2 - 80} ${H - y - h}v-260a60 60 0 0 1 120 0v30`} fill="none" stroke="#8d9296" strokeWidth="22" />
        ) : type === "hob" ? (
          <rect key={`${type}${x}`} x={x} y={H - y - h - 14} width={w} height={14} fill="#25282b" />
        ) : (
          <rect key={`${type}${x}`} x={x} y={H - y - h} width={w} height={h} rx="6" fill={type === "hood" || type === "dishwasher" ? "#c3c6c8" : "#25282b"} stroke={JOINT} strokeWidth="3" />
        ),
      )}
      {bars.map(({ partId, box: b }) => (
        <rect key={`${partId}h`} x={b.x} y={H - b.y - b.h} width={b.w} height={b.h} fill="#34373a" />
      ))}
    </svg>
  );
}
