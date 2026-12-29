import { Color, MeshLambertMaterial, type Texture } from "three";
import { MATERIALS, type MaterialId } from "@/lib/contracts";
import { plainTexture, roomTexture, woodTexture } from "./textures";

/** Materials of the wardrobe itself plus bought metal parts. */
export type Finish = MaterialId | "metal-dark" | "metal-light" | "glass-frame";

interface Look {
  /** Share of the painted room seen in the surface, head-on and at a grazing angle. */
  reflect: number;
  grazing: number;
  /** 0: a sharp mirror. Each step halves the detail. */
  blur: number;
  /** Strength of the joint and banding lines. */
  seam: number;
}

const LOOKS: Record<"matte" | "satin" | "wood" | "mirror" | "glass" | "metal" | "darkMetal", Look> = {
  matte: { reflect: 0, grazing: 0.05, blur: 5, seam: 0.75 },
  satin: { reflect: 0.07, grazing: 0.4, blur: 4, seam: 0.75 },
  wood: { reflect: 0.02, grazing: 0.14, blur: 5, seam: 0.75 },
  mirror: { reflect: 0.96, grazing: 0, blur: 1, seam: 0.9 },
  glass: { reflect: 0.14, grazing: 0.6, blur: 1, seam: 0 },
  metal: { reflect: 0.5, grazing: 0.2, blur: 4, seam: 0 },
  darkMetal: { reflect: 0.1, grazing: 0.3, blur: 4, seam: 0 },
};

const METAL = { "metal-dark": "#34373a", "metal-light": "#c3c5c5", "glass-frame": MATERIALS["glass-alu"].accent } as const;
const isMetal = (finish: Finish): finish is keyof typeof METAL => finish in METAL;

/**
 * Every surface is the same small shader with other numbers, so the graphics
 * driver compiles one program instead of one per material. Added to Lambert:
 * a hairline along the edges of each board, never thinner than about a pixel
 * (banding close up, joint line from afar), and a painted room as reflection.
 */
function patch(material: MeshLambertMaterial, look: Look, seam: string, room: Texture) {
  const uniforms = {
    uSeam: { value: new Color(seam) },
    uSeamStrength: { value: look.seam },
    uReflect: { value: look.reflect },
    uGrazing: { value: look.grazing },
    uBlur: { value: look.blur },
    uRoom: { value: room },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 face;\nvarying vec4 vFace;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFace = face;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform vec3 uSeam;
        uniform float uSeamStrength, uReflect, uGrazing, uBlur;
        uniform sampler2D uRoom;
        varying vec4 vFace;`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec2 px = max(fwidth(vFace.xy), vec2(1e-4));
        vec2 toEdge = min(vFace.xy, vFace.zw - vFace.xy);
        vec2 line = 1.0 - smoothstep(max(vec2(1.4), px * 0.5), max(vec2(2.2), px * 1.5), toEdge);
        line *= smoothstep(vec2(2.0), vec2(7.0), vFace.zw / px);
        float seam = max(line.x, line.y) * uSeamStrength;
        diffuseColor.rgb = mix(diffuseColor.rgb, uSeam * vColor.rgb, seam);`,
      )
      .replace(
        "#include <opaque_fragment>",
        `vec3 look = normalize(vViewPosition);
        vec3 bounce = transformDirectionByInverseViewMatrix(reflect(-look, normal), viewMatrix);
        float share = uReflect + uGrazing * pow(1.0 - saturate(dot(look, normal)), 4.0);
        share *= 1.0 - seam;
        outgoingLight = mix(outgoingLight, textureLod(uRoom, equirectUv(bounce), uBlur).rgb, share);
        diffuseColor.a = max(diffuseColor.a, share);
        #include <opaque_fragment>`,
      );
  };
  material.customProgramCacheKey = () => "wardrobe-surface";
}

export interface MaterialSet {
  get(finish: Finish): MeshLambertMaterial;
  dispose(): void;
}

/** Materials are made on first use and share the room and the plain texture. */
export function createMaterials(lite: boolean): MaterialSet {
  const made = new Map<Finish, MeshLambertMaterial>();
  const room = roomTexture();
  // A one-pixel map keeps plain boards on the same shader as wood.
  const plain = plainTexture();

  const create = (finish: Finish) => {
    if (isMetal(finish)) {
      const material = new MeshLambertMaterial({ color: METAL[finish], map: plain, vertexColors: true });
      patch(material, finish === "metal-light" ? LOOKS.metal : LOOKS.darkMetal, "#000000", room);
      return material;
    }
    const { color, accent, look } = MATERIALS[finish];
    const wood = look === "wood";
    const glass = look === "glass";
    const material = new MeshLambertMaterial({
      color: wood ? "#ffffff" : color,
      map: wood ? woodTexture(finish, lite) : plain,
      vertexColors: true,
      transparent: glass,
      opacity: glass ? 0.3 : 1,
      depthWrite: !glass,
    });
    // White boards need a darker joint line than their accent, or it disappears.
    const joint = new Color(accent).multiplyScalar(wood ? 0.7 : 0.62);
    patch(material, LOOKS[look], `#${joint.getHexString()}`, room);
    return material;
  };

  return {
    get(finish) {
      let material = made.get(finish);
      if (!material) made.set(finish, (material = create(finish)));
      return material;
    },
    dispose() {
      for (const material of made.values()) {
        material.map?.dispose();
        material.dispose();
      }
      made.clear();
      room.dispose();
      plain.dispose();
    },
  };
}
