import { Color, MeshPhysicalMaterial, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, TextureLoader, type Texture } from "three";
import { MATERIALS, type Finish, type MaterialId } from "@/lib/contracts";

/** Physical surfaces shared by every 3D view. Free them together with the scene. */
export interface Surfaces {
  get(finish: Finish): MeshStandardMaterial;
  dispose(): void;
}

const METAL: Record<Exclude<Finish, keyof typeof MATERIALS>, { color: string; roughness: number; metalness: number }> = {
  "metal-dark": { color: "#34363a", roughness: 0.38, metalness: 0.9 },
  "metal-light": { color: "#c9cbcc", roughness: 0.24, metalness: 1 },
  zinc: { color: "#b9bdc2", roughness: 0.3, metalness: 1 },
  "glass-frame": { color: "#6f7679", roughness: 0.35, metalness: 0.95 },
  rubber: { color: "#1d1e20", roughness: 0.9, metalness: 0 },
};
const isMetal = (finish: Finish): finish is keyof typeof METAL => finish in METAL;

const ROUGHNESS: Partial<Record<MaterialId, number>> = {
  "ldsp-oak": 0.56,
  "mdf-film-oak": 0.46,
  "veneer-oak": 0.48,
  "worktop-oak": 0.44,
  "worktop-stone": 0.26,
  "mdf-film-matte": 0.44,
  "mdf-painted": 0.48,
};
const LOOK = { matte: 0.6, satin: 0.42, wood: 0.52, mirror: 0.03, glass: 0.05 } as const;

/**
 * Painted by scripts/render/textures.py, the same pictures Blender uses. One
 * repeat is GRAIN_TILE_MM (620 × 2600 mm), the units of `boardGeometry`.
 */
export const PICTURES: Partial<Record<MaterialId, { file: string; repeat: readonly [number, number] }>> = {
  "ldsp-oak": { file: "ldsp-oak", repeat: [1, 1] },
  "mdf-film-oak": { file: "mdf-film-oak", repeat: [1, 1] },
  "veneer-oak": { file: "veneer-oak", repeat: [1, 1] },
  "worktop-oak": { file: "worktop-oak", repeat: [1, 1] },
  // Its own tile is 900 × 900 mm.
  "worktop-stone": { file: "worktop-stone", repeat: [620 / 900, 2600 / 900] },
};
export const textureUrl = (file: string) => `/textures/${file}.webp`;

/**
 * Every finish as a physical surface. The plain colour is there at once, the
 * grain follows when its picture has arrived; `onChange` is called then, for
 * views that draw only when something changed.
 */
export function createSurfaces({ lite, pictures = true, onChange }: { lite: boolean; pictures?: boolean; onChange?: () => void }): Surfaces {
  const made = new Map<Finish, MeshStandardMaterial>();
  const textures: Texture[] = [];
  let alive = true;
  // Tests and the server draw nothing.
  const loader = !pictures || typeof document === "undefined" ? null : new TextureLoader();

  const load = (file: string, repeat: readonly [number, number], ready: (texture: Texture) => void) => {
    if (!loader) return;
    const texture = loader.load(textureUrl(file), () => {
      if (!alive) return;
      ready(texture);
      onChange?.();
    });
    texture.wrapS = texture.wrapT = RepeatWrapping;
    texture.repeat.set(...repeat);
    texture.anisotropy = lite ? 2 : 8;
    textures.push(texture);
  };

  const create = (finish: Finish): MeshStandardMaterial => {
    if (isMetal(finish)) return new MeshStandardMaterial(METAL[finish]);
    const { color, look } = MATERIALS[finish];
    if (look === "glass")
      return new MeshPhysicalMaterial({ color, roughness: LOOK.glass, transparent: true, opacity: 0.32, depthWrite: false });
    const surface = new MeshStandardMaterial({ color: new Color(color), roughness: ROUGHNESS[finish] ?? LOOK[look], metalness: look === "mirror" ? 1 : 0 });
    const picture = PICTURES[finish];
    if (picture) {
      load(picture.file, picture.repeat, (texture) => {
        texture.colorSpace = SRGBColorSpace;
        surface.map = texture;
        // The picture has the colour of the finish already.
        surface.color.set("#ffffff");
        surface.needsUpdate = true;
      });
      if (look === "wood" && !lite)
        load("ldsp-oak-height", picture.repeat, (texture) => {
          surface.bumpMap = texture;
          surface.bumpScale = 0.35;
          surface.needsUpdate = true;
        });
    }
    return surface;
  };

  return {
    get(finish) {
      let surface = made.get(finish);
      if (!surface) made.set(finish, (surface = create(finish)));
      return surface;
    },
    dispose() {
      alive = false;
      for (const texture of textures) texture.dispose();
      for (const surface of made.values()) surface.dispose();
      made.clear();
    },
  };
}
