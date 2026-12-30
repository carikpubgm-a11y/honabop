/**
 * The one place to swap the hero furniture. Set `source` to "glb", put the two
 * files under public/models and check that the mesh names in `parts` match.
 */
export const heroModel: HeroModelConfig = {
  source: "procedural",
  glb: { desktop: "/models/hero.glb", mobile: "/models/hero-mobile.glb" },
  sizeMm: { width: 2200, height: 820, depth: 950 },
  parts: { frame: "Frame", fabric: "Fabric", legs: "Legs" },
};

export interface HeroModelConfig {
  source: "procedural" | "glb";
  glb: { desktop: string; mobile: string };
  sizeMm: { width: number; height: number; depth: number };
  /** Mesh names expected inside the GLB. */
  parts: { frame: string; fabric: string; legs: string };
}
