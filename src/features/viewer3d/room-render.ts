import {
  Color,
  DirectionalLight,
  HalfFloatType,
  HemisphereLight,
  LinearFilter,
  Mesh,
  NoToneMapping,
  NoBlending,
  OrthographicCamera,
  PCFShadowMap,
  PMREMGenerator,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector3,
  WebGLRenderTarget,
  WebGLRenderer,
  type Texture,
} from "three";
import type { FurnitureBuild, RoomStyle, TierSelection } from "@/lib/contracts";
import { createFurniture, type RoomFurniture } from "./room-furniture";
import { TURN_LIMIT, fitCamera, frameOf, roomAround, type Frame, type RoomShape } from "./room-shape";
import { ROOM_LOOKS } from "./room-styles";
import { createThings } from "./room-things";
import { createRoom, type Room } from "./room-walls";
import { createSurfaces, type Surfaces } from "./surfaces";

export type DoorState = "closed" | "open" | "off";
export type RoomView = "room" | "front";
export interface Inset {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** From furniture millimetres (axes of `Part`) to pixels of the stage and back. */
export interface Projection {
  width: number;
  height: number;
  toScreen(x: number, y: number, z: number): { x: number; y: number };
  /** Where the pointer meets the plane at depth `z`. */
  toPlane(px: number, py: number, z: number): { x: number; y: number } | null;
}

export interface RoomInputState {
  build: FurnitureBuild;
  selection: TierSelection;
  style: RoomStyle;
  doors: DoorState;
  view: RoomView;
  things: boolean;
  /** Millimetres kept free around the furniture for lines and handles. */
  pad: { x: number; top: number; bottom: number };
  inset: Inset;
}

const FOV = 30;
const VIEWS: Record<RoomView, { yaw: number; pitch: number }> = {
  room: { yaw: 0.46, pitch: 0.075 },
  front: { yaw: 0.0, pitch: 0.02 },
};
/** The sun, as a direction from the room towards it. */
const SUN = new Vector3(-0.8, 0.56, 0.36).normalize();
const SUN_SPREAD = 0.045;

/** Halton numbers: evenly spread samples without a pattern. */
function halton(index: number, base: number) {
  let f = 1;
  let r = 0;
  for (let i = index; i > 0; i = Math.floor(i / base)) {
    f /= base;
    r += f * (i % base);
  }
  return r;
}

const VERTEX = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";

/**
 * One room on one canvas. While something moves it draws one plain frame at a
 * time. When everything stands still, further frames with slightly different
 * light directions are averaged into the picture: that gives soft shadows and
 * real darkening in the corners, without a heavy effect on every frame.
 */
export class RoomRenderer {
  private readonly gl: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(FOV, 1, 100, 30_000);
  private readonly sun = new DirectionalLight();
  private readonly sky = new DirectionalLight();
  private readonly fill = new HemisphereLight();
  private readonly surfaces: Surfaces;
  private readonly quadScene = new Scene();
  private readonly quadCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly quad: Mesh;
  private readonly mix: ShaderMaterial;
  private readonly show: ShaderMaterial;
  private sample!: WebGLRenderTarget;
  private sums!: [WebGLRenderTarget, WebGLRenderTarget];
  private room: Room | null = null;
  private shape: RoomShape | null = null;
  private furniture: RoomFurniture | null = null;
  private things: ReturnType<typeof createThings> | null = null;
  private environment: WebGLRenderTarget | null = null;
  private state: RoomInputState | null = null;
  private keys = { room: "", things: false };
  private width = 0;
  private height = 0;
  private count = 0;
  private request = 0;
  private pause = 0;
  private last = 0;
  private cost = 0;
  private open = 0;
  private yaw = VIEWS.room.yaw;
  private pitch = VIEWS.room.pitch;
  private goal = { ...VIEWS.room };
  private frame: Frame = { min: [-1, 0, 0], max: [1, 1, 1] };
  private asleep = false;
  private dead = false;
  private readonly listeners = new Set<(projection: Projection) => void>();
  private readonly still = window.matchMedia("(prefers-reduced-motion: reduce)");
  private onFirst: (() => void) | null;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly options: { lite: boolean; onReady: () => void },
  ) {
    const context = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: true, stencil: false, powerPreference: "high-performance" });
    if (!context) throw new Error("no WebGL");
    this.onFirst = options.onReady;
    this.gl = new WebGLRenderer({ canvas, context });
    // The curve is in the last shader: it leaves the colour of a material as the catalogue shows it.
    this.gl.toneMapping = NoToneMapping;
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = PCFShadowMap;
    this.gl.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
    this.surfaces = createSurfaces({ lite: options.lite, onChange: () => this.restart() });

    const map = options.lite ? 1024 : 2048;
    for (const light of [this.sun, this.sky]) {
      light.castShadow = true;
      light.shadow.mapSize.set(map, map);
      light.shadow.normalBias = 6;
      light.shadow.bias = -0.0003;
      light.shadow.radius = light === this.sky ? 7 : 2;
      this.scene.add(light, light.target);
    }
    this.scene.add(this.fill);

    const uniforms = () => ({ now: { value: null as Texture | null }, before: { value: null as Texture | null }, share: { value: 1 } });
    const flat = { depthTest: false, depthWrite: false, blending: NoBlending, vertexShader: VERTEX };
    this.mix = new ShaderMaterial({
      ...flat,
      uniforms: uniforms(),
      toneMapped: false,
      fragmentShader:
        "uniform sampler2D now; uniform sampler2D before; uniform float share; varying vec2 vUv; void main() { gl_FragColor = vec4(mix(texture2D(before, vUv).rgb, min(texture2D(now, vUv).rgb, vec3(12.0)), share), 1.0); }",
    });
    // A breath of noise hides the steps that 8 bits leave in a soft gradient.
    this.show = new ShaderMaterial({
      ...flat,
      uniforms: uniforms(),
      fragmentShader: `uniform sampler2D now; varying vec2 vUv;
        float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
        void main() {
          vec3 c = texture2D(now, vUv).rgb * 1.12;
          // Straight up to 0.62, then a soft shoulder; what is very bright turns white, not neon.
          float peak = max(c.r, max(c.g, c.b));
          float mapped = peak < 0.62 ? peak : 1.0 - 0.38 * 0.38 / (peak - 0.62 + 0.38);
          c *= mapped / max(peak, 1e-4);
          gl_FragColor = vec4(mix(c, vec3(mapped), 0.5 * smoothstep(0.75, 1.0, mapped)), 1.0);
          // Daylight is calmer than a sum of lights; a little more depth in the dark half.
          gl_FragColor.rgb = mix(vec3(dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722))), gl_FragColor.rgb, 0.84);
          gl_FragColor.rgb = pow(gl_FragColor.rgb, vec3(1.07));
          #include <colorspace_fragment>
          gl_FragColor.rgb += (grain(gl_FragCoord.xy) - 0.5) / 160.0;
        }`,
    });
    this.quad = new Mesh(new PlaneGeometry(2, 2), this.show);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);
    document.addEventListener("visibilitychange", this.wake);
  }

  /** Called on every drawn frame, for whatever lies over the picture. */
  subscribe(listener: (projection: Projection) => void) {
    this.listeners.add(listener);
    if (this.state && this.width > 0) listener(this.projection());
    return () => void this.listeners.delete(listener);
  }

  set(next: RoomInputState) {
    const old = this.state;
    this.state = next;
    const shape = roomAround(next.build);
    const key = JSON.stringify([shape, next.style, next.build.spec.depth]);
    if (key !== this.keys.room) {
      this.keys.room = key;
      this.shape = shape;
      this.room?.dispose();
      this.room = createRoom(shape, ROOM_LOOKS[next.style], next.build.spec.depth, this.options.lite);
      this.scene.add(this.room.root);
      this.light(next.style);
    }
    const rebuilt = old?.build !== next.build || old.selection.tier !== next.selection.tier || old.selection.variant !== next.selection.variant;
    if (rebuilt) {
      this.furniture?.dispose();
      this.furniture = createFurniture(next.build, next.selection, this.surfaces);
      this.scene.add(this.furniture.root);
    }
    if (rebuilt || old?.things !== next.things || old?.style !== next.style) {
      this.things?.root.removeFromParent();
      this.things?.dispose();
      this.things = next.things ? createThings(next.build, ROOM_LOOKS[next.style]) : null;
      if (this.things) this.scene.add(this.things.root);
    }
    if (old?.view !== next.view || old.doors !== next.doors) {
      // Open doors stand in front of the inside, so the view turns towards the front.
      this.goal = { ...VIEWS[next.view], ...(next.view === "room" && next.doors === "open" ? { yaw: 0.16 } : null) };
      if (!old || this.still.matches) Object.assign(this, this.goal);
    }
    if (!old || this.still.matches) this.open = next.doors === "open" ? 1 : 0;
    this.frame = frameOf(next.build, next.pad);
    this.restart();
  }

  private light(style: RoomStyle) {
    const { sun, sky, fill } = ROOM_LOOKS[style];
    this.sun.color.set(sun.color);
    this.sun.intensity = sun.intensity;
    this.sky.color.set(sky.color);
    this.sky.intensity = sky.intensity;
    this.fill.color.set(fill.sky);
    this.fill.groundColor.set(fill.ground);
    this.fill.intensity = fill.intensity;
    this.scene.background = new Color(ROOM_LOOKS[style].side);
    this.scene.environmentIntensity = 0.42;
    this.aim(0);
    // What metal, glass and mirrors show: this very room, without the furniture.
    if (this.furniture) this.furniture.root.visible = false;
    if (this.things) this.things.root.visible = false;
    this.room!.behind.visible = true;
    this.scene.environment = null;
    const generator = new PMREMGenerator(this.gl);
    const environment = generator.fromScene(this.scene, 0, 50, 20_000, { size: this.options.lite ? 128 : 256, position: new Vector3(0, 1300, 1500) } as never);
    generator.dispose();
    this.environment?.dispose();
    this.environment = environment as WebGLRenderTarget;
    this.scene.environment = environment.texture;
    this.room!.behind.visible = false;
    if (this.furniture) this.furniture.root.visible = true;
    if (this.things) this.things.root.visible = true;
  }

  /** Light directions of sample `n`. Sample 0 is the middle of both lights. */
  private aim(n: number) {
    const shape = this.shape!;
    const middle = new Vector3((shape.left + shape.right) / 2, 900, 1300);
    const place = (light: DirectionalLight, direction: Vector3, reach: number) => {
      light.target.position.copy(middle);
      light.position.copy(middle).addScaledVector(direction, 7000);
      light.target.updateMatrixWorld();
      light.updateMatrixWorld();
      const camera = light.shadow.camera;
      if (camera.right !== reach) {
        camera.left = camera.bottom = -reach;
        camera.right = camera.top = reach;
        camera.near = 500;
        camera.far = 14_000;
        camera.updateProjectionMatrix();
      }
    };
    const reach = Math.hypot(shape.right - shape.left, 3600) / 2 + 200;
    const sun = SUN.clone();
    const sky = new Vector3(-0.25, 0.62, 0.74);
    if (n > 0) {
      const [a, b, c, d] = [halton(n, 2), halton(n, 3), halton(n, 5), halton(n, 7)];
      const r = SUN_SPREAD * Math.sqrt(a);
      sun.x += r * Math.cos(2 * Math.PI * b);
      sun.y += r * Math.sin(2 * Math.PI * b);
      // Daylight from the open side of the room, more of it from the window.
      const azimuth = (c * 2 - 1) * 1.25 - 0.22;
      const elevation = Math.asin(0.12 + 0.84 * d);
      sky.set(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation));
    }
    place(this.sun, sun.normalize(), reach);
    place(this.sky, sky.normalize(), reach);
  }

  resize(width: number, height: number) {
    if (width === this.width && height === this.height) return;
    this.width = width;
    this.height = height;
    if (width < 2 || height < 2) return;
    this.gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.options.lite ? 1.5 : 2));
    this.gl.setSize(width, height, false);
    const w = this.canvas.width;
    const h = this.canvas.height;
    this.sample?.dispose();
    this.sums?.forEach((t) => t.dispose());
    const options = { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false } as const;
    this.sample = new WebGLRenderTarget(w, h, { ...options, samples: 4 });
    this.sums = [0, 1].map(() => new WebGLRenderTarget(w, h, { ...options, depthBuffer: false })) as [WebGLRenderTarget, WebGLRenderTarget];
    this.restart(true);
  }

  turn(yaw: number, pitch: number) {
    const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
    this.goal.yaw = this.yaw = clamp(this.yaw + yaw, -TURN_LIMIT.yaw, TURN_LIMIT.yaw);
    this.goal.pitch = this.pitch = clamp(this.pitch + pitch, TURN_LIMIT.down, TURN_LIMIT.up);
    this.restart();
  }

  /** Not on screen: draw nothing. */
  sleep(asleep: boolean) {
    this.asleep = asleep;
    this.wake();
  }

  private readonly wake = () => {
    if (!this.asleep && !document.hidden) this.ask();
  };

  private restart(now = false) {
    this.count = 0;
    window.clearTimeout(this.pause);
    delete this.canvas.dataset.settled;
    if (now && this.state && !this.asleep) this.draw();
    this.ask();
  }

  private ask() {
    if (this.request || this.dead || this.asleep || !this.state || this.width < 2) return;
    this.request = requestAnimationFrame(this.tick);
  }

  private readonly tick = (time: number) => {
    this.request = 0;
    const elapsed = time - this.last;
    this.last = time;
    if (this.count > 1 && this.count < 14 && elapsed < 2000) this.cost = this.cost ? this.cost * 0.7 + elapsed * 0.3 : elapsed;
    const moving = this.move(Math.min(0.05, elapsed / 1000));
    if (moving) this.count = 0;
    this.draw();
    // A slow device rests between later rounds, so that taps and typing come first.
    const slow = this.cost > 50;
    const rounds = this.cost > 400 ? 14 : slow ? 36 : 56;
    if (moving || this.count < (slow ? Math.min(14, rounds) : rounds)) this.ask();
    else if (this.count < rounds) this.pause = window.setTimeout(this.wake, this.cost);
    else this.canvas.dataset.settled = "true";
  };

  /** One step towards the wanted view and doors. true while there is still way to go. */
  private move(seconds: number): boolean {
    const step = 1 - Math.exp(-6 * Math.max(seconds, 0.008));
    const towards = (from: number, to: number) => (Math.abs(to - from) < 0.0015 ? to : from + (to - from) * step);
    const open = this.state!.doors === "open" ? 1 : 0;
    const before = this.open + this.yaw + this.pitch;
    this.open = towards(this.open, open);
    this.yaw = towards(this.yaw, this.goal.yaw);
    this.pitch = towards(this.pitch, this.goal.pitch);
    return this.open + this.yaw + this.pitch !== before;
  }

  private draw() {
    const { gl, camera, state } = this;
    if (!state || !this.sample || this.dead) return;
    const furniture = this.furniture!;
    for (const { group, hinge, maxAngle } of furniture.doors) {
      group.visible = state.doors !== "off";
      group.rotation.y = (hinge === "left" ? -1 : 1) * maxAngle * this.open;
    }
    furniture.seams.visible = state.doors !== "off" && this.open < 0.01;
    for (const { group, pull } of furniture.drawers) group.position.z = pull * this.open;

    const reach = this.open * Math.max(0, ...state.build.parts.map((p) => (p.name === "door" ? p.w : 0))) * 0.85;
    const frame = { min: this.frame.min, max: [this.frame.max[0], this.frame.max[1], this.frame.max[2] + reach] as const };
    const { position, target } = fitCamera(frame, { yaw: this.yaw, pitch: this.pitch, fov: FOV, width: this.width, height: this.height, inset: state.inset });
    camera.aspect = this.width / this.height;
    camera.position.set(...position);
    // Never under the floor.
    camera.position.y = Math.max(camera.position.y, 60);
    camera.lookAt(...target);
    camera.updateMatrixWorld();

    const n = this.count;
    camera.clearViewOffset();
    camera.updateProjectionMatrix();
    if (n === 0) {
      const projection = this.projection();
      this.listeners.forEach((listener) => listener(projection));
    }
    // Shifting the picture by parts of a pixel smooths every edge.
    if (n > 0) camera.setViewOffset(this.width, this.height, (halton(n, 11) - 0.5) / gl.getPixelRatio(), (halton(n, 13) - 0.5) / gl.getPixelRatio(), this.width, this.height);
    this.aim(n);
    gl.setRenderTarget(this.sample);
    gl.render(this.scene, camera);
    camera.clearViewOffset();

    let shown = this.sample;
    if (n > 0) {
      const [from, to] = n % 2 ? this.sums : ([this.sums[1], this.sums[0]] as const);
      this.mix.uniforms.now!.value = this.sample.texture;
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
    if (this.onFirst) {
      const ready = this.onFirst;
      this.onFirst = null;
      ready();
    }
  }

  projection(): Projection {
    const { camera, width, height } = this;
    const half = (this.state?.build.spec.width ?? 0) / 2;
    const matrix = camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse);
    const inverse = matrix.clone().invert();
    const eye = camera.position.clone();
    const v = new Vector3();
    return {
      width,
      height,
      toScreen(x, y, z) {
        v.set(x - half, y, z).applyMatrix4(matrix);
        return { x: ((v.x + 1) / 2) * width, y: ((1 - v.y) / 2) * height };
      },
      toPlane(px, py, z) {
        v.set((px / width) * 2 - 1, 1 - (py / height) * 2, 0.5).applyMatrix4(inverse).sub(eye);
        const t = (z - eye.z) / v.z;
        return t > 0 ? { x: eye.x + v.x * t + half, y: eye.y + v.y * t } : null;
      },
    };
  }

  dispose() {
    this.dead = true;
    cancelAnimationFrame(this.request);
    window.clearTimeout(this.pause);
    document.removeEventListener("visibilitychange", this.wake);
    this.room?.dispose();
    this.furniture?.dispose();
    this.things?.dispose();
    this.environment?.dispose();
    this.sample?.dispose();
    this.sums?.forEach((t) => t.dispose());
    this.surfaces.dispose();
    this.mix.dispose();
    this.show.dispose();
    this.quad.geometry.dispose();
    this.sun.dispose();
    this.sky.dispose();
    this.gl.dispose();
  }
}
