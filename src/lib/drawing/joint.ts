import type { FurnitureBuild, HardwareItem, HardwarePlace, HardwareType } from "@/lib/contracts";
import { drillHoles } from "@/lib/engine";
import { boxesOf } from "@/lib/explode/shapes";
import { INK, n, path } from "./svg";

/**
 * A joint cut through its fastener, large and in a circle: which board the screw goes through and how deep it sits
 * in the next one. Nothing is made up here: boards and fastener are cut where they really are.
 */
export const LENS = 12;

/** Joints worth a closer look, the most telling first. */
export const JOINTS: readonly HardwareType[] = ["confirmat", "wall-bracket", "hinge", "slide-pair", "shelf-pin", "cam", "dowel", "back-nail", "unit-bolt", "worktop-screw"];

const STEEL = "#767d83";
const BEECH = "#c08a4c";
const PALE = "#b9bfc4";
const BOARD = "#f3ead9";
/** Half of what has to be seen around fittings that are not a plain screw, mm. */
const FIELD: Partial<Record<HardwareType, number>> = { hinge: 48, "slide-pair": 30, cam: 30 };

type P2 = readonly [number, number];

export function jointLens(build: FurnitureBuild, item: HardwareItem, among: ReadonlySet<string>): { svg: string; denominator: number } | null {
  const [axisOf, sizes] = [(place: HardwarePlace) => place.axis.findIndex((v) => Math.abs(v) > 0.5) as 0 | 1 | 2, ["w", "h", "d"] as const];
  const boards = new Map(build.parts.map((p) => [p.id, p]));
  for (const place of item.places) {
    if (!among.has(place.id)) continue;
    const own = place.joins.flatMap((a) => (a.kind === "part" && boards.has(a.id) ? [boards.get(a.id)!] : []));
    const bracket = item.type === "wall-bracket";
    if (own.length < (bracket ? 1 : 2) && item.type !== "shelf-pin") continue;
    const along = bracket || item.type === "hinge" ? 2 : axisOf(place);
    // Cut across the thin side of the board that is met end on.
    const across = ([0, 1, 2] as const).filter((i) => i !== along);
    const thin = (i: 0 | 1 | 2) => Math.min(...own.map((p) => p[sizes[i]]));
    const cross = bracket || item.type === "shelf-pin" || item.type === "slide-pair" ? 1 : item.type === "hinge" ? 0 : across.reduce((a, b) => (thin(b) < thin(a) ? b : a));
    const depth = ([0, 1, 2] as const).find((i) => i !== along && i !== cross)!;
    // Of a pair of runners the one on the wall of the carcass.
    const box = item.type === "slide-pair" ? boxesOf(item, place).reduce((a, b) => (gap(b, own) < gap(a, own) ? b : a)) : place.box;
    const middle = [box.x + box.w / 2, box.y + box.h / 2, box.z + box.d / 2] as const;
    // Height stays up. Seen from the front, from the right or from above.
    const [h, v] = along === 1 || cross === 1 ? ([along === 1 ? cross : along, 1] as const) : ([Math.min(along, cross), Math.max(along, cross)] as const);
    const flat = (at: readonly number[]): P2 => [h === 2 ? middle[2] - at[2]! : at[h]! - middle[h]!, v === 1 ? middle[1] - at[1]! : at[v]! - middle[v]!];

    const reach = bracket ? 40 : (FIELD[item.type] ?? item.length / 2 + 4);
    const denominator = [1, 2, 2.5, 4, 5].find((s) => LENS * s >= reach) ?? 5;
    const half = LENS * denominator;
    const line = 0.22 * denominator;
    const box2 = (lo: readonly number[], hi: readonly number[], fill: string) => {
      const [[x1, y1], [x2, y2]] = [flat(lo), flat(hi)];
      const [l, r, t, b] = [Math.max(-half - 9, Math.min(x1, x2)), Math.min(half + 9, Math.max(x1, x2)), Math.max(-half - 9, Math.min(y1, y2)), Math.min(half + 9, Math.max(y1, y2))];
      return r > l && b > t ? `<path d="${path([[l, t], [r, t], [r, b], [l, b]])}" fill="${fill}" stroke="${INK}" stroke-width="${n(line)}"/>` : "";
    };
    const cut = build.parts.filter((p) => {
      const lo = [p.x, p.y, p.z];
      return lo[depth]! <= middle[depth] && lo[depth]! + p[sizes[depth]] >= middle[depth];
    });
    let svg = cut.map((p) => box2([p.x, p.y, p.z], [p.x + p.w, p.y + p.h, p.z + p.d], p.role === "back" ? "#d8ccb8" : BOARD)).join("");
    if (bracket) {
      // The wall, and the two legs of the angle with their screws.
      const [x0] = flat([0, 0, 0]);
      const lines = Array.from({ length: 24 }, (_, i) => path([[x0, -half - 60 + i * 9], [x0 + 60, -half - 120 + i * 9]], false)).join("");
      svg = `<path d="${path([[x0, -half], [half, -half], [half, half], [x0, half]])}" fill="#e7e4dd"/><path d="${lines}" stroke="#a9aba9" stroke-width="${n(line * 0.7)}"/><path d="${path([[x0, -half], [x0, half]], false)}" stroke="${INK}" stroke-width="${n(line * 1.4)}"/>${svg}`;
      const [l, r] = [flat([0, 0, box.z + box.d])[0], flat([0, 0, box.z])[0]];
      const [t, b] = [flat([0, box.y + box.h, 0])[1], flat([0, box.y, 0])[1]];
      svg += `<path d="${path([[l, t], [r, t], [r, b], [r - 2.5, b], [r - 2.5, t + 2.5], [l, t + 2.5]])}" fill="${STEEL}" stroke="${INK}" stroke-width="${n(line * 0.7)}"/>`;
      for (const other of build.hardwareItems.filter((one) => one.type === "wall-bracket-screw"))
        for (const screw of other.places) if (screw.joins.some((a) => a.kind === "place" && a.id === place.id)) svg += fastener(other, flat(screw.at), turnOf(screw), line);
    } else if (item.type === "hinge") {
      // Cup in the door, arm, plate on the side.
      const [door, side] = [own.find((p) => p.name === "door"), own.find((p) => p.name !== "door")];
      const cup = door && drillHoles(build, door.id).filter((hole) => hole.diameter === 35).sort((a, b) => Math.abs(a.at[1] - middle[1]) - Math.abs(b.at[1] - middle[1]))[0];
      if (!door || !side || !cup) continue;
      const left = side.x + side.w / 2 < box.x;
      const [face, k] = left ? [side.x + side.w, 1] : [side.x, -1];
      const bar = (x1: number, x2: number, z1: number, z2: number, fill: string) => box2([Math.min(x1, x2), 0, z1], [Math.max(x1, x2), 0, z2], fill);
      svg += bar(face, face + 3 * k, box.z, box.z + 36, STEEL) + bar(cup.at[0] - 17.5, cup.at[0] + 17.5, door.z, door.z + 12, STEEL) + bar(face + 3 * k, face + 11 * k, box.z + 5, door.z, PALE) + bar(face + 3 * k, cup.at[0] + 10 * k, door.z - 6, door.z, PALE);
    } else if (item.type === "slide-pair") {
      // The half on the wall is darker than the half on the drawer.
      const wall = own.find((p) => p.name !== "drawer-side");
      const outer = !!wall && wall.x + wall.w / 2 < box.x + box.w / 2;
      const [x1, xm, x2] = [box.x, box.x + box.w / 2, box.x + box.w];
      const [t, b] = [box.y + box.h, box.y];
      svg += box2([x1, b, 0], [xm, t, 0], outer ? STEEL : PALE) + box2([xm, b, 0], [x2, t, 0], outer ? PALE : STEEL);
      const drawn = new Set<string>();
      for (const other of build.hardwareItems.filter((one) => one.type === "slide-screw"))
        for (const screw of other.places) {
          const at = flat(screw.at);
          if (!screw.joins.some((a) => a.kind === "place" && a.id === place.id) || Math.abs(at[0]) > 20 || drawn.has(String(screw.axis))) continue;
          drawn.add(String(screw.axis));
          svg += fastener(other, at, turnOf(screw), line);
        }
    } else if (item.type === "cam") {
      // The disc is turned in the face of one board and pulls the bolt that stands in the other.
      const up = place.axis[along]! > 0 ? 1 : -1;
      const at = (a: number, off: number) => flat([0, 1, 2].map((i) => (i === along ? place.at[i]! + up * a : i === cross ? middle[i]! + off : middle[i]!)));
      const poly = (list: P2[], fill: string) => `<path d="${path(list)}" fill="${fill}" stroke="${INK}" stroke-width="${n(line * 0.8)}" stroke-linejoin="round"/>`;
      const deep = [box.w, box.h, box.d][cross]! / 2;
      svg += poly([at(0, -3), at(item.length + 11, -3), at(item.length + 11, 3), at(0, 3)], PALE) + poly([at(-7.5, -deep), at(7.5, -deep), at(7.5, deep), at(-7.5, deep)], STEEL);
    } else svg += fastener(item, flat(place.at), turnOf(place), line);

    const ring = half - line;
    // White around the circle instead of a clip path: those need names, and names meet on a page with many drawings.
    const outside = `M${-half - 9} ${-half - 9}H${half + 9}V${half + 9}H${-half - 9}ZM${n(-ring)} 0A${n(ring)} ${n(ring)} 0 1 0 ${n(ring)} 0A${n(ring)} ${n(ring)} 0 1 0 ${n(-ring)} 0Z`;
    return {
      denominator,
      svg: `<svg data-lens="${item.key}" x="0" y="0" width="${LENS * 2}" height="${LENS * 2}" viewBox="${-half} ${-half} ${half * 2} ${half * 2}"><path d="M${-half} ${-half}H${half}V${half}H${-half}Z" fill="#fff"/>${svg}<path d="${outside}" fill="#fff" fill-rule="evenodd"/><circle r="${n(ring)}" stroke="#2b59e0" stroke-width="${n(line * 1.5)}"/></svg>`,
    };

    function turnOf({ axis }: HardwarePlace): P2 {
      const [a, b] = [flat(middle), flat([middle[0] + axis[0], middle[1] + axis[1], middle[2] + axis[2]])];
      return [b[0] - a[0], b[1] - a[1]];
    }
  }
  return null;
}

/** Between a runner and the nearest board of the carcass. */
const gap = (box: HardwarePlace["box"], own: FurnitureBuild["parts"]) => Math.min(...own.filter((p) => p.name !== "drawer-side").map((p) => Math.min(Math.abs(p.x + p.w - box.x), Math.abs(box.x + box.w - p.x))));

/** Side view of a screw, a nail, a pin or a dowel, from its head along its way. */
function fastener({ type, diameter, length }: HardwareItem, [x, y]: P2, [ux, uy]: P2, line: number): string {
  const p = (along: number, off: number): P2 => [x + ux * along - uy * off, y + uy * along + ux * off];
  const both = (list: readonly P2[]) => path([...list.map(([a, o]) => p(a, o)), ...list.map(([a, o]) => p(a, -o)).reverse()]);
  const r = diameter / 2;
  const ink = `stroke="${INK}" stroke-width="${n(line * 0.8)}" stroke-linejoin="round"`;
  if (type === "dowel") {
    const ribs = [-0.4, 0.4].map((k) => path([p(2, r * k), p(length - 2, r * k)], false)).join("");
    return `<path d="${both([[0, r - 1], [1, r], [length - 1, r], [length, r - 1]])}" fill="${BEECH}" ${ink}/><path d="${ribs}" stroke="#8a5d2c" stroke-width="${n(line * 0.6)}"/>`;
  }
  if (type === "shelf-pin") return `<path d="${both([[0, r], [length, r]])}" fill="${STEEL}" ${ink}/>`;
  if (type === "back-nail") return `<path d="${both([[0, r * 2.2], [1, r * 2.2], [1, r], [length - 3, r], [length, 0]])}" fill="${STEEL}" ${ink}/>`;
  if (type === "unit-bolt") return `<path d="${both([[0, r * 1.9], [2.5, r * 1.9], [2.5, r], [length - 2.5, r], [length - 2.5, r * 1.9], [length, r * 1.9]])}" fill="${STEEL}" ${ink}/>`;
  const [head, core] = [r * (type === "confirmat" ? 1.45 : 1.9), r * 0.72];
  const from = Math.min(length * 0.36, 14);
  const pitch = Math.max(1.6, diameter * 0.45);
  const thread: P2[] = [];
  for (let a = from; a < length - r * 1.6; a += pitch) thread.push([a, core], [a + pitch / 2, r]);
  return `<path d="${both([[0, head], [head - core, core], [from, core], ...thread, [length - r * 1.4, core], [length, 0]])}" fill="${STEEL}" ${ink}/>`;
}
