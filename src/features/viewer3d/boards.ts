import { BufferGeometry, Float32BufferAttribute } from "three";
import type { Part } from "@/lib/contracts";

/** Edge radius of a board. Thin boards get less, or they would lose their flat edge. */
export const BEVEL_MM = 2;
/** One repeat of a wood texture, along and across the grain. Textures are painted for this size. */
export const GRAIN_TILE_MM = { along: 2600, across: 620 } as const;

/** Stable 0..1 number from an id, so the grain differs per board but never flickers. */
export function hash01(id: string, salt = 0): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

const AXIS = { x: 0, y: 1, z: 2 } as const;
const SIGNS = [-1, 1] as const;

/**
 * A board in real millimetres around its own middle, with rounded edges and
 * the grain along `part.grain`. Only 24 points: the faces are flat, and the
 * light turns smoothly over the narrow strips between them.
 */
export function boardGeometry(part: Pick<Part, "id" | "w" | "h" | "d" | "grain">, bevel = BEVEL_MM): BufferGeometry {
  const half = [part.w / 2, part.h / 2, part.d / 2] as const;
  const r = Math.min(bevel, Math.min(...half) / 2);
  const grain = AXIS[part.grain];
  const u0 = hash01(part.id, 1);
  const v0 = hash01(part.id, 2);
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  /** Vertex of face `axis`,`side` at the corner with signs `s`. */
  const vertex = new Map<string, number>();
  const key = (axis: number, s: readonly number[]) => `${axis}${s.join()}`;

  const triangle = (a: number, b: number, c: number) => {
    const p = (i: number) => position.slice(i * 3, i * 3 + 3) as [number, number, number];
    const [A, B, C] = [p(a), p(b), p(c)];
    const [ux, uy, uz] = [B[0] - A[0], B[1] - A[1], B[2] - A[2]];
    const [vx, vy, vz] = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
    // The board is convex around 0, so "outside" is the way its corners point.
    const out = (uy * vz - uz * vy) * (A[0] + B[0] + C[0]) + (uz * vx - ux * vz) * (A[1] + B[1] + C[1]) + (ux * vy - uy * vx) * (A[2] + B[2] + C[2]);
    if (out > 0) index.push(a, b, c);
    else index.push(a, c, b);
  };

  for (const axis of [0, 1, 2]) {
    const others = [0, 1, 2].filter((a) => a !== axis);
    const along = others.includes(grain) ? grain : others[0]!;
    const across = others.find((a) => a !== along)!;
    for (const sx of SIGNS)
      for (const sy of SIGNS)
        for (const sz of SIGNS) {
          const s = [sx, sy, sz];
          const p = s.map((sign, a) => sign * (a === axis ? half[a]! : half[a]! - r));
          vertex.set(key(axis, s), position.length / 3);
          position.push(...p);
          normal.push(...s.map((sign, a) => (a === axis ? sign : 0)));
          uv.push(u0 + p[across]! / GRAIN_TILE_MM.across, v0 + p[along]! / GRAIN_TILE_MM.along);
        }
    for (const side of SIGNS) {
      const at = (a: number, b: number) => {
        const s = [0, 0, 0];
        s[axis] = side;
        s[others[0]!] = a;
        s[others[1]!] = b;
        return vertex.get(key(axis, s))!;
      };
      triangle(at(-1, -1), at(1, -1), at(1, 1));
      triangle(at(-1, -1), at(1, 1), at(-1, 1));
    }
  }
  // Strips along the 12 edges.
  for (const run of [0, 1, 2]) {
    const [f, g] = [0, 1, 2].filter((a) => a !== run) as [number, number];
    for (const sf of SIGNS)
      for (const sg of SIGNS) {
        const at = (face: number, end: number) => {
          const s = [0, 0, 0];
          s[run] = end;
          s[f] = sf;
          s[g] = sg;
          return vertex.get(key(face, s))!;
        };
        triangle(at(f, -1), at(f, 1), at(g, 1));
        triangle(at(f, -1), at(g, 1), at(g, -1));
      }
  }
  // The 8 corners.
  for (const sx of SIGNS)
    for (const sy of SIGNS)
      for (const sz of SIGNS) {
        const s = [sx, sy, sz];
        triangle(vertex.get(key(0, s))!, vertex.get(key(1, s))!, vertex.get(key(2, s))!);
      }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normal, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

/** Middle of a part: where its geometry stands before anything moves. */
export const centreOf = ({ x, y, z, w, h, d }: Pick<Part, "x" | "y" | "z" | "w" | "h" | "d">) => [x + w / 2, y + h / 2, z + d / 2] as const;
