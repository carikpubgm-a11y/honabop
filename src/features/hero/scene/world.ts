import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  DirectionalLight,
  Group,
  HemisphereLight,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  PlaneGeometry,
  RedFormat,
  RepeatWrapping,
  RGBAFormat,
  Vector3,
  Vector4,
  type Material,
  type PerspectiveCamera,
  type Scene,
  type WebGLRenderer,
} from "three";
import type { MeshData } from "../model/mesh-data";
import { framingAt, type StoryState } from "../story/shots";
import type { SceneData } from "./bake";
import { createRoomMaterial, createSceneUniforms, createSketchMaterial, createSofaMaterial, SUN } from "./materials";
import { createStrokes, strokeUniforms } from "./strokes";
import { CONTACT_MAP } from "./surface";

export interface DimensionLabel {
  /** Millimetres, measured on the model itself. */
  mm: number;
  x: number;
  y: number;
  opacity: number;
}

export interface WorldOptions {
  blockout: boolean;
  phone: boolean;
}

/**
 * Two sets of objects share the geometry. The sketch is cheap and enough for
 * the first half of the story; the dressed set (fabric, room, shadows) is
 * prepared behind it by `prepareDressed`.
 */
export function createWorld(data: SceneData, { blockout, phone }: WorldOptions) {
  const { min, max } = data.bounds;
  const size = { x: max[0] - min[0], y: max[1] - min[1] };
  const root = new Group();
  const sketch = new Group();
  const dressed = new Group();
  dressed.visible = false;

  const surface = surfaceTexture(data);
  const uniforms = createSceneUniforms(surface, size.y, size.x, blockout);
  const lineUniforms = strokeUniforms();
  const strokes = createStrokes(data.lines, lineUniforms);
  const fabricGeometry = toGeometry(data.fabric);
  const legGeometry = toGeometry(data.legs);
  const sketchMaterial = createSketchMaterial(uniforms);
  sketch.add(new Mesh(fabricGeometry, sketchMaterial), new Mesh(legGeometry, sketchMaterial));
  // The sketch shows no shadow, but the shadow map can already be drawn from it.
  for (const mesh of sketch.children) {
    mesh.castShadow = !blockout;
    // Always in view: spares measuring every vertex.
    mesh.frustumCulled = false;
  }

  const sun = new DirectionalLight("#ffffff", 1);
  sun.position.copy(SUN).multiplyScalar(6);
  sun.castShadow = !blockout;
  sun.shadow.mapSize.setScalar(phone ? 1024 : 2048);
  sun.shadow.radius = phone ? 3 : 5;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.012;
  Object.assign(sun.shadow.camera, { left: -2.2, right: 2.2, top: 1.9, bottom: -1.9, near: 1, far: 12 });
  const sky = new HemisphereLight("#ffffff", "#d8d2c8", 1);

  root.add(sketch, dressed, strokes.mesh, sun, sky);

  /** One function per mesh, so that each can run in its own slice of time. */
  const dressers = [
    () => new Mesh(fabricGeometry, createSofaMaterial(uniforms, "fabric", !phone)),
    () => new Mesh(legGeometry, createSofaMaterial(uniforms, "wood", false)),
    () =>
      new Mesh(
        new PlaneGeometry(16, 12).rotateX(-Math.PI / 2).translate(0, 0, data.wallZ + 6),
        createRoomMaterial(uniforms, "floor", contactTexture(data.floorContact)),
      ),
    () =>
      new Mesh(
        new PlaneGeometry(16, 7).translate(0, 3.5, data.wallZ),
        createRoomMaterial(uniforms, "wall", contactTexture(data.wallContact)),
      ),
    () =>
      new Mesh(
        new BoxGeometry(16, 0.08, 0.016).translate(0, 0.04, data.wallZ + 0.008),
        createRoomMaterial(uniforms, "skirting", contactTexture(data.wallContact)),
      ),
  ];
  const textures = [surface];
  function contactTexture(pixels: Uint8Array<ArrayBuffer>) {
    const texture = new DataTexture(pixels, CONTACT_MAP.width, CONTACT_MAP.height, RedFormat);
    texture.magFilter = texture.minFilter = LinearFilter;
    texture.needsUpdate = true;
    textures.push(texture);
    return texture;
  }

  function dressNext(): Mesh | null {
    const make = dressers[dressed.children.length];
    if (!make) return null;
    const mesh = make();
    mesh.castShadow = !blockout && dressed.children.length < 2;
    mesh.receiveShadow = !blockout;
    mesh.frustumCulled = false;
    // A rehearsal needs the whole pipeline but not the pixels: one is enough.
    mesh.onBeforeRender = ({ state }) => {
      if (mesh !== clipped) return;
      state.scissor(onePixel);
      state.setScissorTest(true);
    };
    mesh.onAfterRender = ({ state }) => {
      if (mesh === clipped) state.setScissorTest(false);
    };
    dressed.add(mesh);
    return mesh;
  }

  /** Compiled meshes the graphics card has not drawn yet: the first draw is the slow one. */
  const cold: Mesh[] = [];
  const onePixel = new Vector4(0, 0, 1, 1);
  let clipped: Mesh | undefined;

  /** The light and the sofa never move, only the camera does: one shadow pass is enough. */
  let shadowDrawn = blockout;

  /** Builds and compiles the second half of the story in small pieces between frames. */
  async function prepareDressed(gl: WebGLRenderer, camera: PerspectiveCamera, scene: Scene, pause: () => Promise<boolean>) {
    for (;;) {
      if (!(await pause())) return;
      const mesh = dressNext();
      if (!mesh) break;
      await gl.compileAsync(mesh, camera, scene);
      cold.push(mesh);
    }
    for (const texture of textures) gl.initTexture(texture);
    drawShadow(gl);
  }

  function drawShadow(gl: WebGLRenderer) {
    if (shadowDrawn) return;
    gl.shadowMap.needsUpdate = true;
    shadowDrawn = true;
  }

  const target = new Vector3(0, size.y / 2, 0);
  const sunColors = [new Color("#ffffff"), new Color("#ffe9cf")] as const;
  const groundColors = [new Color("#d8d2c8"), new Color("#d8b8a4")] as const;

  function update(state: StoryState, gl: WebGLRenderer, camera: PerspectiveCamera, width: number, height: number, rem: number): DimensionLabel[] {
    const view = framingAt(state.shot, width, height, rem);
    const distance = height / view.scale / 2 / Math.tan((view.fov * Math.PI) / 360);
    const azimuth = (view.azimuth * Math.PI) / 180;
    const elevation = (view.elevation * Math.PI) / 180;
    camera.position.set(
      target.x + distance * Math.sin(azimuth) * Math.cos(elevation),
      target.y + distance * Math.sin(elevation),
      target.z + distance * Math.cos(azimuth) * Math.cos(elevation),
    );
    camera.lookAt(target);
    camera.fov = view.fov;
    camera.aspect = width / height;
    camera.near = distance * 0.25;
    camera.far = distance + 14;
    // Shifts the picture like a view camera: the verticals stay straight.
    camera.setViewOffset(width, height, width / 2 - view.x, height / 2 - view.y, width, height);
    camera.updateMatrixWorld();

    const wearsFabric = state.reveal > 0;
    // Only a visitor who jumped ahead of the preparation pays for it here.
    if (wearsFabric) while (dressNext());
    sketch.visible = !wearsFabric;
    // Before the fabric shows, the dressed set looks exactly like the sketch, so it
    // can have its slow first draw on stage unseen: one mesh in each frame that the
    // visitor's own scrolling asks for.
    const rehearsing = wearsFabric ? undefined : cold.shift();
    dressed.visible = wearsFabric || rehearsing !== undefined;
    for (const mesh of dressed.children) mesh.visible = wearsFabric || mesh === rehearsing;
    clipped = rehearsing;
    if (wearsFabric) drawShadow(gl);

    const flat = Math.max(0, 1 - state.shot * 2.2);
    uniforms.uReveal.value = state.reveal;
    uniforms.uFabric.value = state.fabric;
    uniforms.uVolume.value = state.volume;
    uniforms.uRoom.value = state.room;
    lineUniforms.uDrawn.value.set(1, state.draw, state.edges, state.dims);
    lineUniforms.uStrength.value.set(0.55 * flat, 0.92 * flat, 0.85, 1);
    lineUniforms.uLineCut.value = state.reveal * (size.y + 0.1) - 0.04;
    lineUniforms.uWobble.value = blockout ? 0 : 0.0021;
    // Steps, not time: the same scroll position always gives the same line.
    lineUniforms.uWobblePhase.value = Math.floor((state.draw + state.shot) * 36);
    strokes.setWidth(width < 768 ? 1.4 : 1.8);

    sun.color.lerpColors(sunColors[0], sunColors[1], state.room);
    sun.intensity = blockout ? 2.6 : 2.7 + 1.5 * state.room;
    sky.groundColor.lerpColors(groundColors[0], groundColors[1], state.room);
    sky.intensity = blockout ? 2.6 : 2.5 + 0.35 * state.room;

    return data.dimensions.map(({ mm, at }) => {
      const p = new Vector3(...at).project(camera);
      return {
        mm,
        x: ((p.x + 1) / 2) * width,
        y: ((1 - p.y) / 2) * height,
        opacity: Math.max(0, Math.min(1, (state.dims - 0.45) / 0.4)),
      };
    });
  }

  function dispose() {
    root.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      object.geometry.dispose();
      (object.material as Material).dispose();
    });
    textures.forEach((texture) => texture.dispose());
    sun.dispose();
    sky.dispose();
  }

  return {
    root,
    sketchParts: [sketch, strokes.mesh],
    prepareDressed,
    update,
    dispose,
    /** A new WebGL context starts without the shadow. */
    forgetShadow: () => (shadowDrawn = blockout),
  };
}
export type World = ReturnType<typeof createWorld>;

function toGeometry({ position, normal, ao, index }: MeshData): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(position, 3));
  geometry.setAttribute("normal", new BufferAttribute(normal, 3));
  geometry.setAttribute("aAo", new BufferAttribute(ao, 1));
  geometry.setIndex(new BufferAttribute(index, 1));
  return geometry;
}

function surfaceTexture({ surface, surfaceSize }: SceneData): DataTexture {
  const texture = new DataTexture(surface, surfaceSize, surfaceSize, RGBAFormat);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}
