import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RedFormat, RepeatWrapping, RGBAFormat } from "three";
import { occlusionAt } from "../model/geometry";
import type { SofaPart, Vec3 } from "../model/sofa";

const TAU = Math.PI * 2;

/** Repeatable pseudo random numbers: every visit and every screenshot looks the same. */
function hash(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Tileable value noise, `cells` per tile. */
function noise(u: number, v: number, cells: number, seed: number): number {
  const x = u * cells;
  const y = v * cells;
  const [x0, y0] = [Math.floor(x), Math.floor(y)];
  const fade = (t: number) => t * t * (3 - 2 * t);
  const [fx, fy] = [fade(x - x0), fade(y - y0)];
  const at = (i: number, j: number) => hash((((x0 + i) % cells) + cells) % cells, (((y0 + j) % cells) + cells) % cells, seed);
  return (at(0, 0) * (1 - fx) + at(1, 0) * fx) * (1 - fy) + (at(0, 1) * (1 - fx) + at(1, 1) * fx) * fy;
}

/** Tileable pebbles: 1 in the middle of each, 0 between them. */
function pebbles(u: number, v: number, cells: number, seed: number): number {
  const [x, y] = [u * cells, v * cells];
  const [x0, y0] = [Math.floor(x), Math.floor(y)];
  let nearest = 9;
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      const [cx, cy] = [(x0 + i + cells) % cells, (y0 + j + cells) % cells];
      const dx = x0 + i + 0.15 + 0.7 * hash(cx, cy, seed) - x;
      const dy = y0 + j + 0.15 + 0.7 * hash(cx, cy, seed + 1) - y;
      nearest = Math.min(nearest, dx * dx + dy * dy);
    }
  }
  return Math.max(0, 1 - Math.sqrt(nearest) * 1.15);
}

/**
 * Height maps in one tileable texture: R ribbed cord, G plain weave,
 * B looped boucle, A soft clouds for paper edges, plaster and wood.
 */
export function createSurfaceTexture(size: number): DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const u = i / size;
      const v = j / size;
      const cord = Math.pow(Math.abs(Math.cos(u * Math.PI * 20)), 0.7) * (0.85 + 0.15 * noise(u, v, 64, 5));
      const over = Math.sin(u * TAU * 18) * Math.sin(v * TAU * 18) > 0;
      const thread = over ? Math.abs(Math.sin(u * TAU * 18)) : Math.abs(Math.sin(v * TAU * 18));
      const weave = thread * 0.8 + 0.2 * noise(u, v, 48, 9);
      const boucle = pebbles(u, v, 29, 2) * (0.75 + 0.25 * noise(u, v, 20, 3));
      const cloud = 0.5 * noise(u, v, 5, 11) + 0.27 * noise(u, v, 11, 12) + 0.15 * noise(u, v, 25, 13) + 0.08 * noise(u, v, 60, 14);
      data.set([cord, weave, boucle, cloud].map((c) => Math.round(Math.max(0, Math.min(1, c)) * 255)), (j * size + i) * 4);
    }
  }
  const texture = new DataTexture(data, size, size, RGBAFormat);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

/** Baked contact shadow of the model on the floor or on the wall. */
export function createContactTexture(blockers: SofaPart[], kind: "floor" | "wall", wallZ: number, area: { width: number; height: number }) {
  const [w, h] = [128, 80];
  const data = new Uint8Array(w * h);
  const normal: Vec3 = kind === "floor" ? [0, 1, 0] : [0, 0, 1];
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const a = ((i + 0.5) / w - 0.5) * area.width;
      const b = ((j + 0.5) / h - 0.5) * area.height;
      const p: Vec3 = kind === "floor" ? [a, 0, b] : [a, b + area.height / 2, wallZ];
      const border = Math.min(i, w - 1 - i, j, h - 1 - j) === 0;
      data[j * w + i] = border ? 255 : Math.round(255 * occlusionAt(p, normal, blockers, false));
    }
  }
  const texture = new DataTexture(data, w, h, RedFormat);
  texture.magFilter = texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
