import {
  AlwaysStencilFunc,
  AmbientLight,
  BackSide,
  BatchedMesh,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Group,
  InstancedMesh,
  LinearFilter,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  NotEqualStencilFunc,
  OrthographicCamera,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  PMREMGenerator,
  Quaternion,
  ReplaceStencilOp,
  Raycaster,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
  type Object3D,
} from "three";
import { offsetAt, type ExplodePlan, type FurnitureBuild, type TierSelection, type Vec3 } from "@/lib/contracts";
import { VIEW } from "@/lib/explode/parts";
import { assembly } from "@/lib/explode/assembly";
import { boardGeometry, centreOf } from "@/features/viewer3d/boards";
import { hardwareGroups, type HardwareGroup } from "@/features/viewer3d/hardware";
import { piecesOf, type Piece } from "@/features/viewer3d/pieces";
import { createSurfaces } from "@/features/viewer3d/surfaces";
import { rowsOf, type KitchenRow } from "./rows";
import { cornerShade, cornersOf, floorShade, type Block } from "./shade";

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
  /** Fasteners are the subject: they turn dark, to stand out from the boards. */
  fasteners: boolean;
  /** Only this row of a kitchen. */
  row?: KitchenRow | null;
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

/** The camera goes up to what is chosen, or to the pieces of a step. */
export interface Close {
  /** Up to how many times nearer. 1: everything stays in sight. */
  most: number;
  /** ms since the last picture. Infinity: go there at once. */
  since: number;
  /** Words in the upper left corner that the furniture must not slide under, px. */
  words?: { w: number; h: number };
}

/** Share of the picture the subject may take: what is around it says where it goes. */
const FILL = 0.66;
const FOV = 20;
/** A screw is 2 pixels thick on the picture: when fasteners are the subject they are shown this much larger, and the list says so. */
const LARGER = 2;
const LARGE = new Set<string>(["handle", "slide-pair", "leg"]);
const MEASURE = "#2b59e0";
const BEECH = "#c99a62";
/** Screws that fly out towards the eye at the end: where they stop on the picture (-1..1) and how they lie. */
const NEAR = [
  { at: [-0.08, 0.84], lean: [0.8, 0.45, 0.35], size: 0.12 },
  { at: [0.84, -0.6], lean: [0.35, 0.9, -0.3], size: 0.17 },
] as const;

/** Wall that is seen right of the furniture and over it, mm. */
const BESIDE = 460;
const ABOVE = 260;

/** The step that drives screws into the wall and their height over the floor. */
function hangOf(build: FurnitureBuild, plan: ExplodePlan): { no: number; mm: number; id: string } | null {
  const screws = new Map(build.hardwareItems.filter((item) => item.type === "wall-bracket-screw").flatMap((item) => item.places.filter((p) => p.joins.some((a) => a.kind === "wall")).map((p) => [p.id, p.at[1]] as const)));
  for (const { no, partIds, hardware } of plan.steps) {
    const own = hardware.flatMap((line) => line.placeIds);
    if (partIds.length === 0 && own.length > 0 && own.every((id) => screws.has(id))) return own.map((id) => ({ no, id, mm: screws.get(id)! })).reduce((a, b) => (b.mm > a.mm ? b : a));
  }
  return null;
}

export interface World {
  resize(width: number, height: number, ratio: number, inset: Inset): void;
  /** true: the camera is still on its way, so another picture is needed. */
  draw(state: WorldState, look: Look, close?: Close): boolean;
  /** How much closer the camera went by itself. */
  zoom(): number;
  /** Part number or fastener under a point of the canvas. */
  pick(x: number, y: number): { no: number } | { key: string } | null;
  /** Pixels on the canvas for a point of the furniture. */
  project(p: Vec3): [number, number];
  /** In a step: lines from the pieces that wait to where they go, px. */
  ways(): [number, number, number, number][];
  eye(): Vec3;
  /** In the step that screws it to the wall: from the floor to the screws, px, and how many mm that is. */
  height(): { from: [number, number]; to: [number, number]; mm: number } | null;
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
  const context = canvas.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true, stencil: true, powerPreference: "high-performance" });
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
  scene.environmentIntensity = 0.3;
  const { min, max } = plan.bounds;
  const middle = new Vector3((min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2);
  const reach = Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]) / 2 + 50;
  const lamp = new DirectionalLight("#fffaf4", 3.9);
  lamp.position.copy(middle).add(new Vector3(-0.6, 0.95, 0.5).multiplyScalar(reach * 2));
  lamp.target.position.copy(middle);
  lamp.castShadow = true;
  lamp.shadow.mapSize.setScalar(lite ? 1024 : 2048);
  lamp.shadow.radius = lite ? 3 : 7;
  lamp.shadow.intensity = 0.72;
  lamp.shadow.bias = -0.0006;
  lamp.shadow.normalBias = lite ? 14 : 8;
  Object.assign(lamp.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 10, far: reach * 4 });
  const rim = new DirectionalLight("#fff5ec", 1.75);
  rim.position.copy(middle).add(new Vector3(1.4, 0.25, -0.5).multiplyScalar(reach));
  rim.target.position.copy(middle);
  // Close by, so every board is brighter at the end that is nearer to it: flat white would look like paper.
  const near = new PointLight("#fff7ec", 1.15, 0, 0);
  near.position.set(min[0] - reach * 0.1, max[1] + reach * 0.12, max[2] + reach * 0.1);
  scene.add(near, lamp, lamp.target, rim, rim.target, new AmbientLight("#f6f8fb", 0.42));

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
  /** Thin backs, all of one finish. */
  const backs: BatchedMesh[] = [];
  const white = new Color("#ffffff");
  /** What is not the subject now: boards that stand already in a step. */
  const quiet = new Color("#e3e0db");
  /** Behind the fasteners the boards step back a little and stay the same wood. */
  const fade = { value: 0 };
  /** The thin back is raw board: darker than the white ones, as on paper. */
  const raw = new Color("#d3c5b2");
  const tint = new Color();
  const slotOf = new Map<BatchedMesh, Slot[]>();
  /** A chosen board turns blue but stays the same board: grain, gloss and shadows are still there. */
  const blues = new Map<string, MeshStandardMaterial>();
  const chosen = (finish: Piece["finish"]) => {
    let made = blues.get(finish);
    if (!made) {
      made = surfaces.get(finish).clone();
      Object.assign(made, { emissive: new Color(MEASURE), emissiveIntensity: 0.16 });
      made.onBeforeCompile = (shader) => {
        shader.uniforms.blue = { value: new Color(MEASURE) };
        shader.fragmentShader = `uniform vec3 blue;\n${shader.fragmentShader}`.replace("#include <color_fragment>", "#include <color_fragment>\n diffuseColor.rgb = blue * (.5 + 1.25 * dot(diffuseColor.rgb, vec3(.3, .5, .2)));");
      };
      made.customProgramCacheKey = () => "chosen";
      blues.set(finish, made);
      free.push(made);
    }
    return made;
  };
  for (const own of batches.values()) {
    const shapes = own.map(shapeOf);
    const vertices = shapes.reduce((sum, g) => sum + g.getAttribute("position").count, 0);
    const indices = shapes.reduce((sum, g) => sum + g.getIndex()!.count, 0);
    const material = surfaces.get(own[0]!.finish);
    material.onBeforeCompile = (shader) => {
      shader.uniforms.fade = fade;
      shader.vertexShader = `attribute float rim;\nvarying float vRim;\n${shader.vertexShader}`.replace("#include <begin_vertex>", "#include <begin_vertex>\n vRim = rim;");
      // The band on the narrow side is a tone deeper: white before white keeps its thickness.
      shader.fragmentShader = `uniform float fade;\nvarying float vRim;\n${shader.fragmentShader}`.replace(
        "#include <color_fragment>",
        "#include <color_fragment>\n diffuseColor.rgb *= mix(vec3(1.), vec3(.8, .775, .75), vRim);\n diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.3, .5, .2))), .25) * .5 + vec3(.2, .195, .185), fade);",
      );
    };
    const batch = new BatchedMesh(own.length, vertices, indices, material);
    batch.castShadow = !material.transparent;
    batch.receiveShadow = true;
    batch.frustumCulled = false;
    batch.perObjectFrustumCulled = false;
    const list = own.map((piece, i): Slot => ({ piece, batch, index: batch.addInstance(batch.addGeometry(shapes[i]!)), centre: new Vector3(...centreOf(piece.part)) }));
    shapes.forEach((g) => g.dispose());
    slots.push(...list);
    slotOf.set(batch, list);
    if (own.every(({ part }) => part.role === "back")) backs.push(batch);
    scene.add(batch);
    free.push(batch);
  }

  /* Fasteners: one instanced mesh per shape. */
  /* Thin dark lines along the edges: white boards before white boards stay apart. */
  const rims = boardLines(pieces.length);
  scene.add(rims);
  free.push(rims.geometry, rims.material);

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
  // Metal is mostly dark reflections: the blue has to be stronger than on paper.
  const blue = new Color(0.35, 0.62, 2.4);
  const bright = new Color("#ffffff");
  const steelGrey = new Color("#ccd0d4");
  const kinds = hardwareGroups(build, selection, { lite }).map((group) => {
    const mesh = new InstancedMesh(group.geometry, metal(group.finish), group.copies.length);
    mesh.castShadow = !lite;
    mesh.receiveShadow = !lite;
    mesh.frustumCulled = false;
    group.copies.forEach((_, i) => mesh.setColorAt(i, white));
    scene.add(mesh);
    free.push(mesh, group.geometry);
    return { group, mesh, shade: white };
  });

  /* A few real screws come close to the eye and are out of focus there. */
  const blur = lite ? null : createBlur(renderer);
  if (blur) free.push(blur);
  const foreground = new Scene();
  foreground.environment = studio.texture;
  foreground.environmentIntensity = 0.9;
  const closeLamp = new DirectionalLight("#fff1e0", 3.2);
  closeLamp.position.set(-1, 1.2, 1);
  // The room itself is orange, and metal shows it.
  const glow = new DirectionalLight("#ff6a2a", 6);
  glow.position.set(1, -0.7, 0.4);
  foreground.add(closeLamp, glow, new AmbientLight("#ffd0b0", 0.3));
  const nearby = pickNear(kinds.map((k) => k.group)).map((one, i) => {
    const steel = new MeshStandardMaterial({ color: "#b9a899", metalness: 1, roughness: 0.2, envMap: studio.texture, envMapIntensity: 1.5 });
    free.push(steel);
    const mesh = new Mesh(one.group.geometry, steel);
    mesh.visible = false;
    mesh.matrixAutoUpdate = false;
    foreground.add(mesh);
    return { ...one, mesh, home: NEAR[i]! };
  });

  const spots = new Map<string, Vec3>(build.hardwareItems.flatMap((item) => item.places.map(({ id, box: { x, y, z, w, h, d } }) => [id, [x + w / 2, y + h / 2, z + d / 2] as Vec3] as const)));

  /* Where boards meet each other and the floor it is dark. Painted when something moves, not for every picture. */
  const corners = cornerShade(cornersOf(build.parts.filter((part) => part.name !== "rail")));
  const floor = floorShade(lite);
  scene.add(corners.mesh, floor.mesh);
  free.push(corners.mesh.geometry, corners.mesh.material, floor);
  const feet = build.hardwareItems.filter((item) => item.type === "leg").flatMap((item) => item.places.map(({ id, box }) => ({ id, ...box })));
  const blocks: Block[] = [...build.parts, ...feet];

  const together = assembly(build, plan);

  /* The step that screws the furniture to the wall shows the wall, and how high the screws are. */
  const hang = hangOf(build, plan);
  const wall = new Mesh(new PlaneGeometry(1, 1), new MeshStandardMaterial({ color: "#efe3d6", roughness: 0.95 }));
  // Carcasses that are not joined yet stand apart: the wall is behind all of them.
  const stood = hang ? build.parts.flatMap((p) => (together.stepOf.get(p.id)! < hang.no ? [{ p, o: together.at(p.id, hang.no, 0) ?? ([0, 0, 0] as Vec3) }] : [])) : [];
  const edge = { x0: Math.min(0, ...stood.map(({ p, o }) => p.x + o[0])) - BESIDE / 2, x1: Math.max(1, ...stood.map(({ p, o }) => p.x + p.w + o[0])) + BESIDE, y1: Math.max(1, ...stood.map(({ p, o }) => p.y + p.h + o[1])) + ABOVE };
  const screwed = hang ? hang.mm + (together.at(hang.id, hang.no, 0)?.[1] ?? 0) : 0;
  wall.scale.set(edge.x1 - edge.x0, edge.y1, 1);
  wall.position.set((edge.x0 + edge.x1) / 2, edge.y1 / 2, -3);
  wall.receiveShadow = true;
  wall.visible = false;
  scene.add(wall);
  free.push(wall.geometry, wall.material);

  let size = { width: 1, height: 1, inset: { top: 0, right: 0, bottom: 0, left: 0 } };
  let shown = "";
  let state: WorldState = { t: 0, selected: null, hardware: null, step: null, fasteners: false };
  const matrix = new Matrix4();
  const shift = new Matrix4();
  const hidden = new Matrix4().makeScale(0, 0, 0);
  const larger = new Matrix4();
  const v = new Vector3();

  const rows = rowsOf(build);
  const offset = (id: string): Vec3 | null => {
    if (state.row && rows && rows.get(id) !== state.row) return null;
    const move = plan.moves[id];
    if (!move) return [0, 0, 0];
    if (state.step === null) return offsetAt(move, state.t);
    return together.at(id, state.step, state.t);
  };

  /**
   * The chosen fastener shines through what stands before it: "12" in the list are 12 on the picture. Paler, but lit
   * like a thing, so a hinge is still a hinge: drawn after everything, on a fresh depth, where it was not seen already.
   */
  const through = new MeshStandardMaterial({ color: "#a9bbf6", roughness: 0.6, transparent: true, stencilWrite: true, stencilRef: 1, stencilFunc: NotEqualStencilFunc });
/** What is seen of the chosen one leaves a mark, and the pale one keeps off that. */
  const markedOf = new Map<HardwareGroup["finish"], MeshStandardMaterial>();
  const marked = (finish: HardwareGroup["finish"]) => {
    let made = markedOf.get(finish);
    if (!made) {
      made = Object.assign(metal(finish).clone(), { stencilWrite: true, stencilRef: 1, stencilFunc: AlwaysStencilFunc, stencilZPass: ReplaceStencilOp });
      markedOf.set(finish, made);
      free.push(made);
    }
    return made;
  };
  free.push(through);
  const ghosts = new Map<InstancedMesh, InstancedMesh>();
  function ghost(kind: (typeof kinds)[number], on: boolean) {
    const { mesh } = kind;
    let own = ghosts.get(mesh);
    if (on && !own) {
      own = new InstancedMesh(mesh.geometry, through, mesh.count);
      own.instanceMatrix = mesh.instanceMatrix;
      own.frustumCulled = false;
      own.renderOrder = 9;
      own.onBeforeRender = () => {
        renderer.state.buffers.depth.setMask(true);
        renderer.clearDepth();
      };
      ghosts.set(mesh, own);
      scene.add(own);
      free.push(own);
    }
    mesh.material = on ? marked(kind.group.finish) : metal(kind.group.finish);
    if (own) own.visible = on;
  }

  function place() {
    // In a step it gets its true size on the way in.
    const by = state.fasteners ? LARGER : 1 + (LARGER - 1) * Math.min(1, state.t * 3);
    larger.makeScale(by, by, by);
    wall.visible = hang !== null && state.step === hang.no;
    // Far apart, the top throws a slanted patch on the back that looks like dirt.
    for (const batch of backs) batch.receiveShadow = state.step !== null || state.t < 0.5;
    fade.value = state.fasteners ? 0.5 : 0;
    // Apart, boards throw shadows far onto others, and those read as stains.
    lamp.shadow.intensity = state.step === null ? 0.72 - 0.32 * smooth(state.t / 0.6) : 0.5;
    const line = rims.geometry.getAttribute("position") as BufferAttribute;
    for (const [n, slot] of slots.entries()) {
      const { piece, batch, index, centre } = slot;
      const o = offset(piece.part.id);
      drawBox(line, n, piece.part, o);
      const lit = o !== null && piece.no === state.selected;
      batch.setVisibleAt(index, o !== null && !lit);
      tint.copy(piece.part.role === "back" ? raw : white);
      if (state.step !== null && together.stepOf.get(piece.part.id) !== state.step) tint.multiply(quiet);
      batch.setColorAt(index, tint);
      if (o) batch.setMatrixAt(index, matrix.makeTranslation(centre.x + o[0], centre.y + o[1], centre.z + o[2]));
      if (lit && !slot.lit) {
        slot.lit = new Mesh(shapeOf(piece), chosen(piece.finish));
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
    line.needsUpdate = true;
    for (const kind of kinds) {
      const { group, mesh } = kind;
      const shade = group.key === state.hardware ? blue : group.finish === "beech" ? white : state.fasteners ? bright : steelGrey;
      group.copies.forEach(({ placeId, matrix: own }, i) => {
        const o = offset(placeId);
        if (o) matrix.multiplyMatrices(shift.makeTranslation(o[0], o[1], o[2]), own);
        // Out of its hole a screw of the step is subject as well.
        if ((state.fasteners || (state.step !== null && together.stepOf.get(placeId) === state.step)) && !LARGE.has(group.type)) matrix.multiply(larger);
        mesh.setMatrixAt(i, o ? matrix : hidden);
        if (shade !== kind.shade) mesh.setColorAt(i, shade);
      });
      if (shade !== kind.shade) mesh.instanceColor!.needsUpdate = true;
      kind.shade = shade;
      mesh.instanceMatrix.needsUpdate = true;
      ghost(kind, group.key === state.hardware);
    }
    corners.place(offset);
    const { step } = state;
    // In a step the floor is under what stands already, and it is as high as that comes down in the end.
    const standing =
      step === null
        ? blocks.filter(({ id }) => !state.row || (state.row === "lower" && rows?.get(id) === "lower"))
        : blocks.flatMap((block) => {
            const o = together.stepOf.get(block.id)! < step ? offset(block.id) : null;
            return o ? [{ ...block, x: block.x + o[0], y: block.y + o[1], z: block.z + o[2] }] : [];
          });
    floor.show(standing, step === null ? 1 - smooth(state.t / 0.35) : 1);
    renderer.shadowMap.needsUpdate = true;
  }

  /** Is there a board between the eye and this point? */
  function covered(p: Vec3): boolean {
    const eye = camera.position.toArray() as Vec3;
    return slots.some(({ piece: { part } }) => {
      const o = offset(part.id);
      if (!o) return false;
      let [near, far] = [0, 0.998];
      for (const [i, from, size] of [[0, part.x, part.w], [1, part.y, part.h], [2, part.z, part.d]] as const) {
        const way = p[i] - eye[i];
        const [a, b] = [(from + o[i] - eye[i]) / way, (from + size + o[i] - eye[i]) / way];
        near = Math.max(near, Math.min(a, b));
        far = Math.min(far, Math.max(a, b));
      }
      return near < far;
    });
  }

  /** In a step: ways from the pieces that wait to where they go, as pixels. */
  function ways(): [number, number, number, number][] {
    const fresh = state.step === null ? undefined : plan.steps[state.step - 1];
    if (!fresh) return [];
    const out: [number, number, number, number][] = [];
    const add = (at: Vec3, id: string) => {
      const [now, home] = [together.at(id, fresh.no, state.t), together.at(id, fresh.no, 0)];
      if (!now || !home || Math.hypot(now[0] - home[0], now[1] - home[1], now[2] - home[2]) < 40) return;
      const [a, b] = [now, home].map((o): Vec3 => [at[0] + o[0], at[1] + o[1], at[2] + o[2]]) as [Vec3, Vec3];
      // Only the stretches nothing stands in front of: a line across a board reads as a crack in it.
      const parts = 24;
      const point = (k: number): Vec3 => [a[0] + ((b[0] - a[0]) * k) / parts, a[1] + ((b[1] - a[1]) * k) / parts, a[2] + ((b[2] - a[2]) * k) / parts];
      let from: number | null = null;
      for (let k = 0; k <= parts; k++) {
        const open = k < parts && !covered(point(k + 0.5));
        if (open) from ??= k;
        else if (from !== null) {
          out.push([...project(point(from)), ...project(point(k))]);
          from = null;
        }
      }
    };
    for (const { piece } of slots) {
      const { id, name, x, y, z, w, h, d } = piece.part;
      // The sides of a drawer box first go to its floor, and that has its own lines.
      if (together.stepOf.get(id) !== fresh.no || (piece.part.drawer !== undefined && name !== "drawer-bottom" && name !== "drawer-front")) continue;
      const [now, home] = [together.at(id, fresh.no, 1), together.at(id, fresh.no, 0)];
      if (!now || !home) continue;
      const move = [0, 1, 2].map((i) => Math.abs(now[i]! - home[i]!));
      const along = move.indexOf(Math.max(...move));
      // Sides stand on what they are screwed to; above there is nothing yet.
      for (const end of name === "side" && along === 0 ? [0] : [0, 1]) {
        const corner = [0, 1, 2].map((i) => (i === along ? 0.5 : end));
        add([x + w * corner[0]!, y + h * corner[1]!, z + d * corner[2]!], id);
      }
    }
    if (fresh.partIds.length === 0) for (const id of fresh.hardware.flatMap((own) => own.placeIds)) add(spots.get(id)!, id);
    return out;
  }

  const project = ([x, y, z]: Vec3): [number, number] => {
    v.set(x, y, z).project(camera);
    return [((v.x + 1) / 2) * size.width, ((1 - v.y) / 2) * size.height];
  };
  const back = new Vector3();
  const side = new Vector3();
  const up = new Vector3();
  const target = new Vector3();
  let distance = 8000;

  /** What the camera should go up to, as corner points. */
  function subject(): Vec3[] {
    const points: Vec3[] = [];
    const box = ({ x, y, z, w, h, d }: Piece["part"], o: Vec3 | null) => {
      if (o) for (let i = 0; i < 8; i++) points.push([x + (i & 1 ? w : 0) + o[0], y + (i & 2 ? h : 0) + o[1], z + (i & 4 ? d : 0) + o[2]]);
    };
    if (state.step !== null) {
      // From where the pieces wait to where they go: the picture stands still while they come in.
      const fresh = plan.steps[state.step - 1];
      for (const { piece } of slots)
        if (together.stepOf.get(piece.part.id) === state.step) for (const t of [0, 1]) box(piece.part, together.at(piece.part.id, state.step, t));
      if (fresh && fresh.partIds.length === 0) for (const { placeIds } of fresh.hardware) for (const id of placeIds) spot(id);
      if (wall.visible) for (const x of [edge.x0, edge.x1]) for (const y of [0, edge.y1]) points.push([x, y, 0]);
    } else if (state.selected !== null) {
      for (const { piece } of slots) if (piece.no === state.selected) box(piece.part, offset(piece.part.id));
    } else if (state.hardware !== null) for (const place of build.hardwareItems.find((own) => own.key === state.hardware)?.places ?? []) spot(place.id);
    return points;

    function spot(id: string) {
      const at = spots.get(id);
      const o = offset(id);
      if (at && o) points.push([at[0] + o[0], at[1] + o[1], at[2] + o[2]]);
    }
  }
  const auto = { zoom: 1, x: 0, y: 0 };

  /** Goes a share of the way to the subject. The camera was just set to show everything. */
  function approach({ most, since, words }: Close): boolean {
    const { width, height, inset } = size;
    const clear = { w: Math.max(40, width - inset.left - inset.right), h: Math.max(40, height - inset.top - inset.bottom) };
    const goal = { zoom: 1, x: 0, y: 0 };
    const points = most > 1 ? subject() : [];
    if (points.length > 0) {
      const [cx, cy] = [inset.left + clear.w / 2, inset.top + clear.h / 2];
      const extent = () => {
        const box = { l: Infinity, r: -Infinity, t: Infinity };
        for (const { piece } of slots) {
          const o = offset(piece.part.id);
          if (!o) continue;
          const { x, y, z, w, h, d } = piece.part;
          for (let i = 0; i < 8; i++) {
            v.set(x + (i & 1 ? w : 0) + o[0], y + (i & 2 ? h : 0) + o[1], z + (i & 4 ? d : 0) + o[2]).project(camera);
            const [px, py] = [((v.x + 1) / 2) * width - cx, ((1 - v.y) / 2) * height - cy];
            [box.l, box.r, box.t] = [Math.min(box.l, px), Math.max(box.r, px), Math.min(box.t, py)];
          }
        }
        return box;
      };
      let [l, r, t, b] = [Infinity, -Infinity, Infinity, -Infinity];
      for (const p of points) {
        v.set(...p).project(camera);
        const [x, y] = [((v.x + 1) / 2) * width - cx, ((1 - v.y) / 2) * height - cy];
        [l, r, t, b] = [Math.min(l, x), Math.max(r, x), Math.min(t, y), Math.max(b, y)];
      }
      const fit = Math.min(most, Math.max(1, Math.min((clear.w * FILL) / Math.max(1, r - l), (clear.h * FILL) / Math.max(1, b - t))));
      // A little closer shows no more of small things and cuts off what stands at the sides.
      const best = state.hardware !== null && state.step === null && fit < 1.4 ? 1 : fit;
      // Never past the edge of the furniture: some of it always stays around the subject.
      const hold = (value: number, half: number) => Math.min((goal.zoom - 1) * half, Math.max((1 - goal.zoom) * half, value));
      const all = words ? extent() : null;
      for (goal.zoom = best; ; goal.zoom = Math.max(1, goal.zoom - 0.05)) {
        goal.x = hold((-goal.zoom * (l + r)) / 2, clear.w / 2);
        goal.y = hold((-goal.zoom * (t + b)) / 2, clear.h / 2);
        if (!words || !all || goal.zoom === 1) break;
        const [left, right, top] = [cx + goal.zoom * all.l + goal.x, cx + goal.zoom * Math.max(r, all.r) + goal.x, cy + goal.zoom * all.t + goal.y];
        const push = words.w - left;
        // What stands around it stays below the buttons too.
        if (top > words.h) break;
        if (top < inset.top * 0.5) continue;
        if (push <= 0) break;
        // Beside the words, if there is room for all of it.
        if (right + push < width - inset.right) {
          goal.x += push;
          break;
        }
      }
    }
    const near = Math.abs(goal.zoom - auto.zoom) < 0.004 && Math.abs(goal.x - auto.x) < 0.6 && Math.abs(goal.y - auto.y) < 0.6;
    const k = near ? 1 : 1 - Math.exp(-since / 120);
    auto.zoom += (goal.zoom - auto.zoom) * k;
    auto.x += (goal.x - auto.x) * k;
    auto.y += (goal.y - auto.y) * k;
    return k < 1;
  }

  function aim(look: Look, close: boolean) {
    const { width, height, inset } = size;
    const [zoom, x, y] = close ? [look.zoom * auto.zoom, look.zoom * auto.x + look.pan[0] * width, look.zoom * auto.y + look.pan[1] * height] : [1, 0, 0];
    camera.zoom = zoom;
    camera.setViewOffset(width, height, (inset.right - inset.left) / 2 - x, (inset.bottom - inset.top) / 2 - y, width, height);
    camera.updateProjectionMatrix();
  }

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
    if (state.step !== null && plan.steps[state.step - 1]?.partIds.length === 0)
      for (const [x, y, z] of subject()) points.push([v.set(x, y, z).dot(side), v.dot(up), v.dot(back)]);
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
    camera.near = Math.max(80, (depth - n) * 0.5);
    camera.far = depth + reach * 4;
    camera.position.copy(target).addScaledVector(back, depth);
    camera.up.set(0, 1, 0);
    camera.lookAt(target.addScaledVector(back, depth - 1000));
    camera.updateMatrixWorld();
    aim(look, false);
  }

  const turnNow = new Quaternion();
  const from = new Matrix4();
  const position = new Vector3();
  const scale = new Vector3();
  const home = new Vector3();
  const homeTurn = new Quaternion();

  /** Flies the chosen screws from their holes to the front of the picture. */
  function placeNear(look: Look): number {
    const come = blur && state.step === null && !state.fasteners && state.selected === null && look.zoom < 1.05 ? smooth((state.t - 0.6) / 0.4) : 0;
    for (const { group, index, mesh, home: spot } of nearby) {
      const instanced = kinds.find((k) => k.group === group)!.mesh;
      mesh.visible = come > 0;
      if (come === 0) continue;
      instanced.getMatrixAt(index, from);
      from.decompose(position, turnNow, scale);
      const d = Math.max(distance * 0.42, camera.near * 1.25);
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
      blur?.resize(size.width, size.height, Math.max(2, ratio));
    },
    zoom: () => auto.zoom,
    draw(next, look, close = { most: 1, since: Infinity }) {
      state = next;
      const now = JSON.stringify(state);
      if (now !== shown || nearby.some((one) => one.mesh.visible)) place();
      shown = now;
      frame(look);
      const more = approach(close);
      aim(look, true);
      const come = placeNear(look);
      renderer.info.reset();
      renderer.render(scene, camera);
      if (blur && come > 0) blur.draw(foreground, camera, come);
      return more;
    },
    pick(x, y) {
      const ray = new Raycaster();
      ray.setFromCamera(new Vector2((x / size.width) * 2 - 1, 1 - (y / size.height) * 2), camera);
      const targets: Object3D[] = scene.children.filter((o) => o.visible && o !== floor.mesh && o !== corners.mesh && o !== rims && ![...ghosts.values()].includes(o as InstancedMesh));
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
    project,
    ways,
    height: () => (wall.visible && hang ? { from: project([edge.x1 - BESIDE / 3, 0, 0]), to: project([edge.x1 - BESIDE / 3, screwed, 0]), mm: hang.mm } : null),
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

/** With `rim`: 1 on the narrow sides of a board, 0 on its two faces. */
function shapeOf({ part }: Piece): BufferGeometry {
  const rail = part.name === "rail";
  const shape = rail ? new CylinderGeometry(part.h / 2, part.h / 2, part.w, 28).rotateZ(Math.PI / 2) : boardGeometry(part);
  const normal = shape.getAttribute("normal");
  const size = [part.w, part.h, part.d];
  const thin = size.indexOf(Math.min(...size));
  shape.setAttribute("rim", new BufferAttribute(Float32Array.from({ length: normal.count }, (_, i) => (rail ? 0 : 1 - Math.abs(normal.getComponent(i, thin)))), 1));
  return shape;
}

/** Two long screws from different places, the biggest kind first. */
function pickNear(groups: HardwareGroup[]): { group: HardwareGroup; index: number }[] {
  const long = groups
    .filter((g) => ["confirmat", "board-screw", "handle-screw", "worktop-screw", "unit-bolt"].includes(g.type))
    .sort((a, b) => (b.type === "confirmat" ? 1 : 0) - (a.type === "confirmat" ? 1 : 0) || b.copies.length - a.copies.length);
  for (const g of long) g.geometry.computeBoundingBox();
  const out: { group: HardwareGroup; index: number }[] = [];
  const [first, second] = long;
  if (first) out.push({ group: first, index: 0 });
  if (second) out.push({ group: second, index: 0 });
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
  group.add(new Mesh(wall, glow("#a19a94", 0.85)));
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

/** Corners of the twelve edges of a box, two by two. */
const EDGES = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7] as const;

function boardLines(count: number) {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(count * EDGES.length * 3), 3));
  const material = new LineBasicMaterial({ color: "#3a2a22", transparent: true, opacity: 0.3, depthWrite: false });
  // A little nearer to the eye than the board, or the two fight for the same point.
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\n gl_Position.z -= 0.0006 * gl_Position.w;");
  };
  const lines = new LineSegments(geometry, material);
  lines.frustumCulled = false;
  return lines;
}

function drawBox(to: BufferAttribute, index: number, { x, y, z, w, h, d }: Piece["part"], o: Vec3 | null) {
  EDGES.forEach((corner, i) => {
    const at = index * EDGES.length + i;
    if (o) to.setXYZ(at, x + o[0] + (corner & 1 ? w : 0), y + o[1] + (corner & 2 ? h : 0), z + o[2] + (corner & 4 ? d : 0));
    else to.setXYZ(at, 0, 0, 0);
  });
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
        vec4 sum = vec4(0.);
        // Points on a sunflower: an even disc without rings or stairs.
        for (int i = 0; i < 72; i++) { float a = float(i) * 2.39996; sum += texture2D(picture, at + vec2(cos(a), sin(a)) * step * sqrt((float(i) + .5) / 72.)); }
        sum /= 72.;
        // Colours are bent without their transparency, or a red rim grows around the soft edge.
        gl_FragColor = vec4(sum.rgb / max(sum.a, 1e-4), sum.a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb *= sum.a;
      }`,
  });
  const quad = new Mesh(new PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const flat = new Scene();
  flat.add(quad);
  const still = new OrthographicCamera();
  let size = { width: 1, height: 1 };
  return {
    resize(width: number, height: number, sharp: number) {
      size = { width, height };
      target.setSize(Math.ceil(width * sharp), Math.ceil(height * sharp));
    },
    draw(scene: Scene, camera: PerspectiveCamera, amount: number) {
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      const radius = 5 * amount;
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
