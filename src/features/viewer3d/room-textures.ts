import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";
import type { RoomLook } from "./room-styles";

/** Everything is painted here with a fixed seed: no files to load, no rights to ask for. */
function random(seed: number) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas2d(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return { canvas, ctx: canvas.getContext("2d")! };
}

const finish = (canvas: HTMLCanvasElement) => {
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
};

/** What one repeat of the floor covers, mm. */
export const FLOOR_TILE_MM = { x: 1600, z: 3200 } as const;

export function floorTexture({ floor }: RoomLook, lite: boolean): CanvasTexture {
  const width = lite ? 512 : 1024;
  const height = width * 2;
  const { canvas, ctx } = canvas2d(width, height);
  const rnd = random(11);
  ctx.fillStyle = floor.color;
  ctx.fillRect(0, 0, width, height);
  if (floor.kind === "concrete") {
    for (let i = 0; i < 260; i++) {
      const r = (0.04 + rnd() * 0.2) * width;
      const x = rnd() * width;
      const y = rnd() * height;
      const tone = rnd() < 0.5 ? "255,255,255" : "40,36,30";
      // Drawn again across each border, so the tile repeats without a seam.
      for (const dx of [-width, 0, width])
        for (const dy of [-height, 0, height]) {
          const spot = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
          spot.addColorStop(0, `rgba(${tone},0.05)`);
          spot.addColorStop(1, `rgba(${tone},0)`);
          ctx.fillStyle = spot;
          ctx.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r);
        }
    }
    return finish(canvas);
  }
  const columns = 9;
  const w = width / columns;
  for (let c = 0; c < columns; c++) {
    const cut = rnd() * height;
    for (const part of [0, 1]) {
      const y = cut + (part * height) / 2;
      const h = height / 2;
      const tone = rnd();
      const seed = Math.floor(rnd() * 1e9);
      for (const dy of [0, -height]) {
        const grain = random(seed);
        ctx.save();
        ctx.beginPath();
        ctx.rect(c * w, y + dy, w, h);
        ctx.clip();
        ctx.fillStyle = tone < 0.5 ? `rgba(255,240,215,${0.16 * (0.5 - tone)})` : `rgba(70,40,15,${0.3 * (tone - 0.5)})`;
        ctx.fillRect(c * w, y + dy, w, h);
        for (let i = 0; i < 26; i++) {
          const x = (c + grain()) * w;
          const sway = (grain() - 0.5) * w * 0.5;
          ctx.globalAlpha = 0.05 + grain() * 0.13;
          ctx.strokeStyle = floor.dark;
          ctx.lineWidth = (0.4 + grain() * 1.7) * (width / 1024);
          ctx.beginPath();
          ctx.moveTo(x, y + dy);
          ctx.bezierCurveTo(x + sway, y + dy + h * 0.3, x - sway, y + dy + h * 0.7, x + sway * 0.4, y + dy + h);
          ctx.stroke();
        }
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = floor.dark;
        ctx.fillRect(c * w, y + dy, Math.max(1, width / 700), h);
        ctx.fillRect(c * w, y + dy, w, Math.max(1, width / 700));
        ctx.restore();
      }
    }
  }
  return finish(canvas);
}

/** Woven rug: thread noise and two lines along the short sides. */
export function rugTexture({ rug, rugLine }: RoomLook): CanvasTexture {
  const { canvas, ctx } = canvas2d(512, 384);
  const rnd = random(5);
  ctx.fillStyle = rug;
  ctx.fillRect(0, 0, 512, 384);
  for (let y = 0; y < 384; y += 2)
    for (let x = 0; x < 512; x += 3) {
      ctx.fillStyle = rnd() < 0.5 ? `rgba(0,0,0,${rnd() * 0.09})` : `rgba(255,255,255,${rnd() * 0.14})`;
      ctx.fillRect(x, y, 3, 1);
    }
  ctx.fillStyle = rugLine;
  for (const [x, w] of [[26, 10], [44, 3], [476, 10], [465, 3]] as const) {
    ctx.globalAlpha = 0.85;
    ctx.fillRect(x, 0, w, 384);
  }
  return finish(canvas);
}
