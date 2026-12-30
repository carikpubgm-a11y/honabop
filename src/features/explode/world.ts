import {
  AmbientLight,
  BackSide,
  BatchedMesh,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Group,
  InstancedMesh,
  LinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  OrthographicCamera,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Quaternion,
  Raycaster,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
  type BufferGeometry,
  type Object3D,
} from "three";
import { offsetAt, type ExplodePlan, type FurnitureBuild, type TierSelection, type Vec3 } from "@/lib/contracts";
import { VIEW } from "@/lib/explode/parts";
import { boardGeometry, centreOf } from "@/features/viewer3d/boards";
import { hardwareGroups, type HardwareGroup } from "@/features/viewer3d/hardware";
import { piecesOf, type Piece } from "@/features/viewer3d/pieces";
import { createSurfaces } from "@/features/viewer3d/surfaces";

/** What the picture shows right now. */
export interface WorldState {
  /** 0 assembled, 1 apart. */
  t: number;
  /** Part number. */
  selected: number | null;
  /** Key of a kind of fastener. */
  hardware: string | null;
  /** 1-based step of the assembly: earlier pieces stand, those of this step come in with `t`, later ones are away. */
  step: number | null;
}

/** Turned by hand. `zoom` 1 shows everything, `pan` is in shares of the picture. */
export interface Look {
  yaw: number;
  pitch: number;
  zoom: number;
  pan: [number, number];
}
export const START: Readonly<Look> = { yaw: VIEW.yaw, pitch: VIEW.pitch, zoom: 1, pan: [0, 0] };
export const PITCH = { min: -0.12, max: 1.1 } as const;
export const ZOOM = { min: 1, max: 6 } as const;

/** Room for words and buttons over the picture, px. */
export interface Inset {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

const FOV = 20;
const MEASURE = "#2b59e0";
const BEECH = "#c99a62";
/** Screws that fly out towards the eye at the end: where they stop on the picture (-1..1) and how they lie. */
const NEAR = [
  { at: [-0.9, -0.66], lean: [0.5, 0.75, 0.35], size: 0.2 },
  { at: [0.9, 0.86], lean: [-0.75, 0.55, 0.2], size: 0.15 },
  { at: [0.8, -0.8], lean: [0.35, 0.9, -0.3], size: 0.17 },
] as const;

export interface World {
  resize(width: number, height: number, ratio: number, inset: Inset): void;
  draw(state: WorldState, look: Look): void;
  /** Part number or fastener under a point of the canvas. */
  pick(x: number, y: number): { no: number } | { key: string } | null;
  /** Pixels on the canvas for a point of the furniture. */
  project(p: Vec3): [number, number];
  eye(): Vec3;
  /** Where a piece is now, or null while it is away. */
  offset(id: string): Vec3 | null;
  /** Copies really given to the graphics card: boards by number, fasteners by key. */
  counts(): { parts: Record<string, number>; hardware: Record<string, number> };
  info(): { calls: number; triangles: number; geometries: number; textures: number };
  dispose(): void;
}

const smooth = (v: number) => {
  const k = Math.min(1, Math.max(0, v));
  return k * k * (3 - 2 * k);
};

/** The furniture on the graphics card. Throws when there is no WebGL. */
export function createWorld(canvas: HTMLCanvasElement, build: FurnitureBuild, selection: TierSelection, plan: ExplodePlan, { lite, onChange }: { lite: boolean; onChange: () => void }): World {
  const context = canvas.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true, stencil: false, powerPreference: "high-performance" });
  if (!context) throw new Error("no WebGL");
  const renderer = new WebGLRenderer({ canvas, context, antialias: true, alpha: true });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  // The lamp stands still: shadows change only when something moves.
  renderer.shadowMap.autoUpdate = false;
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
  renderer.info.autoReset = false;

  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 100, 40000);
  const free: { dispose(): void }[] = [renderer];

  /* Light: one strong lamp from the left, warm walls around, a cold edge from behind. */
  const studio = environment(renderer);
  free.push(studio);
  scene.environment = studio.texture;
  scene.environmentIntensity = 0.52;
  const { min, max } = plan.bounds;
  const middle = new Vector3((min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2);
  const reach = Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]) / 2 + 50;
  const lamp = new DirectionalLight("#fffaf3", 3.1);
  lamp.position.copy(middle).add(new Vector3(-0.62, 0.72, 0.66).multiplyScalar(reach * 2));
  lamp.target.position.copy(middle);
  lamp.castShadow = true;
  lamp.shadow.mapSize.setScalar(lite ? 1024 : 2048);
  lamp.shadow.radius = lite ? 2 : 3;
  lamp.shadow.bias = -0.0006;
  lamp.shadow.normalBias = lite ? 14 : 8;
  Object.assign(lamp.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 10, far: reach * 4 });
  const rim = new DirectionalLight("#ffe0cc", 0.7);
  rim.position.copy(middle).add(new Vector3(1.4, 0.25, -0.5).multiplyScalar(reach));
  rim.target.position.copy(middle);
  scene.add(lamp, lamp.target, rim, rim.target, new AmbientLight("#fff0e8", 0.3));

  /* Boards: one batch per finish, so fifty boards are a handful of draw calls. */
  const surfaces = createSurfaces({ lite, onChange });
  free.push(surfaces);
  const pieces = piecesOf(build, selection);
  const batches = new Map<string, Piece[]>();
  for (const piece of pieces) batches.set(piece.finish, [...(batches.get(piece.finish) ?? []), piece]);
  interface Slot {
    piece: Piece;
    batch: BatchedMesh;
    index: number;
    centre: Vector3;
    /** Blue twin, made when it is first chosen. */
    lit?: Mesh;
  }
  const slots: Slot[] = [];
  const slotOf = new Map<BatchedMesh, Slot[]>();
  const chosen = new MeshStandardMaterial({ color: MEASURE, roughness: 0.42, emissive: MEASURE, emissiveIntensity: 0.28 });
  free.push(chosen);
  for (const own of batches.values()) {
    const shapes = own.map(shapeOf);
    const vertices = shapes.reduce((sum, g) => sum + g.getAttribute("position").count, 0);
    const indices = shapes.reduce((sum, g) => sum + g.getIndex()!.count, 0);
    const material = surfaces.get(own[0]!.finish);
    const batch = new BatchedMesh(own.length, vertices, indices, material);
    batch.castShadow = !material.transparent;
    batch.receiveShadow = true;
    batch.frustumCulled = false;
    batch.perObjectFrustumCulled = false;
    const list = own.map((piece, i): Slot => ({ piece, batch, index: batch.addInstance(batch.addGeometry(shapes[i]!)), centre: new Vector3(...centreOf(piece.part)) }));
    shapes.forEach((g) => g.dispose());
    slots.push(...list);
    slotOf.set(batch, list);
    scene.add(batch);
    free.push(batch);
  }

  /* Fasteners: one instanced mesh per shape. */
  const metalOf = new Map<HardwareGroup["finish"], MeshStandardMaterial>();
  const metal = (finish: HardwareGroup["finish"]) => {
    let made = metalOf.get(finish);
    if (!made) {
      // Own copies: their colour changes per copy, and the wood of a dowel is not a board.
      made = finish === "beech" ? new MeshStandardMaterial({ color: BEECH, roughness: 0.7 }) : surfaces.get(finish).clone();
      // Metal lives from what it reflects: more of the room than wood gets.
      if (made.metalness > 0.5) Object.assign(made, { envMap: studio.texture, envMapIntensity: 1.5, roughness: Math.max(made.roughness, 0.3) });
      metalOf.set(finish, made);
      free.push(made);
    }
    return made;
  };
  const white = new Color("#ffffff");
  const blue = new Color("#4f7dff");
  const kinds = hardwareGroups(build, selection, { lite }).map((group) => {
    const mesh = new InstancedMesh(group.geometry, metal(group.finish), group.copies.length);
    mesh.castShadow = !lite;
    mesh.receiveShadow = !lite;
    mesh.frustumCulled = false;
    group.copies.forEach((_, i) => mesh.setColorAt(i, white));
    scene.add(mesh);
    free.push(mesh, group.geometry);
    return { group, mesh, marked: false };
  });

  /* A few real screws come close to the eye and are out of focus there. */
  const blur = lite ? null : createBlur(renderer);
  if (blur) free.push(blur);
  const close = new Scene();
  close.environment = studio.texture;
  close.environmentIntensity = 0.9;
  const closeLamp = new DirectionalLight("#fff1e0", 3.2);
  closeLamp.position.set(-1, 1.2, 1);
  close.add(closeLamp, new AmbientLight("#ffd0b0", 0.3));
  const nearby = pickNear(kinds.map((k) => k.group)).map((one, i) => {
    const mesh = new Mesh(one.group.geometry, metal(one.group.finish));
    mesh.visible = false;
    mesh.matrixAutoUpdate = false;
    close.add(mesh);
    return { ...one, mesh, home: NEAR[i]! };
  });

  /* Contact shadow, only while the furniture stands on the floor. */
  const { width: W, depth: D } = build.spec;
  const ground = floorShadow(W, D);
  scene.add(ground);
  free.push(ground.geometry, ground.material);

  const stepOf = new Map<string, number>();
  for (const step of plan.steps) {
    for (const id of step.partIds) stepOf.set(id, step.no);
    for (const line of step.hardware) for (const id of line.placeIds) stepOf.set(id, step.no);
  }

  let size = { width: 1, height: 1, inset: { top: 0, right: 0, bottom: 0, left: 0 } };
  let shown = "";
  let state: WorldState = { t: 0, selected: null, hardware: null, step: null };
  const matrix = new Matrix4();
  const shift = new Matrix4();
  const hidden = new Matrix4().makeScale(0, 0, 0);
  const v = new Vector3();

  const offset = (id: string): Vec3 | null => {
    const move = plan.moves[id];
    if (!move) return [0, 0, 0];
    if (state.step === null) return offsetAt(move, state.t);
    const own = stepOf.get(id) ?? 1;
    if (own > state.step) return null;
    return own < state.step ? [0, 0, 0] : offsetAt({ offset: move.offset, from: 0, to: 1 }, state.t);
  };

  function place() {
    for (const slot of slots) {
      const { piece, batch, index, centre } = slot;
      const o = offset(piece.part.id);
      const lit = o !== null && piece.no === state.selected;
      batch.setVisibleAt(index, o !== null && !lit);
      if (o) batch.setMatrixAt(index, matrix.makeTranslation(centre.x + o[0], centre.y + o[1], centre.z + o[2]));
      if (lit && !slot.lit) {
        slot.lit = new Mesh(shapeOf(piece), chosen);
        slot.lit.castShadow = slot.lit.receiveShadow = true;
        slot.lit.userData.no = piece.no;
        free.push(slot.lit.geometry);
        scene.add(slot.lit);
      }
      if (slot.lit) {
        slot.lit.visible = lit;
        if (o) slot.lit.position.set(centre.x + o[0], centre.y + o[1], centre.z + o[2]);
      }
    }
    for (const kind of kinds) {
      const { group, mesh } = kind;
      const mark = group.key === state.hardware;
      group.copies.forEach(({ placeId, matrix: own }, i) => {
        const o = offset(placeId);
        mesh.setMatrixAt(i, o ? matrix.multiplyMatrices(shift.makeTranslation(o[0], o[1], o[2]), own) : hidden);
        if (mark !== kind.marked) mesh.setColorAt(i, mark ? blue : white);
      });
      if (mark !== kind.marked) mesh.instanceColor!.needsUpdate = true;
      kind.marked = mark;
      mesh.instanceMatrix.needsUpdate = true;
    }
    ground.visible = state.t < 0.4 || state.step !== null;
    ground.material.opacity = state.step !== null ? 1 : 1 - smooth(state.t / 0.35);
    renderer.shadowMap.needsUpdate = true;
  }

  const back = new Vector3();
  const side = new Vector3();
  const up = new Vector3();
  const target = new Vector3();
  let distance = 8000;

  /** Steps back just enough for every visible board to fit between the words. */
  function frame(look: Look) {
    const { width, height, inset } = size;
    const clear = { w: Math.max(40, width - inset.left - inset.right), h: Math.max(40, height - inset.top - inset.bottom) };
    const tanV = Math.tan((FOV * Math.PI) / 360) * (clear.h / height);
    const tanH = Math.tan((FOV * Math.PI) / 360) * (clear.w / height);
    back.set(Math.sin(look.yaw) * Math.cos(look.pitch), Math.sin(look.pitch), Math.cos(look.yaw) * Math.cos(look.pitch));
    side.set(Math.cos(look.yaw), 0, -Math.sin(look.yaw));
    up.crossVectors(back, side);
    const points: [number, number, number][] = [];
    for (const { piece } of slots) {
      const o = offset(piece.part.id);
      if (!o) continue;
      const { x, y, z, w, h, d } = piece.part;
      for (let i = 0; i < 8; i++) {
        v.set(x + (i & 1 ? w : 0) + o[0], y + (i & 2 ? h : 0) + o[1], z + (i & 4 ? d : 0) + o[2]);
        points.push([v.dot(side), v.dot(up), v.dot(back)]);
      }
    }
    if (points.length === 0) return;
    // Where the four planes of the view touch the furniture.
    let [l, r, b, t, n] = [Infinity, -Infinity, Infinity, -Infinity, -Infinity];
    for (const [x, y, z] of points) {
      l = Math.min(l, x - z * tanH);
      r = Math.max(r, x + z * tanH);
      b = Math.min(b, y - z * tanV);
      t = Math.max(t, y + z * tanV);
      n = Math.max(n, z);
    }
    const depth = Math.max((r - l) / (2 * tanH), (t - b) / (2 * tanV), n + 200);
    target.set(0, 0, 0).addScaledVector(side, (l + r) / 2).addScaledVector(up, (b + t) / 2);
    distance = depth;
    camera.fov = FOV;
    camera.aspect = width / height;
    camera.zoom = look.zoom;
    camera.near = Math.max(80, (depth - n) * 0.5);
    camera.far = depth + reach * 4;
    camera.position.copy(target).addScaledVector(back, depth);
    camera.up.set(0, 1, 0);
    camera.lookAt(target.addScaledVector(back, depth - 1000));
    camera.setViewOffset(
      width,
      height,
      (inset.right - inset.left) / 2 - look.pan[0] * width,
      (inset.bottom - inset.top) / 2 - look.pan[1] * height,
      width,
      height,
    );
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  const turnNow = new Quaternion();
  const from = new Matrix4();
  const position = new Vector3();
  const scale = new Vector3();
  const home = new Vector3();
  const homeTurn = new Quaternion();

  /** Flies the chosen screws from their holes to the front of the picture. */
  function placeNear(look: Look): number {
    const come = blur && state.step === null && state.hardware === null && look.zoom < 1.05 ? smooth((state.t - 0.6) / 0.4) : 0;
    for (const { group, index, mesh, home: spot } of nearby) {
      const instanced = kinds.find((k) => k.group === group)!.mesh;
      mesh.visible = come > 0;
      if (come === 0) continue;
      instanced.getMatrixAt(index, from);
      from.decompose(position, turnNow, scale);
      const d = distance * 0.42;
      const half = Math.tan((FOV * Math.PI) / 360) * d;
      const length = group.geometry.boundingBox?.max.y ?? 50;
      home
        .copy(camera.position)
        .addScaledVector(back, -d)
        .addScaledVector(side, spot.at[0] * half * camera.aspect)
        .addScaledVector(up, spot.at[1] * half);
      v.set(spot.lean[0], spot.lean[1], spot.lean[2]).normalize();
      const world = new Vector3().addScaledVector(side, v.x).addScaledVector(up, v.y).addScaledVector(back, v.z);
      homeTurn.setFromUnitVectors(new Vector3(0, 1, 0), world);
      const big = (spot.size * 2 * half) / length;
      position.lerp(home, come);
      turnNow.slerp(homeTurn, come);
      scale.setScalar(1 + (big - 1) * come);
      mesh.matrix.compose(position, turnNow, scale);
      mesh.matrixWorldNeedsUpdate = true;
      instanced.setMatrixAt(index, hidden);
      instanced.instanceMatrix.needsUpdate = true;
    }
    return come;
  }

  return {
    resize(width, height, ratio, inset) {
      size = { width: Math.max(1, width), height: Math.max(1, height), inset };
      renderer.setPixelRatio(ratio);
      renderer.setSize(size.width, size.height, false);
      blur?.resize(size.width, size.height);
    },
    draw(next, look) {
      state = next;
      const now = JSON.stringify(state);
      if (now !== shown || nearby.some((one) => one.mesh.visible)) place();
      shown = now;
      frame(look);
      const come = placeNear(look);
      renderer.info.reset();
      renderer.render(scene, camera);
      if (blur && come > 0) blur.draw(close, camera, come);
    },
    pick(x, y) {
      const ray = new Raycaster();
      ray.setFromCamera(new Vector2((x / size.width) * 2 - 1, 1 - (y / size.height) * 2), camera);
      const targets: Object3D[] = scene.children.filter((o) => o.visible && o !== ground);
      const hit = ray.intersectObjects(targets, false)[0];
      if (!hit) return null;
      if (hit.object instanceof BatchedMesh) {
        const slot = slotOf.get(hit.object)?.find((s) => s.index === hit.batchId);
        return slot ? { no: slot.piece.no } : null;
      }
      if (hit.object instanceof InstancedMesh) {
        const kind = kinds.find((k) => k.mesh === hit.object);
        return kind ? { key: kind.group.key } : null;
      }
      return typeof hit.object.userData.no === "number" ? { no: hit.object.userData.no } : null;
    },
    project([x, y, z]) {
      v.set(x, y, z).project(camera);
      return [((v.x + 1) / 2) * size.width, ((1 - v.y) / 2) * size.height];
    },
    eye: () => camera.position.toArray() as [number, number, number],
    offset,
    counts() {
      const parts: Record<string, number> = {};
      for (const [batch, list] of slotOf) {
        if (batch.instanceCount !== list.length) throw new Error("boards are missing in the scene");
        for (const { piece } of list) parts[piece.no] = (parts[piece.no] ?? 0) + 1;
      }
      const seen = new Map<string, Set<string>>();
      for (const { group, mesh } of kinds) for (let i = 0; i < mesh.count; i++) seen.set(group.key, (seen.get(group.key) ?? new Set()).add(group.copies[i]!.placeId));
      return { parts, hardware: Object.fromEntries([...seen].map(([key, ids]) => [key, ids.size])) };
    },
    info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures }),
    dispose() {
      for (const thing of free.reverse()) thing.dispose();
      lamp.shadow.dispose();
    },
  };
}

const shapeOf = ({ part }: Piece): BufferGeometry =>
  part.name === "rail" ? new CylinderGeometry(part.h / 2, part.h / 2, part.w, 28).rotateZ(Math.PI / 2) : boardGeometry(part);

/** Three long screws from different places, the biggest kind first. */
function pickNear(groups: HardwareGroup[]): { group: HardwareGroup; index: number }[] {
  const long = groups
    .filter((g) => ["confirmat", "board-screw", "handle-screw", "worktop-screw", "unit-bolt"].includes(g.type))
    .sort((a, b) => (b.type === "confirmat" ? 1 : 0) - (a.type === "confirmat" ? 1 : 0) || b.copies.length - a.copies.length);
  for (const g of long) g.geometry.computeBoundingBox();
  const out: { group: HardwareGroup; index: number }[] = [];
  const [first, second] = long;
  if (first) out.push({ group: first, index: 0 });
  if (second) out.push({ group: second, index: 0 });
  if (first && first.copies.length > 2) out.push({ group: first, index: first.copies.length - 1 });
  return out;
}

/** What metal reflects: a dark warm room with a big window on the left and a strip on the right. */
function environment(renderer: WebGLRenderer) {
  const room = new Scene();
  const group = new Group();
  const things: { dispose(): void }[] = [];
  const glow = (color: string, strength: number) => {
    const material = new MeshBasicMaterial({ color: new Color(color).multiplyScalar(strength), side: BackSide });
    things.push(material);
    return material;
  };
  const wall = new SphereGeometry(10, 24, 16);
  const pane = new PlaneGeometry(1, 1);
  things.push(wall, pane);
  group.add(new Mesh(wall, glow("#a08a80", 0.85)));
  const light = (color: string, strength: number, at: [number, number, number], w: number, h: number) => {
    const material = new MeshBasicMaterial({ color: new Color(color).multiplyScalar(strength), side: 2 });
    things.push(material);
    const mesh = new Mesh(pane, material);
    mesh.position.set(...at);
    mesh.scale.set(w, h, 1);
    mesh.lookAt(0, 0, 0);
    group.add(mesh);
  };
  light("#fff3e4", 11, [-6, 4.5, 4], 5, 5);
  light("#ffffff", 5, [0, 8, 1], 6, 3);
  light("#ffe9da", 7, [7, 1, 2.5], 2.4, 7);
  light("#ffffff", 2.2, [3, 0, 8], 6, 8);
  light("#7a4632", 0.6, [0, -7, 0], 14, 14);
  room.add(group);
  const generator = new PMREMGenerator(renderer);
  const target = generator.fromScene(room, 0.02);
  generator.dispose();
  for (const thing of things) thing.dispose();
  return target;
}

function floorShadow(width: number, depth: number): Mesh<PlaneGeometry, ShaderMaterial & { opacity: number }> {
  const spread = 260;
  const [w, d] = [width + spread * 2, depth + spread * 2];
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { strength: { value: 1 }, size: { value: new Vector2(w, d) }, inner: { value: new Vector2(width / 2, depth / 2) }, spread: { value: spread } },
    vertexShader: "varying vec2 at; uniform vec2 size; void main(){ at = position.xy * size; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy * size, 0., 1.); }",
    fragmentShader:
      "varying vec2 at; uniform vec2 inner; uniform float spread; uniform float strength; void main(){ vec2 q = abs(at) - inner; float far = length(max(q, 0.)) + min(max(q.x, q.y), 0.); float a = 1. - smoothstep(-spread * .25, spread, far); gl_FragColor = vec4(vec3(.13, .035, .015) * a * a * .62 * strength, a * a * .62 * strength); }",
    premultipliedAlpha: true,
  }) as ShaderMaterial & { opacity: number };
  Object.defineProperty(material, "opacity", { get: () => material.uniforms.strength!.value as number, set: (value: number) => void (material.uniforms && (material.uniforms.strength!.value = value)) });
  const mesh = new Mesh(new PlaneGeometry(1, 1), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(width / 2, 1, depth / 2);
  mesh.renderOrder = -1;
  return mesh;
}

/** Draws a scene small, softens it and lays it over the picture. */
function createBlur(renderer: WebGLRenderer) {
  const target = new WebGLRenderTarget(4, 4, { samples: 4, minFilter: LinearFilter, magFilter: LinearFilter });
  const material = new ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    premultipliedAlpha: true,
    uniforms: { picture: { value: target.texture }, step: { value: new Vector2() } },
    vertexShader: "varying vec2 at; void main(){ at = uv; gl_Position = vec4(position.xy, 0., 1.); }",
    fragmentShader: `varying vec2 at; uniform sampler2D picture; uniform vec2 step;
      void main(){
        vec4 sum = texture2D(picture, at) * .16;
        for (int i = 0; i < 8; i++) { float a = float(i) * .7853981; vec2 d = vec2(cos(a), sin(a)) * step; sum += texture2D(picture, at + d) * .065 + texture2D(picture, at + d * .5) * .04; }
        gl_FragColor = sum;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const quad = new Mesh(new PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const flat = new Scene();
  flat.add(quad);
  const still = new OrthographicCamera();
  let size = { width: 1, height: 1 };
  return {
    resize(width: number, height: number) {
      size = { width, height };
      target.setSize(Math.ceil(width / 1.6), Math.ceil(height / 1.6));
    },
    draw(scene: Scene, camera: PerspectiveCamera, amount: number) {
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      const radius = 4.2 * amount;
      material.uniforms.step!.value.set(radius / size.width, radius / size.height);
      renderer.autoClear = false;
      renderer.render(flat, still);
      renderer.autoClear = true;
    },
    dispose() {
      target.dispose();
      material.dispose();
      quad.geometry.dispose();
    },
  };
}
