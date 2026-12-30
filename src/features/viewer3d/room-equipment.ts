import { CylinderGeometry, Group, Mesh, MeshStandardMaterial, RingGeometry, TorusGeometry, type BufferGeometry } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { FurnitureBuild } from "@/lib/contracts";
import { appliancesOf } from "@/lib/engine";
import { boardGeometry } from "./boards";
import type { Surfaces } from "./surfaces";

const LOOKS = {
  glass: { color: "#101215", roughness: 0.32, metalness: 0.1 },
  dark: { color: "#25282b", roughness: 0.45, metalness: 0.5 },
  print: { color: "#8d9296", roughness: 0.6, metalness: 0 },
} as const;
type Look = keyof typeof LOOKS | "steel" | "legs";

/**
 * Feet of the furniture, and what the customer buys elsewhere: sink, hob,
 * oven, screen. Places and sizes come from the engine. Axes of the furniture.
 */
export function createEquipment(build: FurnitureBuild, surfaces: Surfaces) {
  const root = new Group();
  const byLook = new Map<Look, BufferGeometry[]>();
  const put = (look: Look, geometry: BufferGeometry) => {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    if (flat !== geometry) geometry.dispose();
    for (const name of Object.keys(flat.attributes)) if (!["position", "normal", "uv"].includes(name)) flat.deleteAttribute(name);
    byLook.set(look, [...(byLook.get(look) ?? []), flat]);
  };
  const box = (look: Look, x: number, y: number, z: number, w: number, h: number, d: number, bevel = 2) =>
    put(look, boardGeometry({ id: `${look}${x}`, w, h, d, grain: "x" }, bevel).translate(x + w / 2, y + h / 2, z + d / 2));
  const rod = (look: Look, x: number, y: number, z: number, radius: number, length: number, axis: "x" | "y") => {
    const geometry = new CylinderGeometry(radius, radius, length, 20);
    if (axis === "x") geometry.rotateZ(Math.PI / 2);
    put(look, geometry.translate(x, y, z));
  };

  for (const item of build.hardwareItems)
    if (item.type === "leg")
      for (const { box: b } of item.places) put("legs", new CylinderGeometry(b.w * 0.42, b.w * 0.3, b.h, 18).translate(b.x + b.w / 2, b.y + b.h / 2, b.z + b.d / 2));

  const front = build.spec.depth - 20;
  for (const { type, x, y, z, w, h, d } of appliancesOf(build)) {
    const top = y + h;
    if (type === "sink") {
      box("steel", x, top, z, w, 5, d, 2);
      // The bowl, and the ribbed place beside it for wet plates.
      const bowl = Math.min(w - 70, 420);
      box("dark", x + 35, top + 5, z + 40, bowl, 1, d - 75, 0);
      for (let rib = x + bowl + 70; rib < x + w - 30; rib += 32) box("dark", rib, top + 5, z + 70, 5, 1, d - 140, 0);
      const [tapX, tapZ] = [x + 35 + bowl / 2, z + 18];
      rod("steel", tapX, top + 130, tapZ, 12, 260, "y");
      put("steel", new TorusGeometry(70, 10, 12, 28, Math.PI).rotateY(-Math.PI / 2).translate(tapX, top + 260, tapZ + 70));
      rod("steel", tapX, top + 235, tapZ + 140, 10, 50, "y");
    }
    if (type === "hob") {
      box("glass", x, top, z, w, 6, d, 2);
      for (const [u, v, r] of [[0.27, 0.28, 72], [0.73, 0.28, 92], [0.27, 0.72, 92], [0.73, 0.72, 72]] as const)
        put("print", new RingGeometry(r - 3, r, 40).rotateX(-Math.PI / 2).translate(x + w * u, top + 6.6, z + d * v));
    }
    if (type === "oven") {
      const [left, wide] = [x - 14, w + 28];
      box("glass", left, y, z + d, wide, h - 105, front - z - d, 3);
      box("steel", left, top - 102, z + d, wide, 102, front - z - d, 3);
      rod("steel", left + wide / 2, top - 150, front + 34, 8, wide - 90, "x");
      for (const side of [left + 60, left + wide - 60]) box("steel", side - 5, top - 156, front, 10, 12, 32, 1);
      for (const knob of [0.2, 0.8]) put("dark", new CylinderGeometry(19, 21, 20, 24).rotateX(Math.PI / 2).translate(left + wide * knob, top - 51, front + 10));
      box("glass", left + wide / 2 - 70, top - 70, front, 140, 38, 2, 0);
    }
    if (type === "dishwasher") {
      box("dark", x + 4, y, z, w - 8, h, front - 22 - z, 2);
      box("steel", x + 2, y + 2, front - 20, w - 4, h - 74, 20, 3);
      box("steel", x + 2, top - 68, front - 20, w - 4, 64, 20, 3);
      box("glass", x + w / 2 - 45, top - 52, front, 90, 30, 2, 0);
      rod("steel", x + w / 2, top - 125, front + 30, 8, w - 110, "x");
      for (const side of [x + 75, x + w - 75]) box("steel", side - 5, top - 131, front, 10, 12, 28, 1);
    }
    if (type === "hood") {
      box("steel", x + 2, y, z, w - 4, 42, d, 2);
      box("dark", x + 30, y - 2, z + 30, w - 60, 3, d - 60, 0);
      box("steel", x + 40, y + 42, z, w - 80, h - 42, d - 60, 2);
    }
    if (type === "screen") {
      box("dark", x, y, 22, w, h, 34, 5);
      box("glass", x + 7, y + 7, 56, w - 14, h - 14, 2, 0);
    }
  }

  const own: { dispose(): void }[] = [];
  for (const [look, list] of byLook) {
    const geometry = mergeGeometries(list);
    list.forEach((g) => g.dispose());
    if (!geometry) continue;
    own.push(geometry);
    let material;
    if (look === "steel" || look === "legs") material = surfaces.get(look === "steel" ? "metal-light" : "metal-dark");
    else own.push((material = new MeshStandardMaterial(LOOKS[look])));
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
  }
  return { root, dispose: () => own.forEach((item) => item.dispose()) };
}
