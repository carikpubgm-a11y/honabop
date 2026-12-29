import { InstancedBufferAttribute, MinEquation, CustomBlending, OneFactor, Vector4 } from "three";
import { LineMaterial } from "three/addons/lines/LineMaterial.js";
import { LineSegments2 } from "three/addons/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/addons/lines/LineSegmentsGeometry.js";
import type { Stroke, StrokeKind } from "../model/sofa";
import { INK, MEASURE, PAPER, srgb } from "./palette";

export type LineStroke = Omit<Stroke, "kind"> & { kind: StrokeKind | "dimension" };
const KINDS = { guide: 0, contour: 1, edge: 2, dimension: 3 } as const;

export const strokeUniforms = () => ({
  /** Drawn share and strength of guides, contours, edges and dimension lines. */
  uDrawn: { value: new Vector4(1, 0, 0, 0) },
  uStrength: { value: new Vector4(1, 1, 1, 1) },
  /** Lines below this height have turned into fabric. */
  uLineCut: { value: -1 },
  uWobble: { value: 0 },
  uWobblePhase: { value: 0 },
});

/** All pencil and dimension lines in one draw call. */
export function createStrokes(strokes: LineStroke[], uniforms: ReturnType<typeof strokeUniforms>) {
  const positions: number[] = [];
  const timing: number[] = [];
  const style: number[] = [];
  strokes.forEach((stroke, id) => {
    const count = stroke.points.length - 1;
    for (let i = 0; i < count; i++) {
      positions.push(...stroke.points[i]!, ...stroke.points[i + 1]!);
      const at = (k: number) => stroke.from + ((stroke.to - stroke.from) * k) / count;
      timing.push(at(i), at(i + 1), i / count, (i + 1) / count);
      style.push(KINDS[stroke.kind], stroke.weight, id * 0.618);
    }
  });
  const geometry = new LineSegmentsGeometry().setPositions(positions);
  geometry.setAttribute("aTiming", new InstancedBufferAttribute(new Float32Array(timing), 4));
  geometry.setAttribute("aStyle", new InstancedBufferAttribute(new Float32Array(style), 3));

  const material = new LineMaterial({
    linewidth: 1.7,
    transparent: true,
    depthWrite: false,
    // Darkest wins: overlapping joints of a line never show as dots.
    blending: CustomBlending,
    blendEquation: MinEquation,
    blendSrc: OneFactor,
    blendDst: OneFactor,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, {
      uPaper: { value: srgb(PAPER) },
      uInk: { value: srgb(INK) },
      uMeasure: { value: srgb(MEASURE) },
    });
    shader.vertexShader = shader.vertexShader
      .replace(
        "void main() {",
        /* glsl */ `
        attribute vec4 aTiming;
        attribute vec3 aStyle;
        uniform float uWobble;
        uniform float uWobblePhase;
        varying vec2 vDraw;
        varying vec3 vStyle;
        varying float vHeight;
        // A smooth offset that depends on the place only, so joints stay closed.
        vec3 hand( vec3 p, float seed ) {
          if ( aStyle.x > 2.5 ) return p;
          vec3 q = p * 9.0 + seed * 7.0 + uWobblePhase * 1.7;
          return p + uWobble * ( aStyle.x > 0.5 && aStyle.y < 0.5 ? 2.2 : 1.0 ) * vec3( sin( q.y * 1.3 + q.z ), sin( q.x + q.z * 0.7 ), sin( q.x * 0.8 + q.y ) );
        }
        // Towards the camera, so a line on a surface is not swallowed by it.
        vec4 lift( vec4 p ) { return vec4( p.xyz * ( 1.0 - 0.014 / length( p.xyz ) ), 1.0 ); }
        void main() {
          float atEnd = step( 0.5, position.y );
          vDraw = mix( aTiming.xz, aTiming.yw, atEnd );
          vStyle = aStyle;
          vHeight = mix( instanceStart.y, instanceEnd.y, atEnd );`,
      )
      .replace("modelViewMatrix * vec4( instanceStart, 1.0 )", "lift( modelViewMatrix * vec4( hand( instanceStart, aStyle.z ), 1.0 ) )")
      .replace("modelViewMatrix * vec4( instanceEnd, 1.0 )", "lift( modelViewMatrix * vec4( hand( instanceEnd, aStyle.z ), 1.0 ) )");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "void main() {",
        /* glsl */ `
        uniform vec4 uDrawn;
        uniform vec4 uStrength;
        uniform float uLineCut;
        uniform vec3 uPaper;
        uniform vec3 uInk;
        uniform vec3 uMeasure;
        varying vec2 vDraw;
        varying vec3 vStyle;
        varying float vHeight;
        float pick( vec4 v, float kind ) {
          return kind < 0.5 ? v.x : kind < 1.5 ? v.y : kind < 2.5 ? v.z : v.w;
        }
        void main() {
          float strength = pick( uStrength, vStyle.x ) * vStyle.y;
          float drawn = pick( uDrawn, vStyle.x );
          if ( vDraw.x >= drawn || drawn < 0.001 || strength <= 0.003 ) discard;
          if ( vStyle.x < 2.5 ) {
            strength *= smoothstep( -0.03, 0.05, vHeight - uLineCut );
            // Pencil pressure: lighter at both ends, uneven along the way.
            float u = vDraw.y;
            strength *= 0.72 + 0.28 * smoothstep( 0.0, 0.12, u ) * smoothstep( 1.0, 0.85, u );
            strength *= 0.86 + 0.14 * sin( u * 37.0 + vStyle.z * 11.0 ) * sin( u * 13.0 + vStyle.z * 5.0 );
            // Paper tooth: graphite skips over the hollows.
            vec2 tooth = floor( gl_FragCoord.xy );
            strength *= 0.84 + 0.16 * smoothstep( 0.1, 0.75, fract( 52.98 * fract( dot( tooth, vec2( 0.0671, 0.00584 ) ) ) ) );
          }`,
      )
      .replace(
        "#include <premultiplied_alpha_fragment>",
        "gl_FragColor = vec4( mix( uPaper, vStyle.x < 2.5 ? uInk : uMeasure, strength ), 1.0 );",
      );
  };
  const mesh = new LineSegments2(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  return {
    mesh,
    /** In CSS pixels; three keeps the resolution uniform in step by itself. */
    setWidth(pixels: number) {
      material.linewidth = pixels;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
