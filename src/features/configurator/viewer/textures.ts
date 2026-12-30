import { CanvasTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, SRGBColorSpace } from "three";
import { MATERIALS, type MaterialId } from "@/lib/contracts";
import { breathe } from "./idle";

type Noise = (u: number, v: number) => number;

/** Value noise on a small random grid that repeats, so the texture tiles. */
function tileNoise(seed: number, columns: number, rows: number): Noise {
  const grid = new Float32Array(columns * rows);
  for (let i = 0; i < grid.length; i++) {
    let h = Math.imul(i + 1, 374761393) ^ seed;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    grid[i] = ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  return (u, v) => {
    const x = u * columns;
    const y = v * rows;
    const x0 = x | 0;
    const y0 = y | 0;
    const x1 = x0 + 1 === columns ? 0 : x0 + 1;
    const top = y0 * columns;
    const bottom = y0 + 1 === rows ? 0 : top + columns;
    let fx = x - x0;
    let fy = y - y0;
    fx *= fx * (3 - 2 * fx);
    fy *= fy * (3 - 2 * fy);
    const a = grid[top + x0]! + (grid[top + x1]! - grid[top + x0]!) * fx;
    const b = grid[bottom + x0]! + (grid[bottom + x1]! - grid[bottom + x0]!) * fx;
    return a + (b - a) * fy;
  };
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Pixels are kept, so changing the variant or reopening the view costs nothing. */
const woods = new Map<string, Uint8Array>();
const woodSize = (lite: boolean) => (lite ? { width: 256, height: 512 } : { width: 512, height: 1024 });

/** Oak-like grain running along v: growth rings, fine fibres and short pores. Yields after every 32 rows. */
function* paintWood(finish: MaterialId, lite: boolean) {
  const { width, height } = woodSize(lite);
  const { color, accent } = MATERIALS[finish];
  const seed = finish.length * 7919;
  const slowBend = tileNoise(seed, 3, 2);
  const fastBend = tileNoise(seed + 1, 9, 5);
  const fibres = tileNoise(seed + 2, 170, 14);
  const pores = tileNoise(seed + 3, 230, 60);
  const clouds = tileNoise(seed + 4, 4, 5);
  const light = rgb(color).map((c) => c + (255 - c) * 0.13);
  const dark = rgb(accent).map((c) => c * 0.86);
  const data = new Uint8Array(width * height * 4);
  for (let j = 0; j < height; j++) {
    const v = j / height;
    for (let i = 0; i < width; i++) {
      const u = i / width;
      const bend = slowBend(u, v) * 2.3 + fastBend(u, v) * 0.35;
      const ring = 0.5 + 0.5 * Math.sin(2 * Math.PI * (u * 11 + bend));
      const pore = Math.max(0, pores(u, v) - 0.72) * 2.6;
      const tone = Math.min(1, 0.05 + 0.27 * ring * ring * ring + 0.27 * fibres(u, v) + 0.42 * pore * (0.4 + ring) + 0.2 * clouds(u, v));
      const o = (j * width + i) * 4;
      data[o] = light[0]! + (dark[0]! - light[0]!) * tone;
      data[o + 1] = light[1]! + (dark[1]! - light[1]!) * tone;
      data[o + 2] = light[2]! + (dark[2]! - light[2]!) * tone;
      data[o + 3] = 255;
    }
    if (j % 32 === 31) yield;
  }
  woods.set(`${finish}${lite}`, data);
}

/** Paints the wood ahead of the first frame, letting taps and scrolling through in between. */
export async function prepareWoods(finishes: (MaterialId | null)[], lite: boolean) {
  for (const finish of new Set(finishes)) {
    if (finish === null || MATERIALS[finish].look !== "wood" || woods.has(`${finish}${lite}`)) continue;
    for (const _rows of paintWood(finish, lite)) await breathe();
  }
}

export function woodTexture(finish: MaterialId, lite: boolean): DataTexture {
  const key = `${finish}${lite}`;
  if (!woods.has(key)) for (const _rows of paintWood(finish, lite));
  const { width, height } = woodSize(lite);
  const texture = new DataTexture(woods.get(key)!, width, height);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = lite ? 2 : 8;
  texture.needsUpdate = true;
  return texture;
}

export function plainTexture(): DataTexture {
  const texture = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function canvas2d(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return { canvas, ctx: canvas.getContext("2d")! };
}

/** A painted room with two windows: what mirrors, glass and metal reflect. */
export function roomTexture(): CanvasTexture {
  const { canvas, ctx } = canvas2d(1024, 512);
  const wall = ctx.createLinearGradient(0, 0, 0, 512);
  wall.addColorStop(0, "#ffffff");
  wall.addColorStop(0.32, "#dfdcd6");
  wall.addColorStop(0.555, "#bab6ae");
  wall.addColorStop(0.56, "#8f7f6d");
  wall.addColorStop(1, "#97887a");
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, 1024, 512);
  // Corners of the room, slightly darker.
  for (const x of [128, 384, 640, 896]) {
    const corner = ctx.createLinearGradient(x - 90, 0, x + 90, 0);
    corner.addColorStop(0, "rgba(70,62,54,0)");
    corner.addColorStop(0.5, "rgba(70,62,54,0.28)");
    corner.addColorStop(1, "rgba(70,62,54,0)");
    ctx.fillStyle = corner;
    ctx.fillRect(x - 90, 0, 180, 512);
  }
  // u = 0.75 is straight in front of the wardrobe. A row of windows, so that a
  // flat mirror shows edges and not just an even gradient at any angle.
  for (let x = 530; x < 1000; x += 66) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x, 176, 34, 84);
    ctx.strokeStyle = "#9b958c";
    ctx.lineWidth = 3;
    ctx.strokeRect(x, 176, 34, 84);
    ctx.fillStyle = "#9b958c";
    ctx.fillRect(x, 226, 34, 3);
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** Soft dark patch under the wardrobe. The box covers the middle `inner` share of the image. */
export function contactShadow(inner: number): CanvasTexture {
  const size = 128;
  const { canvas, ctx } = canvas2d(size, size);
  const image = ctx.createImageData(size, size);
  const half = (inner * size) / 2;
  const reach = size / 2 - half;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = Math.max(0, Math.abs(x + 0.5 - size / 2) - half);
      const dy = Math.max(0, Math.abs(y + 0.5 - size / 2) - half);
      const t = Math.max(0, 1 - Math.hypot(dx, dy) / reach);
      image.data[(y * size + x) * 4 + 3] = 130 * (0.4 * t ** 2 + 0.6 * t ** 7);
    }
  }
  ctx.putImageData(image, 0, 0);
  return new CanvasTexture(canvas);
}
