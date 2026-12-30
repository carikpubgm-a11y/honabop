import { Mesh, MeshStandardMaterial, type BufferGeometry } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Finish, FurnitureBuild, MaterialId, TierSelection } from "@/lib/contracts";
import { createFurniture } from "@/features/viewer3d/room-furniture";
import { createSurfaces, PICTURES } from "@/features/viewer3d/surfaces";

/** Everything of one material, in metres. */
export interface ArMesh {
  name: string;
  geometry: BufferGeometry;
  /** Linear, as three.js and glTF keep it. */
  color: readonly [number, number, number];
  roughness: number;
  metalness: number;
  opacity: number;
  /** Name of the picture in public/textures/ar, null for a plain colour. */
  picture: string | null;
}

/**
 * The furniture as a phone's camera view needs it: real size in metres, floor
 * at y = 0, back at z = 0, one mesh per material, doors closed. The same
 * boards as in the 3D room, without the shadows that are painted for it.
 */
export function arModel(build: FurnitureBuild, selection: TierSelection): ArMesh[] {
  const surfaces = createSurfaces({ lite: true, pictures: false });
  const finishes = new Map<MeshStandardMaterial, Finish>();
  const furniture = createFurniture(build, selection, {
    get(finish) {
      const surface = surfaces.get(finish);
      finishes.set(surface, finish);
      return surface;
    },
    dispose: () => surfaces.dispose(),
  });
  furniture.root.updateMatrixWorld(true);

  const byMaterial = new Map<MeshStandardMaterial, BufferGeometry[]>();
  furniture.root.traverse((object) => {
    // Seams and floor shadows are not things: they have materials of their own kind.
    if (!(object instanceof Mesh) || !(object.material instanceof MeshStandardMaterial)) return;
    const source = object.geometry as BufferGeometry;
    const flat = source.index ? source.toNonIndexed() : source.clone();
    flat.applyMatrix4(object.matrixWorld).scale(0.001, 0.001, 0.001);
    const list = byMaterial.get(object.material);
    if (list) list.push(flat);
    else byMaterial.set(object.material, [flat]);
  });

  const meshes: ArMesh[] = [];
  for (const [material, list] of byMaterial) {
    const geometry = mergeGeometries(list);
    list.forEach((part) => part.dispose());
    if (!geometry) continue;
    const finish = finishes.get(material);
    const picture = finish ? PICTURES[finish as MaterialId] : undefined;
    if (picture) {
      const uv = geometry.getAttribute("uv");
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * picture.repeat[0], uv.getY(i) * picture.repeat[1]);
    }
    meshes.push({
      name: (finish ?? `part-${meshes.length}`).replaceAll("-", "_"),
      geometry,
      // The picture has the colour of the finish already.
      color: picture ? [1, 1, 1] : [material.color.r, material.color.g, material.color.b],
      roughness: material.roughness,
      metalness: material.metalness,
      opacity: material.transparent ? material.opacity : 1,
      picture: picture?.file ?? null,
    });
  }
  furniture.dispose();
  surfaces.dispose();
  return meshes;
}

export const arPictureUrl = (picture: string) => `/textures/ar/${picture}.jpg`;
