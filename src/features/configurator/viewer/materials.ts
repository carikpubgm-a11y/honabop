import { Color, MeshStandardMaterial, type Material, type Texture } from "three";
import { MATERIALS, type MaterialId } from "@/lib/contracts";
import { woodTexture } from "./textures";

/** Materials of the wardrobe itself plus bought metal parts. */
export type Finish = MaterialId | "metal-dark" | "metal-light" | "glass-frame";

const LOOK = {
  matte: { roughness: 0.82, metalness: 0, envMapIntensity: 0.55 },
  satin: { roughness: 0.4, metalness: 0, envMapIntensity: 0.8 },
  wood: { roughness: 0.62, metalness: 0, envMapIntensity: 0.6 },
  mirror: { roughness: 0.02, metalness: 1, envMapIntensity: 1.05 },
  glass: { roughness: 0.04, metalness: 0.1, envMapIntensity: 1.6 },
  metal: { roughness: 0.34, metalness: 0.85, envMapIntensity: 1 },
} as const;

const METAL: Record<"metal-dark" | "metal-light" | "glass-frame", string> = {
  "metal-dark": "#34373a",
  "metal-light": "#c3c5c5",
  "glass-frame": MATERIALS["glass-alu"].accent,
};

/**
 * Draws a hairline along every edge of every board, never thinner than about
 * one pixel: this is the banding close up and the joint line from afar.
 */
function withEdgeLines(material: MeshStandardMaterial, edge: string, strength: number) {
  const uEdge = { value: new Color(edge) };
  const uStrength = { value: strength };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uEdge = uEdge;
    shader.uniforms.uStrength = uStrength;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 face;\nvarying vec4 vFace;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFace = face;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uEdge;\nuniform float uStrength;\nvarying vec4 vFace;")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        {
          vec2 px = max(fwidth(vFace.xy), vec2(1e-4));
          vec2 toEdge = min(vFace.xy, vFace.zw - vFace.xy);
          vec2 line = 1.0 - smoothstep(max(vec2(1.4), px * 0.5), max(vec2(2.2), px * 1.5), toEdge);
          line *= smoothstep(vec2(2.0), vec2(7.0), vFace.zw / px);
          diffuseColor.rgb = mix(diffuseColor.rgb, uEdge * vColor.rgb, max(line.x, line.y) * uStrength);
        }`,
      );
  };
  material.customProgramCacheKey = () => "board-edges";
}

export function createMaterial(finish: Finish, lite: boolean): MeshStandardMaterial {
  if (finish === "metal-dark" || finish === "metal-light" || finish === "glass-frame") {
    return new MeshStandardMaterial({ color: METAL[finish], ...LOOK.metal });
  }
  const { color, accent, look } = MATERIALS[finish];
  const material = new MeshStandardMaterial({ ...LOOK[look], color, vertexColors: true });
  if (look === "wood") {
    material.map = woodTexture(color, accent, finish.length * 7919, lite);
    material.color.set("#ffffff");
  }
  if (look === "glass") {
    material.transparent = true;
    material.opacity = 0.34;
    material.depthWrite = false;
    return material;
  }
  // White boards need a darker joint line than their accent, or it disappears.
  const joint = `#${new Color(accent).multiplyScalar(look === "wood" ? 0.7 : 0.62).getHexString()}`;
  withEdgeLines(material, joint, look === "mirror" ? 0.9 : 0.75);
  return material;
}

export function disposeMaterial(material: Material & { map?: Texture | null }) {
  material.map?.dispose();
  material.dispose();
}
