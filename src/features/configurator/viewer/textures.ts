import {
  CanvasTexture,
  DataTexture,
  EquirectangularReflectionMapping,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  SRGBColorSpace,
} from "three";

/** Value noise that repeats every `period` cells, so the texture tiles. */
function tileNoise(seed: number) {
  const at = (x: number, y: number) => {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ seed;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  return (u: number, v: number, px: number, py: number) => {
    const x = u * px;
    const y = v * py;
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const x1 = (x0 + 1) % px;
    const y1 = (y0 + 1) % py;
    const a = at(x0 % px, y0 % py);
    const b = at(x1, y0 % py);
    const c = at(x0 % px, y1);
    const d = at(x1, y1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Oak-like grain running along v: growth rings, fine fibres and short pores. */
export function woodTexture(color: string, accent: string, seed: number, lite: boolean): DataTexture {
  const width = lite ? 256 : 512;
  const height = lite ? 512 : 1024;
  const noise = tileNoise(seed);
  const light = rgb(color).map((c) => c + (255 - c) * 0.13);
  const dark = rgb(accent).map((c) => c * 0.86);
  const data = new Uint8Array(width * height * 4);
  for (let j = 0; j < height; j++) {
    const v = j / height;
    for (let i = 0; i < width; i++) {
      const u = i / width;
      const bend = noise(u, v, 3, 2) * 2.3 + noise(u, v, 9, 5) * 0.35;
      const ring = 0.5 + 0.5 * Math.sin(2 * Math.PI * (u * 11 + bend));
      const fibre = noise(u, v, 170, 14);
      const pore = Math.max(0, noise(u, v, 230, 60) - 0.72) * 2.6;
      const cloud = noise(u, v, 4, 5);
      const tone = Math.min(1, 0.05 + 0.27 * ring ** 3 + 0.27 * fibre + 0.42 * pore * (0.4 + ring) + 0.2 * cloud);
      const o = (j * width + i) * 4;
      for (let k = 0; k < 3; k++) data[o + k] = light[k]! + (dark[k]! - light[k]!) * tone;
      data[o + 3] = 255;
    }
  }
  const texture = new DataTexture(data, width, height);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = lite ? 2 : 8;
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
export function roomEnvironment(): CanvasTexture {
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
  texture.mapping = EquirectangularReflectionMapping;
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** Soft dark patch under the wardrobe. The box covers the middle `inner` share of the image. */
export function contactShadow(inner: number): CanvasTexture {
  const size = 256;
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
