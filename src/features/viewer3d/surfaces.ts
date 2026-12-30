import { Color, MeshPhysicalMaterial, MeshStandardMaterial } from "three";
import { MATERIALS, type Finish } from "@/lib/contracts";

/** Physical surfaces shared by every 3D view. Free them together with the scene. */
export interface Surfaces {
  get(finish: Finish): MeshStandardMaterial;
  dispose(): void;
}

const METAL: Record<Exclude<Finish, keyof typeof MATERIALS>, { color: string; roughness: number; metalness: number }> = {
  "metal-dark": { color: "#2b2d30", roughness: 0.38, metalness: 0.9 },
  "metal-light": { color: "#c9cbcc", roughness: 0.24, metalness: 1 },
  zinc: { color: "#b9bdc2", roughness: 0.3, metalness: 1 },
  "glass-frame": { color: "#6f7679", roughness: 0.35, metalness: 0.95 },
  rubber: { color: "#1d1e20", roughness: 0.9, metalness: 0 },
};
const isMetal = (finish: Finish): finish is keyof typeof METAL => finish in METAL;

const ROUGHNESS = { matte: 0.72, satin: 0.42, wood: 0.58, mirror: 0.03, glass: 0.05 } as const;

/**
 * Plain colours for now. The render module replaces the inside of this
 * function with painted textures; the signature stays.
 */
export function createSurfaces(_options: { lite: boolean }): Surfaces {
  const made = new Map<Finish, MeshStandardMaterial>();
  const create = (finish: Finish): MeshStandardMaterial => {
    if (isMetal(finish)) return new MeshStandardMaterial(METAL[finish]);
    const { color, look } = MATERIALS[finish];
    if (look === "glass")
      return new MeshPhysicalMaterial({ color, roughness: ROUGHNESS.glass, transparent: true, opacity: 0.32, depthWrite: false });
    return new MeshStandardMaterial({ color: new Color(color), roughness: ROUGHNESS[look], metalness: look === "mirror" ? 1 : 0 });
  };
  return {
    get(finish) {
      let surface = made.get(finish);
      if (!surface) made.set(finish, (surface = create(finish)));
      return surface;
    },
    dispose() {
      for (const surface of made.values()) {
        surface.map?.dispose();
        surface.normalMap?.dispose();
        surface.roughnessMap?.dispose();
        surface.dispose();
      }
      made.clear();
    },
  };
}
