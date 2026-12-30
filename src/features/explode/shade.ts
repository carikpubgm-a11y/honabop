import { BufferAttribute, BufferGeometry, DataTexture, LinearFilter, Mesh, PlaneGeometry, RedFormat, ShaderMaterial, UnsignedByteType, Vector4 } from "three";
import type { Vec3 } from "@/lib/contracts";

/** What a shadow needs to know of a board or a leg. */
export interface Block {
  id: string;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
}

/* ---------- Corners between boards ---------- */

/** How far the dark of a corner reaches, mm. */
const REACH = 95;
/** Boards this close to each other touch, mm. */
const TOUCH = 4;

/** Soft dark along a line where two boards meet: lies on `on`, gone when `by` leaves. Dark at the first two points, nothing at the last two. */
export interface Corner {
  on: string;
  by: string;
  points: readonly [Vec3, Vec3, Vec3, Vec3];
}

type Point = [number, number, number];
const low = ({ x, y, z }: Block): Point => [x, y, z];
const high = ({ x, y, z, w, h, d }: Block): Point => [x + w, y + h, z + d];

/**
 * Every inner corner of the furniture. Board B ends on the face of board A: the light
 * reaches neither the face of A beside B nor the face of B beside A.
 */
export function cornersOf(blocks: readonly Block[]): Corner[] {
  const out: Corner[] = [];
  for (const a of blocks)
    for (const b of blocks) {
      if (a === b) continue;
      const [a0, a1, b0, b1] = [low(a), high(a), low(b), high(b)];
      for (const k of [0, 1, 2] as const)
        for (const side of [1, -1] as const) {
          const plane = side > 0 ? a1[k] : a0[k];
          if (Math.abs((side > 0 ? b0[k] : b1[k]) - plane) > TOUCH) continue;
          const [u, v] = [0, 1, 2].filter((i) => i !== k) as [0 | 1 | 2, 0 | 1 | 2];
          for (const [across, along] of [[u, v], [v, u]] as const) {
            const [from, to] = [Math.max(a0[along], b0[along]), Math.min(a1[along], b1[along])];
            if (to - from < 10 || Math.min(a1[across], b1[across]) - Math.max(a0[across], b0[across]) < 2) continue;
            for (const way of [1, -1] as const) {
              const edge = way > 0 ? b1[across] : b0[across];
              const room = way > 0 ? a1[across] - edge : edge - a0[across];
              if (room < 8) continue;
              const strip = (on: Block, by: Block, axis: 0 | 1 | 2, reach: number): Corner => {
                const point = (end: number, far: number): Point => {
                  const p: Point = [0, 0, 0];
                  p[k] = plane + side * 0.4;
                  p[across] = edge + way * 0.4;
                  p[along] = end;
                  p[axis] += far * (axis === k ? side : way);
                  return p;
                };
                return { on: on.id, by: by.id, points: [point(from, 0), point(to, 0), point(to, reach), point(from, reach)] };
              };
              // Beside a narrow board the dark is narrow too, or it looks like a stain.
              const most = Math.min(REACH, (to - from) * 0.6);
              out.push(strip(a, b, across, Math.min(most, room)), strip(b, a, k, Math.min(most, k === 0 ? b.w : k === 1 ? b.h : b.d)));
            }
          }
        }
    }
  return out;
}

/** All corners as one mesh: one draw call, and only touched when something moves. */
export function cornerShade(corners: readonly Corner[]) {
  const geometry = new BufferGeometry();
  const position = new BufferAttribute(new Float32Array(corners.length * 12), 3);
  const dark = new BufferAttribute(new Float32Array(corners.length * 4), 1);
  geometry.setAttribute("position", position);
  geometry.setAttribute("dark", dark);
  // Along the strip in mm from both ends: the light comes in there.
  geometry.setAttribute(
    "ends",
    new BufferAttribute(
      Float32Array.from(
        corners.flatMap(({ points: [a, b] }) => {
          const long = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
          return [0, long, long, 0, long, 0, 0, long];
        }),
      ),
      2,
    ),
  );
  geometry.setIndex(corners.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map((k) => i * 4 + k)));
  const material = new ShaderMaterial({
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    side: 2,
    // A little nearer to the eye than the board it lies on.
    vertexShader: "attribute float dark; attribute vec2 ends; varying float k; varying vec2 e; void main(){ k = dark; e = ends; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z -= 0.0003 * gl_Position.w; }",
    fragmentShader: "varying float k; varying vec2 e; void main(){ float a = k * k * .46 * smoothstep(-15., 45., min(e.x, e.y)); gl_FragColor = vec4(vec3(.16, .085, .05) * a, a); }",
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  return {
    mesh,
    place(offset: (id: string) => Vec3 | null) {
      corners.forEach(({ on, by, points }, i) => {
        const [a, b] = [offset(on), offset(by)];
        // Boards that come apart let the light in.
        const near = a && b ? Math.max(0, 1 - Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 90) : 0;
        points.forEach((p, n) => {
          if (near === 0 || !a) position.setXYZ(i * 4 + n, 0, 0, 0);
          else position.setXYZ(i * 4 + n, p[0] + a[0], p[1] + a[1], p[2] + a[2]);
          dark.setX(i * 4 + n, n < 2 ? near : 0);
        });
      });
      position.needsUpdate = dark.needsUpdate = true;
    },
  };
}

/* ---------- The floor ---------- */

/** Where the lamp throws a shadow, mm on the floor for every mm of height. */
const CAST = [0.63, -0.53] as const;
/** Points of the picture: phones get a quarter. */
const FINE = [512, 384] as const;
const LITE = [256, 192] as const;
const ROUGH = [96, 72] as const;

/** Integral of a soft edge: 0 far outside, 1 far inside. */
const soft = (v: number) => 1 / (1 + Math.exp(-1.7 * v));

interface Spot {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  blur: number;
  dark: number;
}

export interface Floor {
  x: number;
  z: number;
  w: number;
  d: number;
  /** 0..255, rows from the back wall to the front. */
  data: Uint8Array<ArrayBuffer>;
}

/**
 * The shadow under what stands on height `ground`, painted once: a thin dark line where it
 * touches the floor, softer the higher a board hangs, and a long pale one away from the lamp.
 */
export function paintFloor(blocks: readonly Block[], ground: number, grid: readonly [number, number] = FINE): Floor {
  const x0 = Math.min(...blocks.map((b) => b.x)) - 420;
  const z1 = Math.max(...blocks.map((b) => b.z + b.d)) + 420;
  const top = Math.max(...blocks.map((b) => b.y + b.h)) - ground;
  const x1 = Math.max(...blocks.map((b) => b.x + b.w)) + Math.max(420, Math.min(top * CAST[0], 1500) + 300);
  const z0 = Math.min(...blocks.map((b) => b.z)) - Math.max(420, Math.min(-top * CAST[1], 1300) + 300);
  const [w, d] = [x1 - x0, z1 - z0];

  const touch: Spot[] = [];
  const around: Spot[] = [];
  const cast: Spot[] = [];
  for (const b of blocks) {
    const up = b.y - ground;
    const foot = { x0: b.x, x1: b.x + b.w, z0: b.z, z1: b.z + b.d };
    if (up < 40) touch.push({ ...foot, blur: 20 + up * 0.4, dark: 0.9 });
    around.push({ ...foot, blur: 80 + up * 0.5, dark: 0.6 * Math.exp(-up / 420) });
    for (let at = Math.max(up, 60); at <= Math.min(up + b.h, 2400); at += 150)
      cast.push({ x0: b.x + at * CAST[0], x1: b.x + b.w + at * CAST[0], z0: b.z + at * CAST[1], z1: b.z + b.d + at * CAST[1], blur: 45 + at * 0.13, dark: 0.4 });
  }

  const paint = (spots: readonly Spot[], [nx, nz]: readonly [number, number]) => {
    // Share of the light that still comes through.
    const light = new Float32Array(nx * nz).fill(1);
    const col = new Float32Array(nx);
    for (const s of spots) {
      const [ax, bx] = [s.x0 - s.blur * 4, s.x1 + s.blur * 4].map((v) => Math.min(nx - 1, Math.max(0, Math.round(((v - x0) / w) * nx - 0.5)))) as [number, number];
      const [az, bz] = [s.z0 - s.blur * 4, s.z1 + s.blur * 4].map((v) => Math.min(nz - 1, Math.max(0, Math.round(((v - z0) / d) * nz - 0.5)))) as [number, number];
      for (let i = ax; i <= bx; i++) {
        const x = x0 + ((i + 0.5) / nx) * w;
        col[i] = Math.max(0, soft((x - s.x0) / s.blur) + soft((s.x1 - x) / s.blur) - 1);
      }
      for (let j = az; j <= bz; j++) {
        const z = z0 + ((j + 0.5) / nz) * d;
        const row = Math.max(0, soft((z - s.z0) / s.blur) + soft((s.z1 - z) / s.blur) - 1) * s.dark;
        for (let i = ax; i <= bx; i++) light[j * nx + i]! *= 1 - row * col[i]!;
      }
    }
    return light;
  };
  const [nx, nz] = grid;
  const close = paint(touch, grid);
  const [wide, far] = [paint(around, ROUGH), paint(cast, ROUGH)];
  const rough = new Float32Array(ROUGH[0] * ROUGH[1]);
  for (let i = 0; i < rough.length; i++) rough[i] = wide[i]! * (0.6 + 0.4 * far[i]!);
  // Between the points of the rough picture: first along the rows, then across them.
  const rows = new Float32Array(nx * ROUGH[1]);
  const between = (i: number, n: number, m: number) => Math.max(0, Math.min(m - 1.001, ((i + 0.5) / n) * m - 0.5));
  for (let i = 0; i < nx; i++) {
    const p = between(i, nx, ROUGH[0]);
    const k = Math.floor(p);
    for (let j = 0; j < ROUGH[1]; j++) rows[j * nx + i] = rough[j * ROUGH[0] + k]! * (1 - p + k) + rough[j * ROUGH[0] + k + 1]! * (p - k);
  }
  const data = new Uint8Array(new ArrayBuffer(nx * nz));
  const border = nx / 25;
  for (let j = 0; j < nz; j++) {
    const p = between(j, nz, ROUGH[1]);
    const k = Math.floor(p);
    const edge = Math.min(j, nz - 1 - j);
    for (let i = 0; i < nx; i++) {
      const light = close[j * nx + i]! * (rows[k * nx + i]! * (1 - p + k) + rows[(k + 1) * nx + i]! * (p - k));
      // Nothing may be cut off at the border of the picture.
      const rim = Math.min(1, edge / border, i / border, (nx - 1 - i) / border);
      data[j * nx + i] = Math.round(255 * (1 - light) * rim);
    }
  }
  return { x: x0, z: z0, w, d, data };
}

export function floorShade(lite: boolean) {
  const grid = lite ? LITE : FINE;
  const picture = new DataTexture(new Uint8Array(new ArrayBuffer(grid[0] * grid[1])), grid[0], grid[1], RedFormat, UnsignedByteType);
  picture.minFilter = picture.magFilter = LinearFilter;
  const box = new Vector4(0, 0, 1, 1);
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    premultipliedAlpha: true,
    uniforms: { picture: { value: picture }, strength: { value: 1 }, box: { value: box } },
    vertexShader: "varying vec2 at; uniform vec4 box; void main(){ at = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(box.x + position.x * box.z, 0., box.y + position.z * box.w, 1.); }",
    fragmentShader: "varying vec2 at; uniform sampler2D picture; uniform float strength; void main(){ float a = texture2D(picture, at).r * .84 * strength; gl_FragColor = vec4(vec3(.07, .012, .004) * a, a); }",
  });
  const mesh = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0.5, 0, 0.5), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  let painted = "";
  return {
    mesh,
    /** Paints only when something else stands there than before. */
    show(blocks: readonly Block[], strength: number) {
      mesh.visible = blocks.length > 0 && strength > 0;
      if (!mesh.visible) return;
      material.uniforms.strength!.value = strength;
      const key = blocks.map((b) => `${b.id} ${Math.round(b.x)} ${Math.round(b.y)} ${Math.round(b.z)}`).join();
      if (key === painted) return;
      painted = key;
      const ground = Math.min(...blocks.map((b) => b.y));
      const floor = paintFloor(blocks, ground, grid);
      picture.image.data!.set(floor.data);
      picture.needsUpdate = true;
      box.set(floor.x, floor.z, floor.w, floor.d);
      mesh.position.y = ground;
    },
    dispose() {
      picture.dispose();
      material.dispose();
      mesh.geometry.dispose();
    },
  };
}
