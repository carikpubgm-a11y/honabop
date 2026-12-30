import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Vector2,
  type Material,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { boardGeometry, hash01 } from "./boards";
import type { RoomShape } from "./room-shape";
import type { RoomLook } from "./room-styles";
import { FLOOR_TILE_MM, floorTexture, rugTexture } from "./room-textures";

const WALL_MM = 120;

/** Leaf bent along its middle, around its own stem end. */
function leaf(length: number, width: number): BufferGeometry {
  const position: number[] = [];
  const index: number[] = [];
  const steps = 6;
  for (let i = 0; i <= steps; i++) {
    const v = i / steps;
    const w = (width / 2) * Math.sin(Math.PI * Math.min(1, v * 0.92 + 0.06)) ** 0.8;
    const drop = -length * 0.28 * v * v;
    position.push(-w, drop + w * 0.35, v * length, 0, drop, v * length, w, drop + w * 0.35, v * length);
    if (i === steps) break;
    const a = i * 3;
    for (const k of [0, 1]) index.push(a + k, a + k + 3, a + k + 1, a + k + 1, a + k + 3, a + k + 4);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(new Array((position.length / 3) * 2).fill(0), 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

export interface Room {
  root: Group;
  /** Only for reflections: the wall behind the viewer. */
  behind: Mesh;
  dispose(): void;
}

/** Walls, floor, window and a few things that make it a home. Plants and the rug keep clear of the furniture. */
export function createRoom(shape: RoomShape, look: RoomLook, depth: number, lite: boolean): Room {
  const root = new Group();
  const made: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(thing: T): T => {
    made.push(thing);
    return thing;
  };
  const paint = (color: string, roughness = 0.94) => keep(new MeshStandardMaterial({ color, roughness, envMapIntensity: 0.5 }));
  const mesh = (geometry: BufferGeometry, material: Material, shadow = true) => {
    const m = new Mesh(keep(geometry), material);
    m.castShadow = shadow;
    m.receiveShadow = true;
    root.add(m);
    return m;
  };
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) =>
    new BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const { left, right, height, front, window: win, niche, foot } = shape;
  const backPaint = paint(look.back);
  const sidePaint = paint(look.side);
  const trim = paint(look.trim, 0.6);
  // Far enough that its edge is never in the picture.
  const near = 12_000;

  const floorMap = keep(floorTexture(look, lite));
  floorMap.repeat.set((right - left) / FLOOR_TILE_MM.x, near / FLOOR_TILE_MM.z);
  const floor = mesh(
    new PlaneGeometry(right - left, near).rotateX(-Math.PI / 2).translate((left + right) / 2, 0, near / 2),
    keep(new MeshStandardMaterial({ map: floorMap, roughness: look.floor.roughness, envMapIntensity: 0.85 })),
    false,
  );
  floor.name = "floor";

  mesh(box(left - WALL_MM, right + WALL_MM, 0, height, -WALL_MM, 0), backPaint);
  // Left wall around the window.
  const wall = (z0: number, z1: number, y0: number, y1: number) => box(left - WALL_MM, left, y0, y1, z0, z1);
  mesh(
    mergeGeometries([
      wall(0, win.z0, 0, height),
      wall(win.z1, front, 0, height),
      wall(win.z0, win.z1, 0, win.sill),
      wall(win.z0, win.z1, win.top, height),
    ])!,
    sidePaint,
  );
  // Seen from outside while turning, so only its inner face is drawn. It keeps no light away.
  mesh(new PlaneGeometry(front, height).rotateY(-Math.PI / 2).translate(right, height / 2, front / 2), sidePaint, false);
  mesh(new PlaneGeometry(right - left, near).rotateX(Math.PI / 2).translate((left + right) / 2, height, near / 2), paint(look.ceiling), false);

  if (niche) {
    for (const [x0, x1] of [[left, niche.left], [niche.right, right]] as const) mesh(box(x0, x1, 0, height, 0, niche.depth), backPaint);
  }

  // Skirting board.
  const skirt = niche ? niche.depth : 0;
  const runs = niche ? ([[left, niche.left], [niche.right, right]] as const) : ([[left, right]] as const);
  const skirting = [
    ...runs.map(([x0, x1]) => box(x0, x1, 0, 72, skirt, skirt + 13)),
    box(left, left + 13, 0, 72, skirt, front),
    box(right - 13, right, 0, 72, skirt, front),
    ...(niche && foot ? [box(niche.left - 13, niche.left, 0, foot.height, skirt, foot.front), box(niche.right, niche.right + 13, 0, foot.height, skirt, foot.front)] : []),
  ];
  mesh(mergeGeometries(skirting)!, trim);

  // Window: frame, one upright, one bar, a sill, and the bright day outside.
  const frame = paint(look.frame, 0.5);
  const mid = (win.z0 + win.z1) / 2;
  const fx = (z0: number, z1: number, y0: number, y1: number) => box(left - 85, left - 30, y0, y1, z0, z1);
  mesh(
    mergeGeometries([
      fx(win.z0, win.z0 + 52, win.sill, win.top),
      fx(win.z1 - 52, win.z1, win.sill, win.top),
      fx(win.z0, win.z1, win.sill, win.sill + 52),
      fx(win.z0, win.z1, win.top - 52, win.top),
      fx(mid - 34, mid + 34, win.sill, win.top),
      box(left - 60, left + 110, win.sill - 34, win.sill, win.z0 - 60, win.z1 + 60),
    ])!,
    frame,
  );
  const day = new Mesh(
    keep(new PlaneGeometry(win.z1 - win.z0 + 2400, win.top - win.sill + 1600).rotateY(Math.PI / 2).translate(left - 420, (win.top + win.sill) / 2, mid)),
    keep(new MeshBasicMaterial({ color: look.outside })),
  );
  day.material.color.multiplyScalar(2.2);
  root.add(day);

  // Curtain on the far side of the window, in soft folds.
  const folds = 90;
  const curtain = new PlaneGeometry(560, height - 150, folds, 1);
  const p = curtain.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / 560;
    p.setZ(i, Math.sin(u * 62) * 30 + Math.sin(u * 23 + 1) * 13);
  }
  curtain.computeVertexNormals();
  const cloth = keep(new MeshStandardMaterial({ color: look.rug, roughness: 0.95, side: DoubleSide }));
  mesh(curtain.rotateY(Math.PI / 2).translate(left + 95, (height - 150) / 2 + 20, win.z0 - 150), cloth);
  mesh(new CylinderGeometry(11, 11, win.z1 - win.z0 + 900, 12).rotateX(Math.PI / 2).translate(left + 95, height - 125, mid), keep(new MeshStandardMaterial({ color: look.frame === look.trim ? "#6d6a64" : look.frame, roughness: 0.4, metalness: 0.7 })));

  // Rug in front of the furniture, off its middle.
  const rugMap = keep(rugTexture(look));
  const rugWidth = Math.min(2300, right - left - 900);
  const rug = boardGeometry({ id: "rug", w: rugWidth, h: 14, d: 1500, grain: "x" }, 6);
  const uv = rug.getAttribute("uv");
  const at = rug.getAttribute("position");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, at.getX(i) / rugWidth + 0.5, at.getZ(i) / 1500 + 0.5);
  mesh(rug.translate(-180, 7, depth + 1420), keep(new MeshStandardMaterial({ map: rugMap, roughness: 0.98 })));

  // A plant to the right of the furniture.
  const px = right - 2620;
  const pz = 420 + (niche ? niche.depth : 0);
  const pot = new LatheGeometry([[0, 0], [125, 0], [150, 24], [176, 300], [186, 312], [186, 330], [168, 330], [160, 296], [0, 290]].map(([r, y]) => new Vector2(r, y)), 36);
  mesh(pot.translate(px, 0, pz), paint(look.pot, 0.7));
  const greens: BufferGeometry[] = [];
  for (let i = 0; i < 46; i++) {
    const id = `leaf${i}`;
    const turn = i * 2.39996;
    const high = i / 46;
    const lift = 0.95 - 1.25 * hash01(id, 1) * (1 - high * 0.6);
    const l = 250 + 170 * hash01(id, 2) * (1 - high * 0.5);
    greens.push(
      leaf(l, l * 0.42)
        .translate(0, 0, 45)
        .rotateX(-lift)
        .rotateY(turn)
        .translate(px + 55 * Math.sin(turn) * (1 - high), 470 + high * 980, pz + 55 * Math.cos(turn) * (1 - high)),
    );
  }
  mesh(mergeGeometries(greens)!, keep(new MeshStandardMaterial({ color: "#54694a", roughness: 0.62, side: DoubleSide })));
  greens.forEach((g) => g.dispose());
  const stems = [[-40, 0.05], [30, -0.04], [0, 0.02]].map(([dx, lean]) =>
    new CylinderGeometry(7, 11, 1150, 8).translate(0, 575, 0).rotateZ(lean!).translate(px + dx! * 0.6, 285, pz),
  );
  mesh(mergeGeometries(stems)!, paint("#6d5238"));

  const behind = new Mesh(keep(new PlaneGeometry(right - left, height).rotateY(Math.PI).translate((left + right) / 2, height / 2, front + 1200)), sidePaint);
  behind.visible = false;
  root.add(behind);

  return { root, behind, dispose: () => { made.forEach((m) => m.dispose()); root.removeFromParent(); } };
}
