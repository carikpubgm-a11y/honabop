import { BoxGeometry, BufferGeometry, CylinderGeometry, Float32BufferAttribute, LatheGeometry, Matrix4, Quaternion, Vector2, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Finish, FurnitureBuild, HardwareItem, HardwarePlace, HardwareType, TierSelection } from "@/lib/contracts";
import { hingeSolids } from "@/lib/engine";
import { boxesOf, isRound } from "@/lib/explode/shapes";
import { boardGeometry } from "./boards";
import { handleFinish, piecesOf } from "./pieces";

type Box = HardwarePlace["box"];

/** Equal fasteners of one shape and one way of lying: drawn with a single InstancedMesh. */
export interface HardwareGroup {
  key: string;
  type: HardwareType;
  finish: Finish | "beech";
  geometry: BufferGeometry;
  /** One entry per copy. A pair of runners is one place with two copies. */
  copies: { placeId: string; matrix: Matrix4 }[];
}

const UP = new Vector3(0, 1, 0);

const FINISH: Partial<Record<HardwareType, Finish | "beech">> = { dowel: "beech", leg: "rubber", "plinth-clip": "rubber", "rail-holder": "metal-light" };

/** Every fastener of the build, once. Shapes come from the size on the box, places from the engine. */
export function hardwareGroups(build: FurnitureBuild, selection: TierSelection, options: { lite: boolean }): HardwareGroup[] {
  const groups = new Map<string, HardwareGroup>();
  const fronts = new Map(piecesOf(build, selection).map(({ part, finish }) => [part.id, finish]));
  for (const item of build.hardwareItems)
    for (const place of item.places) {
      const { id, at, axis, box, joins } = place;
      const host = joins.find((anchor) => anchor.kind === "part");
      const finish = item.type === "handle" ? handleFinish(host && fronts.get(host.id)) : (FINISH[item.type] ?? "zinc");
      const put = (shape: string, make: () => BufferGeometry, matrix: Matrix4) => {
        const name = `${item.key}|${finish}|${shape}`;
        let group = groups.get(name);
        if (!group) groups.set(name, (group = { key: item.key, type: item.type, finish, geometry: make(), copies: [] }));
        group.copies.push({ placeId: id, matrix });
      };
      if (item.type === "rail-holder" || (isRound(item.type) && item.type !== "cam")) {
        const turn = new Quaternion().setFromUnitVectors(UP, new Vector3(...axis));
        put("", () => turned(item, options.lite), new Matrix4().compose(new Vector3(...at), turn, new Vector3(1, 1, 1)));
        continue;
      }
      // A fitting is built where it stands, around its own corner, so left and right ones come out right.
      for (const [i, own] of boxesOf(item, place).entries()) {
        const from = (v: Vec): Vec => [v[0] - own.x, v[1] - own.y, v[2] - own.z];
        const shape = JSON.stringify([i, own.w, own.h, own.d, from(at), axis]);
        put(shape, () => fitting(item, { ...place, at: from(at), box: { ...own, x: 0, y: 0, z: 0 } }, i, box), new Matrix4().makeTranslation(own.x, own.y, own.z));
      }
    }
  return [...groups.values()];
}

/* ---------------------------- Turned things ---------------------------- */

/** Along +y from the head (y = 0) to the tip, whatever the size. */
function turned({ type, diameter, length }: HardwareItem, lite: boolean): BufferGeometry {
  const r = diameter / 2;
  const around = lite ? 8 : 14;
  switch (type) {
    case "dowel":
      return lathe([[0, 0], [r - 1, 0], [r, 1.2], [r, length - 1.2], [r - 1, length], [0, length]], around);
    case "back-nail":
      return lathe([[0, 0], [r * 2.3, 0], [r * 2.3, 0.8], [r, 1], [r, length - 3], [0, length]], lite ? 5 : 8);
    // The shelf lies on the first part, the rest is in the panel.
    case "shelf-pin":
      return lathe([[0, 0], [r - 0.4, 0], [r, 0.5], [r, length - 8], [r * 1.6, length - 8], [r * 1.6, length - 7], [r, length - 7], [r, length - 0.6], [0, length]], around);
    // Flange on the panel, ring around the end of the rail.
    case "rail-holder": {
      const deep = length;
      return lathe([[0, 0], [18.5, 0], [18.5, -2.5], [15.5, -3.2], [15.5, -deep], [12.8, -deep], [12.8, -3.2], [0, -3.2]], lite ? 14 : 28);
    }
    case "confirmat":
      return screw({ r, length, head: [r * 1.42, 5.2], shank: 0.2, pitch: 3.4, core: 0.66, socket: 2 }, lite);
    case "unit-bolt":
    case "handle-screw":
      return screw({ r, length, head: [r * 2, 2.4], shank: 0.06, pitch: 1, core: 0.84, socket: 1, flat: true }, lite);
    default:
      return screw({ r, length, head: [r * 1.95, r * 1.5], shank: 0.12, pitch: Math.max(1.3, r * 0.95), core: 0.62, socket: 1 }, lite);
  }
}

const lathe = (points: [number, number][], around: number) => {
  // LatheGeometry is lit from outside when the outline runs upwards.
  const up = points.at(-1)![1] >= points[0]![1];
  return creased(new LatheGeometry((up ? points : [...points].reverse()).map(([x, y]) => new Vector2(x, y)), around));
};

/** Corners of the outline stay sharp, the round of it stays smooth. */
function creased(geometry: LatheGeometry): BufferGeometry {
  const { points, segments } = geometry.parameters;
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let k = 0; k + 1 < points.length; k++) {
    const [a, b] = [points[k]!, points[k + 1]!];
    const [nx, ny] = [b.y - a.y, a.x - b.x];
    const l = Math.hypot(nx, ny) || 1;
    const first = position.length / 3;
    for (let s = 0; s <= segments; s++) {
      const turn = (s / segments) * Math.PI * 2;
      const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
      for (const p of [a, b]) {
        position.push(p.x * sin, p.y, p.x * cos);
        normal.push((nx / l) * sin, ny / l, (nx / l) * cos);
        uv.push(s / segments, p.y / 100);
      }
      if (s < segments) {
        const i = first + s * 2;
        index.push(i, i + 2, i + 1, i + 1, i + 2, i + 3);
      }
    }
  }
  geometry.dispose();
  return build(position, normal, uv, index);
}

function build(position: number[], normal: number[], uv: number[], index: number[]) {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normal, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

interface ScrewShape {
  r: number;
  length: number;
  /** Radius and height of the head. */
  head: [number, number];
  /** Share of the length without thread. */
  shank: number;
  pitch: number;
  /** Radius under the thread, share of `r`. */
  core: number;
  /** Radius of the hole for the key. */
  socket: number;
  /** Cylinder head and flat end instead of a countersunk head and a point. */
  flat?: boolean;
}

/** A real thread: one ridge that winds around the core. */
function screw({ r, length, head: [headR, headH], shank, pitch, core, socket, flat }: ScrewShape, lite: boolean): BufferGeometry {
  const around = lite ? 7 : 14;
  const from = Math.max(headH, length * shank);
  const point = flat ? 0.6 : r * 2.2;
  const inner = r * core;
  const head = lathe(
    [[0, headH * 0.55], [socket, headH * 0.55], [socket * 1.1, 0], [headR * 0.94, 0], [headR, 0.4], ...(flat ? ([[headR, headH], [inner, headH]] as [number, number][]) : ([[headR, 0.9], [inner * 1.15, headH]] as [number, number][])), [inner * 1.15, from], [inner, from + 0.2]],
    around + 2,
  );
  const rows = Math.ceil(((length - from) / pitch) * (lite ? 2 : 5));
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let k = 0; k <= rows; k++) {
    const y = from + ((length - from) * k) / rows;
    // Runs in after the shank, runs out into the point.
    const full = Math.min(1, (y - from) / pitch, (length - y) / point);
    const thin = Math.min(1, (length - y) / point);
    for (let s = 0; s < around; s++) {
      const share = s / around;
      const phase = (((y / pitch - share) % 1) + 1) % 1;
      const ridge = Math.max(0, 1 - Math.abs(phase - 0.5) * 3.2);
      const radius = inner * thin + (r - inner) * ridge * Math.max(0, full);
      position.push(Math.sin(share * 2 * Math.PI) * radius, y, Math.cos(share * 2 * Math.PI) * radius);
      uv.push(share, y / 100);
      if (k === rows) continue;
      const [a, b] = [k * around + s, k * around + ((s + 1) % around)];
      index.push(a, b, a + around, a + around, b, b + around);
    }
  }
  const thread = build(position, new Array<number>(position.length).fill(0), uv, index);
  thread.computeVertexNormals();
  return join([head, thread]);
}

/* ------------------------------- Fittings ------------------------------- */

type Vec = readonly [number, number, number];

function join(parts: BufferGeometry[]): BufferGeometry {
  const merged = mergeGeometries(parts);
  if (!merged) throw new Error("Shapes of a fastener do not fit together");
  for (const part of parts) part.dispose();
  return merged;
}

/** Plate or bar with softened edges between two corners. */
function bar(x: number, y: number, z: number, w: number, h: number, d: number, bevel = 1): BufferGeometry {
  return boardGeometry({ id: "", w, h, d, grain: "x" }, bevel).translate(x + w / 2, y + h / 2, z + d / 2);
}
/** Cylinder between two points of one axis. */
function pipe(axis: 0 | 1 | 2, at: Vec, length: number, r: number, around = 20, r2 = r): BufferGeometry {
  const c = new CylinderGeometry(r2, r, length, around).translate(0, length / 2, 0);
  if (axis === 0) c.rotateZ(-Math.PI / 2);
  if (axis === 2) c.rotateX(Math.PI / 2);
  return c.translate(...at);
}

/** `place` is moved so that the corner of its box is 0. */
function fitting({ type, diameter }: HardwareItem, place: HardwarePlace, side: number, whole: Box): BufferGeometry {
  const { at, axis, box } = place;
  const { w, h, d } = box;
  switch (type) {
    case "hinge": {
      const [, cup] = hingeSolids(place);
      // The plate lies on the panel, the arm carries the cup over to the door.
      const left = at[0] > w / 2;
      const plate = left ? 0 : w - 3;
      const arm = left ? 2 : 1;
      const mid = h / 2;
      const flange = cup.w * 0.62;
      const reach = Math.max(0, left ? at[0] - w : -at[0]);
      return join([
        bar(plate, 0, d * 0.12, 3, h, 14, 1),
        bar(plate, mid - 9, 2, 3, 18, d * 0.62, 1),
        bar(arm, mid - 6.5, 0, w - 3, 13, d - 1, 2),
        bar(left ? arm : arm - reach, mid - 6, d - 12, w - 3 + reach, 12, 9, 2),
        bar(at[0] - flange / 2, cup.y, cup.z, flange, cup.h, 2, 0.8),
        pipe(2, [at[0], at[1], cup.z], cup.d, cup.w / 2, 24, cup.w / 2 - 0.6),
      ]);
    }
    // Two channels, one in the other. The open side looks at the drawer.
    case "slide-pair": {
      const inside = side === 0;
      const web = inside ? 0 : w - 1.6;
      const lip = inside ? 0 : w - 9;
      const own = inside ? w - 1.6 : 0;
      const middle = inside ? 4 : w - 5.6;
      void whole;
      return join([
        bar(web, 0, 0, 1.6, h, d, 0.4),
        bar(lip, 0, 0, 9, 1.6, d, 0.4),
        bar(lip, h - 1.6, 0, 9, 1.6, d, 0.4),
        bar(middle, 6, 8, 1.6, h - 12, d - 8, 0.4),
        bar(inside ? 4 : 2, 6, 8, w - 6, 1.6, d - 8, 0.4),
        bar(inside ? 4 : 2, h - 7.6, 8, w - 6, 1.6, d - 8, 0.4),
        bar(own, 11, 14, 1.6, h - 22, d - 14, 0.4),
      ]);
    }
    case "handle": {
      const upright = h > w;
      const long = upright ? h : w;
      const thick = upright ? w : h;
      const foot = 4;
      const grip = 9;
      const post = (along: number) =>
        upright ? pipe(2, [w / 2, along, 0], d - grip + 1, thick * 0.42, 16) : pipe(2, [along, h / 2, 0], d - grip + 1, thick * 0.42, 16);
      return join([
        upright ? bar(0, 0, d - grip, thick, long, grip, 2.6) : bar(0, 0, d - grip, long, thick, grip, 2.6),
        post(foot),
        post(long - foot),
      ]);
    }
    case "wall-bracket":
      return join([bar(0, 0, 0, w, h, 2.5, 0.6), bar(0, h - 2.5, 0, w, 2.5, d, 0.6), bar(w / 2 - 1.5, h * 0.3, 1, 3, h * 0.65, d * 0.6, 0.6)]);
    case "leg": {
      const r = Math.min(w, d) / 2;
      return join([
        bar(w * 0.1, h - 4, d * 0.1, w * 0.8, 4, d * 0.8, 1),
        pipe(1, [w / 2, 10, d / 2], h - 13, r * 0.62, 20, r * 0.72),
        pipe(1, [w / 2, 0, d / 2], 11, r * 0.92, 24, r * 0.72),
      ]);
    }
    case "cam": {
      // Disc in the face of one board, bolt through its edge into the other.
      const way = axis.findIndex((v) => v !== 0) as 0 | 1 | 2;
      const size = [w, h, d];
      const across = ([0, 1, 2] as const).filter((a) => a !== way).reduce((best, a) => (size[a]! < size[best]! ? a : best));
      const r = Math.min(...([0, 1, 2] as const).filter((a) => a !== across && a !== way).map((a) => size[a]!)) / 2;
      const disc: [number, number, number] = [...at];
      disc[across] = 0;
      const bolt: [number, number, number] = [...at];
      bolt[across] = size[across]! / 2;
      bolt[way] = axis[way]! > 0 ? at[way]! : 0;
      const length = axis[way]! > 0 ? size[way]! - at[way]! : at[way]!;
      return join([pipe(across, disc, size[across]!, Math.min(r, diameter / 2 || r), 20), pipe(way, bolt, length, 3, 10)]);
    }
    default:
      return join([new BoxGeometry(w, h, d).translate(w / 2, h / 2, d / 2)]);
  }
}
