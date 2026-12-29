import {
  BufferGeometry,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  BoxGeometry,
  Vector3,
  type Box3,
} from "three";
import { bounds } from "../model/geometry";
import type { HeroModel } from "../model/load-model";
import type { Vec3 } from "../model/sofa";
import { framingAt, type StoryState } from "../story/shots";
import { createRoomMaterial, createSceneUniforms, createSofaMaterial, SUN } from "./materials";
import { createStrokes, strokeUniforms, type LineStroke } from "./strokes";
import { createContactTexture, createSurfaceTexture } from "./textures";

const FLOOR = { width: 4.8, height: 3 };
const WALL = { width: 4.8, height: 3 };
const WALL_GAP = 0.09;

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

export function createWorld(model: HeroModel, { blockout, phone }: WorldOptions) {
  const box = bounds([model.fabric, model.legs]);
  const size = box.getSize(new Vector3());
  const root = new Group();

  const surface = createSurfaceTexture(phone ? 256 : 512);
  const uniforms = createSceneUniforms(surface, size.y, size.x, blockout);
  const fabricMaterial = createSofaMaterial(uniforms, "fabric", !phone);
  const legMaterial = createSofaMaterial(uniforms, "wood", false);
  const fabric = new Mesh(model.fabric, fabricMaterial);
  const legs = new Mesh(model.legs, legMaterial);
  fabric.castShadow = legs.castShadow = !blockout;
  fabric.receiveShadow = legs.receiveShadow = !blockout;

  const wallZ = box.min.z - WALL_GAP;
  const floorContact = createContactTexture(model.blockers, "floor", wallZ, FLOOR);
  const wallContact = createContactTexture(model.blockers, "wall", wallZ, WALL);
  const floorMaterial = createRoomMaterial(uniforms, "floor", floorContact, FLOOR);
  const wallMaterial = createRoomMaterial(uniforms, "wall", wallContact, WALL);
  const skirtingMaterial = createRoomMaterial(uniforms, "skirting", wallContact, WALL);
  const depth = 12;
  const floor = new Mesh(new PlaneGeometry(16, depth).rotateX(-Math.PI / 2).translate(0, 0, wallZ + depth / 2), floorMaterial);
  const wall = new Mesh(new PlaneGeometry(16, 7).translate(0, 3.5, wallZ), wallMaterial);
  const skirting = new Mesh(new BoxGeometry(16, 0.08, 0.016).translate(0, 0.04, wallZ + 0.008), skirtingMaterial);
  for (const mesh of [floor, wall, skirting]) mesh.receiveShadow = !blockout;

  const sun = new DirectionalLight("#ffffff", 1);
  sun.position.copy(SUN).multiplyScalar(6);
  sun.castShadow = !blockout;
  sun.shadow.mapSize.setScalar(phone ? 1024 : 2048);
  sun.shadow.radius = phone ? 3 : 5;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.012;
  Object.assign(sun.shadow.camera, { left: -2.2, right: 2.2, top: 1.9, bottom: -1.9, near: 1, far: 12 });
  const sky = new HemisphereLight("#ffffff", "#d8d2c8", 1);

  const dimensions = dimensionLines(box);
  const lineUniforms = strokeUniforms();
  const strokes = createStrokes([...model.strokes, ...dimensions.strokes], lineUniforms);

  root.add(fabric, legs, floor, wall, skirting, sun, sky, strokes.mesh);

  const target = new Vector3(0, size.y / 2, 0);
  const sunColors = [new Color("#ffffff"), new Color("#ffe9cf")] as const;
  const groundColors = [new Color("#d8d2c8"), new Color("#d8b8a4")] as const;

  function update(state: StoryState, camera: PerspectiveCamera, width: number, height: number): DimensionLabel[] {
    const view = framingAt(state.shot, width, height);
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

    return dimensions.labels.map(({ mm, at }) => {
      const p = at.clone().project(camera);
      return {
        mm,
        x: ((p.x + 1) / 2) * width,
        y: ((1 - p.y) / 2) * height,
        opacity: Math.max(0, Math.min(1, (state.dims - 0.45) / 0.4)),
      };
    });
  }

  function dispose() {
    const meshes: Mesh<BufferGeometry>[] = [fabric, legs, floor, wall, skirting];
    meshes.forEach((mesh) => mesh.geometry.dispose());
    [fabricMaterial, legMaterial, floorMaterial, wallMaterial, skirtingMaterial].forEach((m) => m.dispose());
    [surface, floorContact, wallContact].forEach((t) => t.dispose());
    strokes.dispose();
    sun.dispose();
    sky.dispose();
  }

  return { root, update, dispose };
}
export type World = ReturnType<typeof createWorld>;

/** Width, height and depth lines with end ticks, growing from the middle. */
function dimensionLines(box: Box3) {
  const { min, max } = box;
  const away = 0.17;
  const strokes: LineStroke[] = [];
  const line = (a: Vec3, b: Vec3, tick: Vec3) => {
    const mid = a.map((v, i) => (v + b[i]!) / 2) as Vec3;
    strokes.push({ points: [mid, a], kind: "dimension", from: 0, to: 0.8, weight: 1 }, { points: [mid, b], kind: "dimension", from: 0, to: 0.8, weight: 1 });
    for (const end of [a, b]) {
      const shifted = (k: number) => end.map((v, i) => v + tick[i]! * k) as Vec3;
      strokes.push({ points: [shifted(-1), shifted(1)], kind: "dimension", from: 0.82, to: 1, weight: 1 });
    }
    return new Vector3(...mid);
  };
  const width = line([min.x, 0, max.z + away], [max.x, 0, max.z + away], [0, 0, 0.05]);
  const height = line([min.x - away, 0, max.z], [min.x - away, max.y, max.z], [0.05, 0, 0]);
  const depth = line([max.x + away, 0, min.z], [max.x + away, 0, max.z], [0.05, 0, 0]);
  const mm = (metres: number) => Math.round(metres * 1000);
  return {
    strokes,
    labels: [
      { mm: mm(max.x - min.x), at: width },
      { mm: mm(max.y - min.y), at: height },
      { mm: mm(max.z - min.z), at: depth },
    ],
  };
}
