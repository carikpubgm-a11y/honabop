import type { Part } from "@/lib/contracts";

/** Vertex data for many boxes at once: one draw call per material. */
export interface MeshData {
  position: number[];
  normal: number[];
  /** Texture coordinates, 1 unit = one repeat of the wood texture. */
  uv: number[];
  color: number[];
  /** Millimetres from the face corner (xy) and the face size (zw), for edge lines. */
  face: number[];
  index: number[];
}

export interface Box {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
}

/** Size of one repeat of the wood texture, across and along the grain. */
export const WOOD_TILE_MM = { across: 620, along: 2600 };

export const emptyMesh = (): MeshData => ({ position: [], normal: [], uv: [], color: [], face: [], index: [] });

/** Stable 0..1 number from a part id, so the grain differs per part but never flickers. */
export function hash01(id: string, salt = 0): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

type Axis = 0 | 1 | 2;
const AXIS: Record<Part["grain"], Axis> = { x: 0, y: 1, z: 2 };

export function addBox(
  mesh: MeshData,
  box: Box,
  options: {
    id: string;
    grain: Part["grain"];
    /** Brightness at a point of a face: fake light falloff inside the wardrobe. */
    shade?: (point: readonly number[], axis: Axis, sign: 1 | -1) => number;
  },
) {
  const min = [box.x, box.y, box.z];
  const size = [box.w, box.h, box.d];
  const grain = AXIS[options.grain];
  const u0 = hash01(options.id, 1);
  const v0 = hash01(options.id, 2);
  const tint = 0.965 + 0.07 * hash01(options.id, 3);

  for (const axis of [0, 1, 2] as const) {
    for (const sign of [1, -1] as const) {
      const others = ([0, 1, 2] as const).filter((a) => a !== axis);
      // Along the grain if the face shows it, otherwise (end of the board) any axis.
      const along = others.includes(grain) ? grain : others[0]!;
      const across = others.find((a) => a !== along)!;
      const start = mesh.position.length / 3;
      for (const [s, t] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) {
        const p = [0, 0, 0];
        p[axis] = min[axis]! + (sign === 1 ? size[axis]! : 0);
        p[across] = min[across]! + s * size[across]!;
        p[along] = min[along]! + t * size[along]!;
        mesh.position.push(p[0]!, p[1]!, p[2]!);
        const n = [0, 0, 0];
        n[axis] = sign;
        mesh.normal.push(n[0]!, n[1]!, n[2]!);
        mesh.uv.push(u0 + (s * size[across]!) / WOOD_TILE_MM.across, v0 + (t * size[along]!) / WOOD_TILE_MM.along);
        const c = tint * (options.shade?.(p, axis, sign) ?? 1);
        mesh.color.push(c, c, c);
        mesh.face.push(s * size[across]!, t * size[along]!, size[across]!, size[along]!);
      }
      // Counter-clockwise seen from outside: depends on the handedness of (across, along, axis).
      const rightHanded = (along - across + 3) % 3 === 1;
      if (rightHanded === (sign === 1)) mesh.index.push(start, start + 1, start + 2, start, start + 2, start + 3);
      else mesh.index.push(start, start + 2, start + 1, start, start + 3, start + 2);
    }
  }
}

const ROUND_SIDES = 14;

/** A round bar along x, open at the ends. */
export function addBar(mesh: MeshData, bar: { x: number; y: number; z: number; length: number; radius: number }) {
  const start = mesh.position.length / 3;
  for (let i = 0; i <= ROUND_SIDES; i++) {
    const angle = (i / ROUND_SIDES) * Math.PI * 2;
    const [ny, nz] = [Math.cos(angle), Math.sin(angle)];
    for (const x of [bar.x, bar.x + bar.length]) {
      mesh.position.push(x, bar.y + ny * bar.radius, bar.z + nz * bar.radius);
      mesh.normal.push(0, ny, nz);
      mesh.uv.push(0, 0);
      mesh.color.push(1, 1, 1);
      mesh.face.push(0, 0, 0, 0);
    }
    const a = start + i * 2;
    if (i < ROUND_SIDES) mesh.index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
}

/** Left and right limit of every section, measured to the middle of the dividers. */
export function sectionBounds(parts: Part[], width: number): [number, number][] {
  const cuts = parts
    .filter((p) => p.name === "divider")
    .map((p) => p.x + p.w / 2)
    .sort((a, b) => a - b);
  const edges = [0, ...cuts, width];
  return edges.slice(1).map((right, i) => [edges[i]!, right]);
}

/** Heights (from the bottom of the door) at which hinges sit. */
export function hingeOffsets(doorHeight: number, count: number): number[] {
  if (count < 2) return [doorHeight / 2];
  const margin = Math.min(100, doorHeight / 5);
  return Array.from({ length: count }, (_, i) => margin + (i * (doorHeight - 2 * margin)) / (count - 1));
}

/** The person stands next to the height line, so its label goes above the head, or inside when there is no room. */
export function heightLabelAt(height: number): { y: number; outside: boolean } {
  return height >= 1950 ? { y: 1700 + (height - 1700) * 0.6, outside: true } : { y: height / 2, outside: false };
}

/** Right half of a standing person, 1700 mm tall, from the neck down. The head is a separate ellipse. */
const HALF_BODY: [number, number][] = [
  [42, 1489], [48, 1462], [120, 1432], [182, 1402], [212, 1350], [226, 1240], [240, 1110], [250, 980], [254, 850],
  [262, 770], [248, 712], [226, 716], [214, 780], [206, 900], [192, 1050], [178, 1170], [168, 1060], [174, 930],
  [168, 780], [152, 520], [140, 330], [122, 110], [146, 30], [146, 0], [48, 0], [44, 110], [42, 330], [28, 560], [10, 800],
];
export const PERSON = {
  height: 1700,
  halfWidth: 262,
  head: { y: 1594, rx: 80, ry: 106 },
  outline: [...HALF_BODY, ...HALF_BODY.map(([x, y]): [number, number] => [-x, y]).reverse()],
};
