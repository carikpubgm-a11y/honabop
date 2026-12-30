import { Color, MeshStandardMaterial, ShaderChunk, ShaderMaterial, Vector2, Vector3, type Texture, type WebGLProgramParametersWithUniforms } from "three";
import { CONTACT_AREA } from "./surface";
import { FABRICS, INK, OAK, PAPER, srgb } from "./palette";

/** Direction towards the sun behind the window on the left. */
export const SUN = new Vector3(-0.74, 0.52, 0.43).normalize();

export function createSceneUniforms(surface: Texture, sofaHeight: number, sofaWidth: number, blockout: boolean) {
  return {
    uSurface: { value: surface },
    uPaper: { value: srgb(PAPER) },
    uInk: { value: srgb(INK) },
    uSun: { value: SUN },
    uSofa: { value: new Vector2(sofaWidth, sofaHeight) },
    /** 0 in blockout: no hatching, weave, planks or window. */
    uDetail: { value: blockout ? 0 : 1 },
    uReveal: { value: 0 },
    uFabric: { value: 0 },
    uVolume: { value: 0 },
    uRoom: { value: 0 },
  };
}
export type SceneUniforms = ReturnType<typeof createSceneUniforms>;

const shared = /* glsl */ `
  uniform sampler2D uSurface;
  uniform vec3 uPaper;
  uniform vec3 uInk;
  uniform vec3 uSun;
  uniform vec2 uSofa;
  uniform float uDetail;
  uniform float uReveal;
  uniform float uFabric;
  uniform float uVolume;
  uniform float uRoom;
  varying vec3 vPlace;
  varying vec3 vFacing;

  float cloud( vec2 p ) { return texture2D( uSurface, p ).a; }

  // Share of sunlight that comes through the window panes and reaches p.
  float throughWindow( vec3 p ) {
    float t = ( -2.9 - p.x ) / uSun.x;
    vec3 q = p + uSun * t;
    vec2 w = vec2( q.z, q.y );
    float s = 0.02 + 0.022 * abs( t );
    vec2 lo = vec2( 1.15, 2.35 );
    vec2 hi = vec2( 2.75, 4.4 );
    vec2 open = smoothstep( lo - s, lo + s, w ) * ( 1.0 - smoothstep( hi - s, hi + s, w ) );
    vec2 mid = ( lo + hi ) * 0.5;
    vec2 bar = smoothstep( 0.02, 0.05 + s, abs( w - mid ) );
    return open.x * open.y * mix( 0.45, 1.0, bar.x * bar.y );
  }
`;

/** The furniture as a hatched pencil drawing on paper. */
const sketchFragment = /* glsl */ `
  varying float vAo;

  // Strokes of a soft pencil across the shaded sides.
  float hatch( vec3 p, vec3 n, float dark ) {
    vec3 a = abs( n );
    vec2 q = a.y > a.x && a.y > a.z ? p.xz : a.x > a.z ? p.zy : p.xy;
    float along = q.x + q.y;
    float across = ( q.x - q.y ) * 46.0 + ( cloud( q * 0.9 ) - 0.5 ) * 2.2;
    float line = abs( fract( across ) - 0.5 ) * 2.0;
    float soft = fwidth( across ) * 1.4;
    float width = clamp( dark, 0.0, 1.0 ) * 0.62;
    float grain = 0.55 + 0.75 * cloud( vec2( along * 0.7, floor( across ) * 0.37 ) );
    return smoothstep( 1.0 - width - soft, 1.0 - width + soft, line ) * step( 0.02, width ) * grain;
  }

  vec3 sketch( vec3 facing ) {
    if ( uVolume <= 0.0 ) return uPaper;
    float lit = 0.5 + 0.5 * dot( facing, normalize( vec3( -0.45, 0.8, 0.5 ) ) );
    float tone = uVolume * clamp( 1.05 - lit, 0.0, 1.0 ) * ( 1.0 + 0.6 * ( 1.0 - vAo ) );
    float shade = tone * mix( 0.42, 0.16, uDetail );
    float pencil = uDetail * ( hatch( vPlace, facing, tone * 1.15 - 0.12 ) * 0.42 + hatch( vPlace.zyx * vec3( 1.0, -1.0, 1.0 ), facing.zyx, tone * 1.1 - 0.5 ) * 0.4 );
    return mix( uPaper, uInk, clamp( shade + pencil * uVolume + uVolume * uDetail * ( 1.0 - vAo ) * 0.18, 0.0, 0.85 ) );
  }
`;

const sofaFragment = /* glsl */ `
  uniform vec3 uFabricA;
  uniform vec3 uFabricB;
  uniform vec3 uFabricC;

  vec3 around( vec3 p, vec3 n ) {
    p *= 4.0;
    vec3 w = pow( abs( n ), vec3( 5.0 ) );
    w /= w.x + w.y + w.z;
    return texture2D( uSurface, p.zy ).rgb * w.x + texture2D( uSurface, p.xz ).rgb * w.y + texture2D( uSurface, p.xy ).rgb * w.z;
  }

  // slope: change of surface height, in metres, to the next pixel right and up.
  vec3 bend( vec3 pos, vec3 n, vec2 slope ) {
    vec3 sx = dFdx( pos );
    vec3 sy = dFdy( pos );
    vec3 r1 = cross( sy, n );
    vec3 r2 = cross( n, sx );
    float det = dot( sx, r1 );
    vec3 grad = sign( det ) * ( slope.x * r1 + slope.y * r2 );
    return normalize( abs( det ) * n - grad );
  }

`;

type Shader = WebGLProgramParametersWithUniforms;

function patch(shader: Shader, uniforms: Record<string, { value: unknown }>, vertexExtra: { declare: string; run: string }) {
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `#include <common>\nvarying vec3 vPlace;\nvarying vec3 vFacing;\n${vertexExtra.declare}`)
    .replace(
      "#include <project_vertex>",
      `#include <project_vertex>\nvPlace = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;\nvFacing = normalize( mat3( modelMatrix ) * objectNormal );\n${vertexExtra.run}`,
    );
  // Only sunlight that passes the window reaches the room.
  const lights = ShaderChunk.lights_fragment_begin.replace(
    "getDirectionalLightInfo( directionalLight, directLight );",
    "getDirectionalLightInfo( directionalLight, directLight );\n#if UNROLLED_LOOP_INDEX == 0\ndirectLight.color *= windowShare;\n#endif",
  );
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <lights_fragment_begin>", `float windowShare = mix( 1.0, throughWindow( vPlace ), uDetail * smoothstep( 0.0, 0.8, uRoom ) );\n${lights}`);
}

/** The bare sketch, all that the first two scenes need: no lights, no shadows, a fraction of the shader. */
export function createSketchMaterial(uniforms: SceneUniforms): ShaderMaterial {
  return new ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      attribute float aAo;
      varying float vAo;
      varying vec3 vPlace;
      varying vec3 vFacing;
      void main() {
        vAo = aAo;
        vPlace = position;
        vFacing = normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
      }`,
    fragmentShader: `${shared}\n${sketchFragment}\nvoid main() { gl_FragColor = vec4( sketch( normalize( vFacing ) ), 1.0 ); }`,
  });
}

/** Paper sketch that turns into fabric (or oak for the legs) from the floor up. */
export function createSofaMaterial(uniforms: SceneUniforms, surface: "fabric" | "wood", fine: boolean): MeshStandardMaterial {
  const wood = surface === "wood";
  const material = new MeshStandardMaterial({ roughness: wood ? 0.55 : 0.94, metalness: 0 });
  if (fine) material.defines = { ...material.defines, FINE_CLOTH: "" };
  const own = {
    uFabricA: { value: new Color(wood ? OAK : FABRICS[0]) },
    uFabricB: { value: new Color(wood ? OAK : FABRICS[1]) },
    uFabricC: { value: new Color(wood ? OAK : FABRICS[2]) },
  };
  material.customProgramCacheKey = () => `hero-${surface}`;
  material.onBeforeCompile = (shader) => {
    patch(shader, { ...uniforms, ...own }, { declare: "attribute float aAo;\nvarying float vAo;", run: "vAo = aAo;" });
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${shared}\n${sketchFragment}\n${sofaFragment}`)
      .replace(
        "#include <map_fragment>",
        /* glsl */ `
        vec3 facing = normalize( vFacing );
        // The next fabric sweeps in from left to right.
        float sweep = vPlace.x / uSofa.x + 0.5 + ( cloud( vPlace.zy * 0.8 ) - 0.5 ) * 0.12 * uDetail;
        float second = 1.0 - smoothstep( -0.012, 0.012, sweep - ( uFabric * 1.2 - 0.1 ) );
        float third = 1.0 - smoothstep( -0.012, 0.012, sweep - ( ( uFabric - 1.0 ) * 1.2 - 0.1 ) );
        diffuseColor.rgb = mix( mix( uFabricA, uFabricB, second ), uFabricC, third );
        vec2 relief = vec2( 0.0 );
        ${
          wood
            ? `diffuseColor.rgb *= mix( 1.0, 0.72 + 0.5 * cloud( vec2( ( vPlace.x + vPlace.z ) * 3.0, vPlace.y * 0.5 ) ), uDetail );`
            : `
        vec3 pile = mix( mix( vec3( 1.0, 0.0, 0.0 ), vec3( 0.0, 1.0, 0.0 ), second ), vec3( 0.0, 0.0, 1.0 ), third );
        float height = dot( around( vPlace, facing ), pile );
        float depth = uDetail * mix( mix( 0.0028, 0.0012, second ), 0.0028, third );
        #ifdef FINE_CLOTH
          relief = depth * vec2( dot( around( vPlace + dFdx( vPlace ), facing ), pile ) - height, dot( around( vPlace + dFdy( vPlace ), facing ), pile ) - height );
        #else
          relief = depth * vec2( dFdx( height ), dFdy( height ) );
        #endif
        diffuseColor.rgb *= mix( 1.0, 0.8 + 0.32 * height, uDetail );
        diffuseColor.rgb *= mix( 1.0, 0.93 + 0.14 * cloud( vPlace.xy * 0.45 + vPlace.zz * 0.3 ), uDetail );`
        }`,
      )
      .replace("#include <normal_fragment_maps>", /* glsl */ `
        // No relief on the very edge: there one pixel covers too much cloth.
        float open = smoothstep( 0.08, 0.4, abs( dot( normal, normalize( vViewPosition ) ) ) );
        normal = bend( - vViewPosition, normal, relief * open );`)
      .replace(
        "#include <aomap_fragment>",
        /* glsl */ `
        reflectedLight.indirectDiffuse *= vAo;
        reflectedLight.directDiffuse *= mix( 1.0, vAo, 0.45 );
        // Fibres catch light at grazing angles.
        float rim = pow( 1.0 - saturate( dot( normal, geometryViewDir ) ), 3.0 );
        reflectedLight.indirectDiffuse *= 1.0 + ${wood ? "0.0" : "0.55"} * uDetail * rim;`,
      )
      .replace(
        "#include <dithering_fragment>",
        /* glsl */ `
        float level = uReveal * ( uSofa.y + 0.1 ) - 0.04;
        float line = vPlace.y - level + ( cloud( vPlace.xz * 0.7 + vPlace.y * 0.3 ) - 0.5 ) * 0.07 * uDetail;
        float dressed = 1.0 - smoothstep( -0.004, 0.004, line );
        gl_FragColor.rgb = mix( sketch( facing ), gl_FragColor.rgb, dressed );`,
      );
  };
  return material;
}

/** Floor and wall: bare paper that the room soaks into like a watercolour. */
export function createRoomMaterial(uniforms: SceneUniforms, kind: "floor" | "wall" | "skirting", contact: Texture): MeshStandardMaterial {
  const colors = { floor: "#b98a5a", wall: "#e4ae9a", skirting: "#e3bda9" };
  const material = new MeshStandardMaterial({ color: colors[kind], roughness: kind === "floor" ? 0.62 : 0.95 });
  material.customProgramCacheKey = () => `hero-${kind}`;
  material.onBeforeCompile = (shader) => {
    patch(shader, { ...uniforms, uContact: { value: contact }, uArea: { value: new Vector2(CONTACT_AREA.width, CONTACT_AREA.height) } }, { declare: "", run: "" });
    const floor = kind === "floor";
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${shared}\nuniform sampler2D uContact;\nuniform vec2 uArea;`)
      .replace(
        "#include <map_fragment>",
        /* glsl */ `
        vec2 contactUv = ${floor ? "vPlace.xz / uArea + 0.5" : "vec2( vPlace.x / uArea.x + 0.5, vPlace.y / uArea.y )"};
        float contact = 1.0 - texture2D( uContact, contactUv ).r;
        ${
          floor
            ? /* glsl */ `
        // Oak boards, 14 cm wide, running along the wall.
        float row = vPlace.z / 0.14;
        float board = floor( row );
        float length_ = 1.7;
        float shift = fract( sin( board * 12.9898 ) * 43758.5453 );
        float col = vPlace.x / length_ + shift;
        float tint = fract( sin( dot( vec2( board, floor( col ) ), vec2( 39.3468, 11.135 ) ) ) * 24634.6345 );
        float grain = cloud( vec2( vPlace.x * 0.35 + tint * 7.0, vPlace.z * 3.6 + tint ) );
        float gap = min( abs( fract( row ) - 0.5 ) * -2.0 + 1.0, ( abs( fract( col ) - 0.5 ) * -2.0 + 1.0 ) * length_ / 0.14 );
        float seam = smoothstep( 0.0, 0.03 + fwidth( row ) * 1.5, gap );
        diffuseColor.rgb *= mix( 1.0, ( 0.86 + 0.2 * tint ) * ( 0.8 + 0.4 * grain ) * mix( 0.62, 1.0, seam ), uDetail );`
            : /* glsl */ `
        diffuseColor.rgb *= mix( 1.0, 0.93 + 0.1 * cloud( vPlace.xy * 0.16 ) + 0.06 * cloud( vPlace.xy * 0.9 ), uDetail );`
        }`,
      )
      .replace("#include <aomap_fragment>", "reflectedLight.indirectDiffuse *= 1.0 - contact * 0.95;\nreflectedLight.directDiffuse *= 1.0 - contact * 0.4;")
      .replace(
        "#include <dithering_fragment>",
        /* glsl */ `
        // The wash spreads from behind the sofa.
        float far = length( vec3( vPlace.x * 0.8, vPlace.y - 0.3, ( vPlace.z + 0.6 ) * 0.9 ) );
        float edge = far + ( cloud( vPlace.xy * 0.22 + vPlace.zz * 0.17 ) - 0.5 ) * 1.5 * uDetail - uRoom * uRoom * 11.0 - uRoom * 0.8 + 0.6;
        float soaked = 1.0 - smoothstep( -0.09, 0.03, edge );
        float pigment = smoothstep( -0.32, -0.02, edge ) * soaked * ( 1.0 - uRoom );
        vec3 bare = uPaper * ( 1.0 - ${floor ? "contact * 0.34 * smoothstep( 0.0, 0.35, uReveal )" : "0.0"} );
        gl_FragColor.rgb = mix( bare, gl_FragColor.rgb * ( 1.0 - 0.14 * pigment * uDetail ), soaked );`,
      );
  };
  return material;
}
