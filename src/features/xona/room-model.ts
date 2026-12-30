import {
  BoxGeometry, CanvasTexture, Color, DirectionalLight, ExtrudeGeometry, Group, HalfFloatType, HemisphereLight, LinearFilter, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial,
  NoBlending, NoToneMapping, OrthographicCamera, Path, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, RepeatWrapping, RingGeometry, Scene, ShaderMaterial, Shape, SRGBColorSpace, Vector3,
  WebGLRenderTarget, WebGLRenderer, type BufferGeometry, type Material, type Texture,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { boardGeometry } from "@/features/viewer3d/boards";
import { createFurniture } from "@/features/viewer3d/room-furniture";
import { ROOM_LOOKS } from "@/features/viewer3d/room-styles";
import { FLOOR_TILE_MM, floorTexture } from "@/features/viewer3d/room-textures";
import { createThings } from "@/features/viewer3d/room-things";
import { createSurfaces, type Surfaces } from "@/features/viewer3d/surfaces";
import { kindOf } from "@/lib/contracts";
import type { Opening, Plan } from "@/lib/projects";
import { blanketOf, bodiesOf, builtOf, fromFront, isBed, itemRect, pillowsOf, sofaOf, roomRect, swingOf, turnOf, wallLength, type Body } from "./logic/geometry";

/**
 * The whole room as a model on a table, seen over its near walls. The stage of
 * the constructor shows one piece in a room of its own, so this one is put
 * together from the same parts: boards, surfaces, floor and light.
 */
const LOOK = ROOM_LOOKS.sage;
const WALL_MM = 200;
/** Near walls are cut down to this, so that one can look in. */
const STUB_MM = 70;
/** The same for a door in such a wall. */
const LEAF_MM = 420;
const FOV = 26;
const SUN_SPREAD = 0.045;
export const PITCH = { min: 0.42, max: 1.35 };

function halton(index: number, base: number) {
  let f = 1;
  let r = 0;
  for (let i = index; i > 0; i = Math.floor(i / base)) {
    f /= base;
    r += f * (i % base);
  }
  return r;
}

export interface Pin {
  id: string;
  x: number;
  y: number;
}
interface Inset {
  top: number;
  right: number;
  bottom: number;
  left: number;
}
interface WallPart {
  wall: number;
  full: Group;
  stub: Group;
}

const box = (x: number, y: number, z: number, w: number, h: number, d: number) => new BoxGeometry(w, h, d).translate(x + w / 2, y + h / 2, z + d / 2);

/** A wall seen from inside as solid rectangles around its openings: `x` from its left end, `y` from the floor. */
export function solidParts(length: number, height: number, openings: readonly Pick<Opening, "offset" | "width" | "height" | "sill">[]) {
  const cuts = [...new Set([0, length, ...openings.flatMap(({ offset, width }) => [offset, offset + width])])].filter((x) => x >= 0 && x <= length).sort((a, b) => a - b);
  const list: { x: number; y: number; w: number; h: number }[] = [];
  for (const [i, x] of cuts.slice(0, -1).entries()) {
    const w = cuts[i + 1]! - x;
    const holes = openings.filter((one) => one.offset < x + w && one.offset + one.width > x).sort((a, b) => a.sill - b.sill);
    let y = 0;
    for (const hole of holes) {
      if (hole.sill > y) list.push({ x, y, w, h: hole.sill - y });
      y = Math.max(y, hole.sill + hole.height);
    }
    if (y < height) list.push({ x, y, w, h: height - y });
  }
  return list;
}

/** The same wall in one piece: put together from rectangles, its joints would show as thin lines. */
function wallGeometry(length: number, height: number, openings: readonly Opening[]): BufferGeometry {
  const solids = solidParts(length, height, openings);
  const sorted = [...openings].sort((a, b) => a.offset - b.offset);
  // Openings that touch each other or the edges make no clean holes; that plan has a problem to show anyway.
  const clean = sorted.every(({ offset, width, sill, height: high }, i) => offset > 0 && offset + width < length && sill + high < height && (i === 0 || offset > sorted[i - 1]!.offset + sorted[i - 1]!.width));
  if (!clean) return mergeGeometries(solids.map(({ x, y, w, h }) => box(x, y, -WALL_MM, w, h, WALL_MM)))!;
  const shape = new Shape();
  shape.moveTo(0, 0);
  for (const { offset, width, sill, height: high } of sorted) if (sill === 0) shape.lineTo(offset, 0).lineTo(offset, high).lineTo(offset + width, high).lineTo(offset + width, 0);
  shape.lineTo(length, 0).lineTo(length, height).lineTo(0, height).lineTo(0, 0);
  for (const { offset: x, width: w, sill: y, height: h } of sorted) if (y > 0) shape.holes.push(new Path().moveTo(x, y).lineTo(x, y + h).lineTo(x + w, y + h).lineTo(x + w, y).lineTo(x, y) as Path);
  return new ExtrudeGeometry(shape, { depth: WALL_MM, bevelEnabled: false }).translate(0, 0, -WALL_MM);
}

/** The corner to look from: the plan's own near side, unless tall pieces would turn their backs. The wall with the window is worth seeing too. */
export function bestYaw(plan: Plan): number {
  const lost = [0, 0, 0, 0];
  for (const { item, high, rect } of bodiesOf(plan)) if (item && high > 1200) lost[item.turn / 90]! += high * Math.max(rect.w, rect.h);
  for (const { kind, wall } of plan.openings) if (kind === "window") lost[wall]! += 1e6;
  // Seen from the near right, near left, far left and far right corner: these two walls are cut away.
  const views = [[0.62, 2, 1, 0], [-0.62, 2, 3, 0], [Math.PI + 0.62, 0, 3, 1.5e6], [Math.PI - 0.62, 0, 1, 1.5e6]] as const;
  const cost = ([, a, b, turned]: (typeof views)[number]) => lost[a]! + lost[b]! + turned;
  return [...views].sort((a, b) => cost(a) - cost(b))[0]![0];
}

const HATCH_MM = 240;
function drawn(width: number, height: number, draw: (context: CanvasRenderingContext2D) => void): CanvasTexture {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [width, height];
  draw(canvas.getContext("2d")!);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
function hatchTexture() {
  const texture = drawn(128, 128, (c) => {
    c.fillStyle = "#efece3";
    c.fillRect(0, 0, 128, 128);
    c.strokeStyle = "#a9a49a";
    c.lineWidth = 7;
    c.beginPath();
    for (const x of [-128, 0, 128]) {
      c.moveTo(x - 10, 138);
      c.lineTo(x + 138, -10);
    }
    c.stroke();
  });
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}
const SHADE_MM = 130;
/** A soft dark spot, stretched under each piece. */
const shadeTexture = () =>
  drawn(128, 128, (c) => {
    c.shadowColor = "rgb(255 255 255 / 0.8)";
    c.shadowBlur = 16;
    c.shadowOffsetX = 256;
    c.fillRect(13 - 256, 13, 102, 102);
  });
/** A pale sky with something green far below: more than a grey pane, less than a view nobody has. */
const skyTexture = () =>
  drawn(4, 128, (c) => {
    const tone = c.createLinearGradient(0, 0, 0, 128);
    for (const [at, color] of [[0, "#bcd6e6"], [0.62, "#e9f1f2"], [0.74, "#dfe6d6"], [1, "#b9c6ab"]] as const) tone.addColorStop(at, color);
    c.fillStyle = tone;
    c.fillRect(0, 0, 4, 128);
  });

const VERTEX = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";

export class RoomModel {
  private readonly gl: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(FOV, 1, 200, 90_000);
  private readonly sun = new DirectionalLight();
  private readonly sky = new DirectionalLight();
  private readonly fill = new HemisphereLight();
  private readonly surfaces: Surfaces;
  private readonly quadScene = new Scene();
  private readonly quadCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly quad: Mesh;
  private readonly mix: ShaderMaterial;
  private readonly show: ShaderMaterial;
  private sample: WebGLRenderTarget | null = null;
  private sums: WebGLRenderTarget[] = [];
  private environment: WebGLRenderTarget | null = null;
  private made: { dispose(): void }[] = [];
  private root = new Group();
  private walls: WallPart[] = [];
  private plan: Plan | null = null;
  private pinned: Body[] = [];
  private inset: Inset = { top: 0, right: 0, bottom: 0, left: 0 };
  private width = 0;
  private height = 0;
  private count = 0;
  private request = 0;
  private pause = 0;
  private last = 0;
  private cost = 0;
  private dead = false;
  private yaw = 0.62;
  private pitch = 0.72;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly options: { lite: boolean; onPins: (pins: Pin[]) => void; onReady: () => void },
  ) {
    const context = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
    if (!context) throw new Error("no WebGL");
    this.gl = new WebGLRenderer({ canvas, context });
    this.gl.toneMapping = NoToneMapping;
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = PCFShadowMap;
    this.gl.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
    this.surfaces = createSurfaces({ lite: options.lite, onChange: () => this.restart() });
    for (const light of [this.sun, this.sky]) {
      light.castShadow = true;
      light.shadow.mapSize.setScalar(options.lite ? 1024 : 2048);
      light.shadow.normalBias = 8;
      light.shadow.bias = -0.0003;
      light.shadow.radius = light === this.sky ? 7 : 2;
      this.scene.add(light, light.target);
    }
    this.sun.color.set(LOOK.sun.color);
    this.sun.intensity = LOOK.sun.intensity * 1.2;
    this.sky.color.set(LOOK.sky.color);
    this.sky.intensity = 2.1;
    this.fill.color.set(LOOK.fill.sky);
    this.fill.groundColor.set(LOOK.fill.ground);
    this.fill.intensity = 0.95;
    this.scene.add(this.fill, this.root);
    this.scene.background = new Color("#e4e2da");
    this.scene.environmentIntensity = 0.42;

    // The same two steps as in the constructor: frames are averaged, then shown through one soft curve.
    const uniforms = () => ({ now: { value: null as Texture | null }, before: { value: null as Texture | null }, share: { value: 1 } });
    const flat = { depthTest: false, depthWrite: false, blending: NoBlending, vertexShader: VERTEX };
    this.mix = new ShaderMaterial({
      ...flat,
      uniforms: uniforms(),
      fragmentShader:
        "uniform sampler2D now; uniform sampler2D before; uniform float share; varying vec2 vUv; void main() { gl_FragColor = vec4(mix(texture2D(before, vUv).rgb, min(texture2D(now, vUv).rgb, vec3(12.0)), share), 1.0); }",
    });
    this.show = new ShaderMaterial({
      ...flat,
      uniforms: uniforms(),
      fragmentShader: `uniform sampler2D now; varying vec2 vUv;
        float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
        void main() {
          vec3 c = texture2D(now, vUv).rgb * 1.12;
          float peak = max(c.r, max(c.g, c.b));
          float mapped = peak < 0.62 ? peak : 1.0 - 0.38 * 0.38 / (peak - 0.62 + 0.38);
          c *= mapped / max(peak, 1e-4);
          c = mix(c, vec3(mapped), 0.5 * smoothstep(0.75, 1.0, mapped));
          c = pow(mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.0), vec3(1.16)) * 1.03;
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
          gl_FragColor.rgb += (grain(gl_FragCoord.xy) - 0.5) / 160.0;
        }`,
    });
    this.quad = new Mesh(new PlaneGeometry(2, 2), this.show);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);
    document.addEventListener("visibilitychange", this.wake);
  }

  set(plan: Plan, inset: Inset) {
    this.inset = inset;
    if (plan !== this.plan) {
      if (!this.plan) this.yaw = bestYaw(plan);
      const sameRoom = this.plan !== null && JSON.stringify([plan.width, plan.length, plan.height, plan.openings]) === JSON.stringify([this.plan.width, this.plan.length, this.plan.height, this.plan.openings]);
      this.plan = plan;
      this.build(plan, !sameRoom);
    }
    this.restart();
  }

  private build(plan: Plan, reflect: boolean) {
    this.root.removeFromParent();
    this.made.forEach((one) => one.dispose());
    this.made = [];
    this.walls = [];
    this.root = new Group();
    this.scene.add(this.root);
    const keep = <T extends { dispose(): void }>(thing: T): T => {
      this.made.push(thing);
      return thing;
    };
    const paint = (color: string, roughness = 0.94) => keep(new MeshStandardMaterial({ color, roughness, envMapIntensity: 0.5 }));
    const add = (into: Group, geometry: BufferGeometry, material: Material, casts = true) => {
      const mesh = new Mesh(keep(geometry), material);
      mesh.castShadow = casts;
      mesh.receiveShadow = true;
      into.add(mesh);
      return mesh;
    };
    const { width: W, length: L, height: H } = plan;

    const map: CanvasTexture = keep(floorTexture(LOOK, this.options.lite));
    map.repeat.set(W / FLOOR_TILE_MM.x, L / FLOOR_TILE_MM.z);
    add(this.root, new PlaneGeometry(W, L).rotateX(-Math.PI / 2).translate(W / 2, 0, L / 2), keep(new MeshStandardMaterial({ map, roughness: LOOK.floor.roughness, envMapIntensity: 0.85 })), false);
    add(this.root, box(-WALL_MM, -90, -WALL_MM, W + 2 * WALL_MM, 88, L + 2 * WALL_MM), paint("#a3a19a"), false);

    const inner = [paint(LOOK.back), paint(LOOK.side), paint(LOOK.back), paint(LOOK.side)];
    const cut = paint("#8f8e87", 0.85);
    const dark = paint("#3a3d41", 0.6);
    const trim = paint(LOOK.trim, 0.6);
    const glass = keep(new MeshPhysicalMaterial({ color: "#cfe3ea", roughness: 0.06, transparent: true, opacity: 0.35, depthWrite: false }));
    const nothing = keep(new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    const sky = keep(new MeshBasicMaterial({ map: keep(skyTexture()) }));
    const window = plan.openings.find(({ kind }) => kind === "window");

    for (const wall of [0, 1, 2, 3]) {
      const length = wallLength(plan, wall);
      const openings = plan.openings.filter((one) => one.wall === wall);
      const frame = new Group();
      // Seen from inside: x along the wall, z into the room.
      const corner = fromFront(roomRect(plan), turnOf(wall), { x: 0, y: 0, w: 0, h: 0 });
      frame.position.set(corner.x, 0, corner.y);
      frame.rotation.y = -wall * (Math.PI / 2);
      this.root.add(frame);
      const full = new Group();
      const stub = new Group();
      frame.add(full, stub);

      const solids = solidParts(length, H, openings);
      add(full, wallGeometry(length, H, openings), inner[wall]!, false);
      // The cut through the walls is dark, as on the plan.
      add(full, box(-WALL_MM, H, -WALL_MM, length + 2 * WALL_MM, 6, WALL_MM), cut, false).receiveShadow = false;
      for (const x of [-WALL_MM, length]) add(full, box(x, 0, -WALL_MM, WALL_MM, H, WALL_MM - 1), cut, false).receiveShadow = false;
      const doors = openings.filter(({ kind }) => kind === "door");
      const low = solidParts(length, STUB_MM, doors.map((one) => ({ ...one, sill: 0, height: STUB_MM })));
      add(stub, mergeGeometries([...low.map(({ x, w }) => box(x, 0, -WALL_MM, w, STUB_MM, WALL_MM)), box(-WALL_MM, 0, -WALL_MM, WALL_MM, STUB_MM, WALL_MM), box(length, 0, -WALL_MM, WALL_MM, STUB_MM, WALL_MM)])!, cut, false);
      if (low.length > 0) add(full, mergeGeometries(low.map(({ x, w }) => box(x, 0, 0, w, STUB_MM, 13)))!, trim, false);

      for (const { kind, offset, width, height, sill } of openings.filter((one) => one.kind === "window")) {
        if (kind !== "window") continue;
        const [t0, z] = [48, -165];
        add(full, mergeGeometries([
          box(offset, sill, z, t0, height, 55), box(offset + width - t0, sill, z, t0, height, 55), box(offset, sill, z, width, t0, 55), box(offset, sill + height - t0, z, width, t0, 55),
          box(offset + width / 2 - 30, sill, z, 60, height, 55), box(offset - 50, sill - 30, -WALL_MM + 40, width + 100, 30, WALL_MM + 60),
        ])!, trim);
        // The sides of the opening are painted white, so that the depth of the wall is seen.
        add(full, mergeGeometries([box(offset, sill, -110, 4, height, 112), box(offset + width - 4, sill, -110, 4, height, 112), box(offset, sill + height - 4, -110, width, 4, 112)])!, trim, false);
        add(full, new PlaneGeometry(width, height).translate(offset + width / 2, sill + height / 2, z + 6), sky, false);
        add(full, box(offset, sill, z + 20, width, height, 6), glass, false);
      }
      for (const door of doors) {
        const swing = swingOf(door);
        const leaf = new Group();
        const at = swing === "right" ? door.offset + door.width : door.offset;
        leaf.position.set(at, 0, swing === "out" ? -WALL_MM / 2 : -20);
        leaf.rotation.y = swing === "left" ? -Math.PI / 2 : swing === "right" ? Math.PI / 2 : 0;
        const way = swing === "right" ? -1 : 1;
        const x0 = way > 0 ? 6 : -door.width + 6;
        add(leaf, box(x0, 8, -20, door.width - 12, door.height - 12, 40), trim);
        add(leaf, box(way > 0 ? door.width - 130 : -door.width + 20, 1000, -52, 110, 18, 104), paint("#3a3d41", 0.4));
        full.add(leaf);
        // Cut away with its wall, the door leaves its foot, and the way it swings stays on the floor.
        const foot = new Group();
        foot.position.copy(leaf.position);
        foot.rotation.copy(leaf.rotation);
        // High enough to be a door, low enough to look over it. Its cut is dark, as on the plan.
        add(foot, box(x0, 0, -20, door.width - 12, LEAF_MM, 40), trim);
        add(foot, box(x0, LEAF_MM, -20, door.width - 12, 5, 40), dark, false);
        // The doorway is a gap in the cut wall, light as on the plan.
        add(stub, box(door.offset, -2, -WALL_MM, door.width, 4, WALL_MM), trim, false).receiveShadow = false;
        stub.add(foot);
        if (swing !== "out") {
          // Dashed, as on the plan.
          const dash = Math.PI / 2 / 21;
          const from = way > 0 ? -Math.PI / 2 : Math.PI;
          const arc = mergeGeometries(Array.from({ length: 11 }, (_, i) => new RingGeometry(door.width - 16, door.width + 8, 4, 1, from + 2 * i * dash, dash)))!.rotateX(-Math.PI / 2);
          add(frame, arc.translate(at, 3, 0), dark, false);
        }
        const casing = [box(door.offset - 60, 0, -WALL_MM - 8, 60, door.height + 60, WALL_MM + 20), box(door.offset + door.width, 0, -WALL_MM - 8, 60, door.height + 60, WALL_MM + 20), box(door.offset, door.height, -WALL_MM - 8, door.width, 60, WALL_MM + 20)];
        add(full, mergeGeometries(casing)!, trim, false);
      }
      // Walls keep the light out even while they are cut away in the picture. The one with
      // the window is higher here: there is no ceiling, and the sun must not come over it.
      const top = wall === window?.wall ? 9000 : H;
      const shade = solids.map(({ x, y, w, h }) => box(x, y, -WALL_MM, w, y + h >= H ? top - y : h, WALL_MM));
      if (wall === window?.wall) for (const x of [-4000, length]) shade.push(box(x, 0, -WALL_MM, 4000, top, WALL_MM));
      add(frame, mergeGeometries(shade)!, nothing).receiveShadow = false;
      this.walls.push({ wall, full, stub });
    }

    if (reflect) this.reflect(plan);

    this.pinned = bodiesOf(plan);
    for (const item of plan.items) {
      const build = builtOf(item);
      const { root, dispose } = createFurniture(build, item.selection, this.surfaces);
      // Shadows painted for the one wall of the constructor's room would lie across ours.
      for (const child of root.children) if (child instanceof Mesh && child.material instanceof ShaderMaterial) child.visible = false;
      const rect = itemRect(item);
      const back = fromFront(rect, item.turn, { x: build.spec.width / 2, y: 0, w: 0, h: 0 });
      const holder = new Group();
      holder.position.set(back.x, 0, back.y);
      holder.rotation.y = (-item.turn * Math.PI) / 180;
      holder.add(root);
      const things = createThings(build, LOOK);
      holder.add(things.root);
      this.root.add(holder);
      this.made.push({ dispose }, things);
    }
    const own = paint("#e4e0d5", 0.9);
    const frame = paint("#8f8778", 0.9);
    const soft = paint("#f3f0e8", 0.95);
    const blanket = paint("#cbbca2", 0.98);
    // The same hatching as on the plan: this place is taken, nobody has drawn what stands here.
    const hatched = keep(hatchTexture());
    const lid = keep(new MeshStandardMaterial({ map: hatched, roughness: 0.9, envMapIntensity: 0.5 }));
    // Where a piece meets the floor hardly any light comes: without this it seems to float.
    const under = keep(new MeshBasicMaterial({ map: keep(shadeTexture()), transparent: true, depthWrite: false, toneMapped: false, color: "#1d150c" }));
    // Light gets under a table top.
    const faint = keep(under.clone());
    faint.opacity = 0.75;
    for (const { rect, item } of this.pinned)
      add(this.root, new PlaneGeometry(rect.w + 2 * SHADE_MM, rect.h + 2 * SHADE_MM).rotateX(-Math.PI / 2).translate(rect.x + rect.w / 2, 2, rect.y + rect.h / 2), item && kindOf(item.spec) === "desk" ? faint : under, false).receiveShadow = false;
    for (const body of this.pinned)
      if (!body.item) {
        // A bed is known to have a mattress; of the rest only the size is known.
        const bed = isBed(body);
        const sofa = sofaOf(plan, body);
        if (sofa) {
          const block = (id: string, r: { x: number; y: number; w: number; h: number }, from: number, to: number, round: number, material: MeshStandardMaterial) =>
            add(this.root, boardGeometry({ id: `${body.id}${id}`, w: r.w - 8, h: to - from, d: r.h - 8, grain: "x" }, round).translate(r.x + r.w / 2, (from + to) / 2, r.y + r.h / 2), material);
          block("s", body.rect, 60, body.high * 0.34, 12, frame);
          block("b", sofa.back, body.high * 0.34, body.high, 40, own);
          sofa.arms.forEach((r, i) => block(`a${i}`, r, body.high * 0.34, body.high * 0.72, 36, own));
          sofa.cushions.forEach((r, i) => block(`c${i}`, r, body.high * 0.34, body.high * 0.54, 40, soft));
          continue;
        }
        if (bed) add(this.root, boardGeometry({ id: `${body.id}m`, w: body.rect.w - 60, h: body.high * 0.55, d: body.rect.h - 60, grain: "x" }, 36).translate(body.rect.x + body.rect.w / 2, body.high * 0.725, body.rect.y + body.rect.h / 2), own);
        add(this.root, boardGeometry({ id: body.id, w: body.rect.w, h: bed ? body.high * 0.42 : body.high, d: body.rect.h, grain: "x" }, 10).translate(body.rect.x + body.rect.w / 2, bed ? body.high * 0.21 : body.high / 2, body.rect.y + body.rect.h / 2), bed ? frame : own);
        if (bed) {
          const over = blanketOf(plan, body.rect);
          // It hangs a little over the mattress, and its upper end is folded back.
          for (const [id, r, material, wide, from, to] of over ? ([["k", over.cover, blanket, 36, body.high * 0.36, body.high + 34], ["f", over.fold, soft, 44, body.high * 0.44, body.high + 62]] as const) : [])
            add(this.root, boardGeometry({ id: `${body.id}${id}`, w: r.w + wide, h: to - from, d: r.h + (id === "k" ? wide : 0), grain: "x" }, 60).translate(r.x + r.w / 2, (from + to) / 2, r.y + r.h / 2), material);
          for (const [i, pillow] of pillowsOf(plan, body.rect).entries())
            add(this.root, boardGeometry({ id: `${body.id}p${i}`, w: pillow.w, h: 110, d: pillow.h, grain: "x" }, 48).translate(pillow.x + pillow.w / 2, body.high + 45, pillow.y + pillow.h / 2), soft);
          continue;
        }
        const inset = 24;
        const top = new PlaneGeometry(body.rect.w - inset, body.rect.h - inset);
        const uv = top.getAttribute("uv");
        for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * body.rect.w) / HATCH_MM, (uv.getY(i) * body.rect.h) / HATCH_MM);
        add(this.root, top.rotateX(-Math.PI / 2).translate(body.rect.x + body.rect.w / 2, body.high + 1, body.rect.y + body.rect.h / 2), lid, false);
      }
  }

  /** What metal, glass and mirrors show: this very room, still empty. */
  private reflect(plan: Plan) {
    this.walls.forEach(({ full, stub }) => {
      full.visible = true;
      stub.visible = false;
    });
    this.aim(0);
    this.scene.environment = null;
    const generator = new PMREMGenerator(this.gl);
    const environment = generator.fromScene(this.scene, 0, 50, 30_000, { size: this.options.lite ? 128 : 256, position: new Vector3(plan.width / 2, 1300, plan.length / 2) } as never) as WebGLRenderTarget;
    generator.dispose();
    this.environment?.dispose();
    this.environment = environment;
    this.scene.environment = environment.texture;
  }

  /** Light of sample `n`: the sun through the first window, the sky from every side. */
  private aim(n: number) {
    const plan = this.plan!;
    const middle = new Vector3(plan.width / 2, 600, plan.length / 2);
    const reach = Math.hypot(plan.width, plan.length) / 2 + 900;
    const wall = plan.openings.find(({ kind }) => kind === "window")?.wall ?? 0;
    // Out of the room through that wall, a little from the side.
    const out = [[0, -1], [1, 0], [0, 1], [-1, 0]][wall]!;
    // From the side that sends the light to the right or down in the plan.
    const sun = new Vector3(out[0]! || -0.42, 0.72, out[1]! || -0.42);
    const sky = new Vector3(0.2, 1, 0.3);
    if (n > 0) {
      const [a, b, c, d] = [halton(n, 2), halton(n, 3), halton(n, 5), halton(n, 7)];
      const r = SUN_SPREAD * Math.sqrt(a);
      sun.x += r * Math.cos(2 * Math.PI * b);
      sun.y += r * Math.sin(2 * Math.PI * b);
      const up = 0.16 + 0.84 * Math.sqrt(d);
      const side = Math.sqrt(1 - up * up);
      sky.set(Math.cos(2 * Math.PI * c) * side, up, Math.sin(2 * Math.PI * c) * side);
    }
    for (const [light, direction] of [[this.sun, sun.normalize()], [this.sky, sky.normalize()]] as const) {
      light.target.position.copy(middle);
      light.position.copy(middle).addScaledVector(direction, 16_000);
      light.target.updateMatrixWorld();
      light.updateMatrixWorld();
      const { camera } = light.shadow;
      camera.left = camera.bottom = -reach;
      camera.right = camera.top = reach;
      camera.near = 1000;
      camera.far = 34_000;
      camera.updateProjectionMatrix();
    }
  }

  resize(width: number, height: number) {
    if (width < 2 || height < 2 || (width === this.width && height === this.height)) return;
    this.width = width;
    this.height = height;
    this.gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.options.lite ? 1.5 : 2));
    this.gl.setSize(width, height, false);
    this.sample?.dispose();
    this.sums.forEach((one) => one.dispose());
    const options = { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false } as const;
    this.sample = new WebGLRenderTarget(this.canvas.width, this.canvas.height, { ...options, samples: 4 });
    this.sums = [0, 1].map(() => new WebGLRenderTarget(this.canvas.width, this.canvas.height, { ...options, depthBuffer: false }));
    this.restart();
  }

  turn(yaw: number, pitch: number) {
    this.yaw += yaw;
    this.pitch = Math.min(PITCH.max, Math.max(PITCH.min, this.pitch + pitch));
    this.restart();
  }

  private readonly wake = () => {
    if (!document.hidden) this.ask();
  };
  private restart() {
    this.count = 0;
    window.clearTimeout(this.pause);
    delete this.canvas.dataset.settled;
    this.ask();
  }
  private ask() {
    if (!this.request && !this.dead && this.plan && this.sample) this.request = requestAnimationFrame(this.tick);
  }
  private readonly tick = (time: number) => {
    this.request = 0;
    const elapsed = time - this.last;
    this.last = time;
    if (this.count > 1 && this.count < 14 && elapsed < 2000) this.cost = this.cost ? this.cost * 0.7 + elapsed * 0.3 : elapsed;
    this.draw();
    // A slow device rests between later rounds, so that taps and typing come first.
    const slow = this.cost > 50;
    const rounds = this.cost > 400 ? 14 : slow ? 36 : 56;
    if (this.count < (slow ? Math.min(14, rounds) : rounds)) this.ask();
    else if (this.count < rounds) this.pause = window.setTimeout(this.wake, this.cost);
    else this.canvas.dataset.settled = "true";
  };

  /** As near as the whole room fits into the free part of the stage. */
  private place() {
    const { camera, inset } = this;
    const { width: W, length: L, height: H } = this.plan!;
    const free = { w: Math.max(40, this.width - inset.left - inset.right), h: Math.max(40, this.height - inset.top - inset.bottom) };
    const away = new Vector3(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
    const target = new Vector3(W / 2, H * 0.3, L / 2);
    camera.aspect = this.width / this.height;
    camera.clearViewOffset();
    camera.updateProjectionMatrix();
    const outer = [-WALL_MM, 0, WALL_MM];
    const corners = [[outer[0]!, outer[0]!], [W + WALL_MM, outer[0]!], [outer[0]!, L + WALL_MM], [W + WALL_MM, L + WALL_MM]].flatMap(([x, z]) => [new Vector3(x, 0, z), new Vector3(x, H, z)]);
    let distance = 12_000;
    // A few rounds are enough: each one centres the room and corrects the distance by what is too much.
    for (let round = 0; round < 8; round++) {
      camera.position.copy(target).addScaledVector(away, distance);
      camera.lookAt(target);
      camera.updateMatrixWorld();
      const seen = corners.filter(({ x, y, z }) => y === 0 || (x < 0 ? camera.position.x > 0 : camera.position.x < W) || (z < 0 ? camera.position.z > 0 : camera.position.z < L)).map((corner) => corner.clone().project(camera));
      const [x0, x1] = [Math.min(...seen.map(({ x }) => x)), Math.max(...seen.map(({ x }) => x))];
      const [y0, y1] = [Math.min(...seen.map(({ y }) => y)), Math.max(...seen.map(({ y }) => y))];
      const half = Math.tan(((FOV / 2) * Math.PI) / 180) * distance;
      const right = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
      const up = new Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
      target.addScaledVector(right, ((x0 + x1) / 2) * half * camera.aspect).addScaledVector(up, ((y0 + y1) / 2) * half);
      distance *= Math.max((x1 - x0) / 2 / (free.w / this.width), (y1 - y0) / 2 / (free.h / this.height));
    }
    camera.position.copy(target).addScaledVector(away, distance);
    camera.lookAt(target);
    camera.updateMatrixWorld();
  }

  private draw() {
    const { gl, camera, sample } = this;
    if (!sample || this.dead) return;
    const n = this.count;
    const { inset, width, height } = this;
    const shift = { x: (inset.right - inset.left) / 2, y: (inset.bottom - inset.top) / 2 };
    if (n === 0) {
      this.place();
      const { width: W, length: L } = this.plan!;
      const inside = [camera.position.z > 0, camera.position.x < W, camera.position.z < L, camera.position.x > 0];
      for (const { wall, full, stub } of this.walls) {
        full.visible = inside[wall]!;
        stub.visible = !inside[wall]!;
      }
      this.options.onPins(
        this.pinned.map(({ id, rect, high }) => {
          const at = new Vector3(rect.x + rect.w / 2, high, rect.y + rect.h / 2).project(camera);
          return { id, x: ((at.x + 1) / 2) * width - shift.x, y: ((1 - at.y) / 2) * height - shift.y };
        }),
      );
    }
    const ratio = gl.getPixelRatio();
    const jitter = n > 0 ? { x: (halton(n, 11) - 0.5) / ratio, y: (halton(n, 13) - 0.5) / ratio } : { x: 0, y: 0 };
    camera.setViewOffset(width, height, shift.x + jitter.x, shift.y + jitter.y, width, height);
    this.aim(n);
    gl.setRenderTarget(sample);
    gl.render(this.scene, camera);
    camera.clearViewOffset();

    let shown = sample;
    if (n > 0) {
      const [from, to] = n % 2 ? [this.sums[0]!, this.sums[1]!] : [this.sums[1]!, this.sums[0]!];
      this.mix.uniforms.now!.value = sample.texture;
      this.mix.uniforms.before!.value = from.texture;
      this.mix.uniforms.share!.value = n === 1 ? 1 : 1 / n;
      this.quad.material = this.mix;
      gl.setRenderTarget(to);
      gl.render(this.quadScene, this.quadCamera);
      shown = to;
    }
    // Frames 1..5 are still noisy, so the plain picture stays until they agree.
    if (n === 0 || n >= 6) {
      this.show.uniforms.now!.value = shown.texture;
      this.quad.material = this.show;
      gl.setRenderTarget(null);
      gl.render(this.quadScene, this.quadCamera);
    }
    this.count = n + 1;
    if (n === 0) this.options.onReady();
  }

  dispose() {
    this.dead = true;
    cancelAnimationFrame(this.request);
    window.clearTimeout(this.pause);
    document.removeEventListener("visibilitychange", this.wake);
    this.made.forEach((one) => one.dispose());
    this.environment?.dispose();
    this.sample?.dispose();
    this.sums.forEach((one) => one.dispose());
    this.surfaces.dispose();
    this.mix.dispose();
    this.show.dispose();
    this.quad.geometry.dispose();
    this.sun.dispose();
    this.sky.dispose();
    this.gl.dispose();
  }
}
