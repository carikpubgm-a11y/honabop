import { BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { kindOf, type FurnitureBuild, type Part } from "@/lib/contracts";
import { boardGeometry, hash01 } from "./boards";
import type { RoomLook } from "./room-styles";

/** Free space over a shelf or a floor of a section. */
export interface Cell {
  id: string;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
}

const inside = (p: Part, x: number, y: number) => x > p.x && x < p.x + p.w && y > p.y && y < p.y + p.h;

/** Open places where things may stand, read off the engine's parts. */
export function openCells({ parts }: Pick<FurnitureBuild, "parts">): Cell[] {
  const floors = parts.filter((p) => p.role === "body" && (p.name === "shelf" || p.name === "bottom") && p.h <= 40);
  const uprights = parts.filter((p) => ["side", "divider", "drawer-liner"].includes(p.name));
  const blockers = parts.filter((p) => p.role !== "back" && p.name !== "door");
  return floors.flatMap((floor) => {
    const y = floor.y + floor.h;
    // The bottom runs through all sections: cut it at the dividers that stand on it.
    const cuts = uprights
      .filter((u) => u.x > floor.x && u.x < floor.x + floor.w && u.y <= y + 1 && u.y + u.h > y + 60)
      .sort((a, b) => a.x - b.x);
    const spans: [number, number][] = [];
    let from = floor.x;
    for (const cut of cuts) {
      if (cut.x > from) spans.push([from, cut.x]);
      from = Math.max(from, cut.x + cut.w);
    }
    spans.push([from, floor.x + floor.w]);
    return spans.flatMap(([x0, x1], i) => {
      const middle = (x0 + x1) / 2;
      const above = blockers.filter((p) => p !== floor && p.x < x1 - 4 && p.x + p.w > x0 + 4 && p.y >= y - 1 && p.z < floor.z + floor.d && p.z + p.d > floor.z);
      const h = Math.min(...above.map((p) => p.y)) - y;
      if (!(h > 120) || x1 - x0 < 150 || above.some((p) => inside(p, middle, y + 20))) return [];
      return [{ id: `${floor.id}/${i}`, x: x0, y, z: floor.z, w: x1 - x0, h, d: floor.d }];
    });
  });
}

/** A coat hanger with a shirt or a coat, seen edge-on in a wardrobe. `u` runs along the shoulders. */
function garment(width: number, length: number, thickness: number, seed: number): BufferGeometry {
  const columns = 20;
  const rows = 12;
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const phase = seed * 40;
  for (const side of [1, -1]) {
    const base = position.length / 3;
    for (let r = 0; r <= rows; r++) {
      const v = r / rows;
      for (let c = 0; c <= columns; c++) {
        const u = (c / columns) * 2 - 1;
        const shoulder = 78 * Math.abs(u) ** 1.5;
        const flare = 1 + 0.07 * v;
        const y = -shoulder * (1 - v * 0.35) - v * (length - 40 * (1 - Math.abs(u)) * (seed - 0.5));
        const round = Math.max(0, 1 - Math.abs(u) ** 6) ** 0.5;
        const fold = Math.sin(u * 6 + phase + v * 1.4) * 0.24 * v + Math.sin(u * 14 + phase * 2) * 0.12 * v;
        const swell = 0.28 + 0.72 * Math.min(1, v * 2.4) ** 0.6;
        position.push(side * (thickness / 2) * round * swell + fold * thickness * 0.8, y, (u * width * flare) / 2);
        uv.push(u, v);
      }
    }
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < columns; c++) {
        const a = base + r * (columns + 1) + c;
        const b = a + columns + 1;
        if (side === 1) index.push(a, a + 1, b, b, a + 1, b + 1);
        else index.push(a, b, a + 1, b, b + 1, a + 1);
      }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** A soft thing: cloth or a cushion. */
function soft(w: number, h: number, d: number, round: number, x: number, y: number, z: number): BufferGeometry {
  const geometry = new RoundedBoxGeometry(w, h, d, 3, Math.min(round, h / 2 - 0.5)).translate(x + w / 2, y + h / 2, z + d / 2);
  geometry.clearGroups();
  if (!geometry.index) geometry.setIndex(Array.from({ length: geometry.getAttribute("position").count }, (_, i) => i));
  return geometry;
}

const block = (id: string, w: number, h: number, d: number, round: number, x: number, y: number, z: number) =>
  boardGeometry({ id, w, h, d, grain: "x" }, round).translate(x + w / 2, y + h / 2, z + d / 2);

/**
 * Clothes, boxes and books, so that the inside can be judged by eye. They are
 * not part of the furniture and never appear in a list or a drawing. Always
 * the same for the same furniture.
 */
export function createThings(build: FurnitureBuild, look: RoomLook): { root: Group; dispose(): void } {
  const root = new Group();
  root.position.x = -build.spec.width / 2;
  const byColor = new Map<string, BufferGeometry[]>();
  const put = (color: string, geometry: BufferGeometry) => void (byColor.get(color)?.push(geometry) ?? byColor.set(color, [geometry]));
  const colors = look.things;
  const pick = (id: string, salt: number) => colors[Math.floor(hash01(id, salt) * colors.length) % colors.length]!;
  const cells = openCells(build);
  const kind = kindOf(build.spec);

  const rails = build.parts.filter((p) => p.name === "rail");
  const underRail = new Set<string>();
  for (const rail of rails) {
    const cell = cells.filter((c) => c.x < rail.x + rail.w / 2 && c.x + c.w > rail.x + rail.w / 2 && c.y < rail.y).sort((a, b) => b.y - a.y)[0];
    if (!cell) continue;
    underRail.add(cell.id);
    const room = rail.y - cell.y;
    const z = rail.z + rail.d / 2;
    // Hangers need depth; in a shallow piece the clothes get narrower with it.
    const shoulders = Math.min(430, 2 * Math.min(z - cell.z, cell.z + cell.d - z) - 20);
    if (shoulders < 250) continue;
    const usable = rail.w - 90;
    const full = usable * 0.86;
    let x = rail.x + 45;
    for (let i = 0; x < rail.x + 45 + full; i++) {
      const id = `${rail.id}-${i}`;
      const thickness = 44 + 30 * hash01(id, 1);
      const long = hash01(id, 2);
      const length = Math.min(room - 130, long > 0.62 ? 1060 + 120 * hash01(id, 3) : 660 + 170 * hash01(id, 3));
      if (length < 350) break;
      put(pick(id, 4), garment(shoulders * (0.9 + 0.1 * hash01(id, 5)), length, thickness, hash01(id, 6)).rotateY((hash01(id, 8) - 0.5) * 0.5).translate(x + thickness / 2, rail.y - 48, z));
      // The hook over the rail.
      put("#8b8f92", block(`${id}k`, 4, 60, 4, 1.5, x + thickness / 2 - 2, rail.y - 50, z - 2));
      x += thickness * 0.92 + 16 * hash01(id, 7);
    }
  }

  cells.forEach((cell, n) => {
    const id = `${cell.id}@${n}`;
    const front = cell.z + cell.d - 30;
    if (underRail.has(cell.id)) {
      // Shoe boxes on the floor under the clothes.
      let x = cell.x + 40;
      for (let i = 0; i < 2 && x + 330 < cell.x + cell.w - 20 && cell.h > 900; i++) {
        put(i ? look.basket : colors[3]!, block(`${id}s${i}`, 320, 118, 210, 5, x, cell.y, front - 260));
        x += 350;
      }
      return;
    }
    if (kind === "kitchen") {
      // Plates in stacks, then jars. Nothing stands under the sink.
      let x = cell.x + 30;
      const depth = Math.min(230, cell.d - 40);
      for (let i = 0; x + depth < cell.x + cell.w - 10 && depth > 120 && cell.h > 160; i++) {
        const dish = `${id}p${i}`;
        const h = Math.min(cell.h - 40, 40 + 90 * hash01(dish, 1));
        const r = depth * (0.36 + 0.13 * hash01(dish, 2));
        put(i % 2 ? pick(dish, 3) : "#ece8df", new CylinderGeometry(r, r * 0.92, h, 28).translate(x + r, cell.y + h / 2, front - r - 10));
        x += 2 * r + 24;
      }
      return;
    }
    const choice = ["bookcase", "tv", "desk"].includes(kind) ? 2 : hash01(id, 1) < 0.24 ? 1 : 0;
    if (choice === 1 && cell.h > 230) {
      const w = Math.min(380, cell.w * 0.72);
      const x = cell.x + (cell.w - w) * (0.3 + 0.4 * hash01(id, 2));
      const h = Math.min(210, cell.h - 60);
      put(look.basket, soft(w, h, Math.min(300, cell.d - 60), 16, x, cell.y, front - Math.min(300, cell.d - 60)));
      put(look.rug, soft(w * 0.9, 34, Math.min(260, cell.d - 90), 16, x + w * 0.05, cell.y + h - 12, front - Math.min(280, cell.d - 70)));
      return;
    }
    if (choice === 2) {
      let x = cell.x + 24;
      const end = cell.x + cell.w * (0.35 + 0.5 * hash01(id, 3));
      for (let i = 0; x < end; i++) {
        const b = `${id}k${i}`;
        const w = 16 + 26 * hash01(b, 1);
        const h = Math.min(cell.h - 25, 190 + 80 * hash01(b, 2));
        if (x + w > cell.x + cell.w - 15) break;
        put(pick(b, 3), block(b, w, h, Math.min(170, cell.d - 40), 2.5, x, cell.y, front - Math.min(170, cell.d - 40) - 12 * hash01(b, 4)));
        x += w + 1;
      }
      return;
    }
    // Folded clothes in one or two piles.
    const piles = cell.w > 620 ? 2 : 1;
    const w = Math.min(330, (cell.w - 50 * (piles + 1)) / piles);
    for (let p = 0; p < piles; p++) {
      const x = cell.x + ((p + 0.5) * cell.w) / piles - w / 2;
      let y = cell.y;
      const count = 2 + Math.floor(hash01(`${id}p${p}`, 1) * 4);
      for (let i = 0; i < count; i++) {
        const f = `${id}p${p}f${i}`;
        const h = 34 + 24 * hash01(f, 1);
        if (y + h > cell.y + cell.h - 50) break;
        const shrink = 18 * hash01(f, 2);
        const d = Math.min(300, cell.d - 60);
        // Folded in two or three: the layers show at the front.
        const layers = h > 46 ? 3 : 2;
        const color = pick(f, 3);
        for (let l = 0; l < layers; l++) {
          const back = 5 * hash01(f, 6 + l);
          put(color, soft(w - shrink - back, h / layers + 1.5, d - shrink - back, 12, x + shrink * hash01(f, 4) + back / 2, y + (l * h) / layers, front - d + shrink / 2));
        }
        y += h - 1.5;
      }
    }
  });

  const made: { dispose(): void }[] = [];
  for (const [color, list] of byColor) {
    const geometry = mergeGeometries(list);
    list.forEach((g) => g.dispose());
    if (!geometry) continue;
    const material = new MeshStandardMaterial({ color: new Color(color), roughness: 0.93 });
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
    made.push(geometry, material);
  }
  return { root, dispose: () => made.forEach((m) => m.dispose()) };
}
