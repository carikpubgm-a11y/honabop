"use client";

import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  NeutralToneMapping,
  PerspectiveCamera,
  Shape,
  ShapeGeometry,
  Vector3,
  type Group,
  type MeshStandardMaterial,
} from "three";
import { Line } from "@react-three/drei";
import type { BuildResult, WardrobeViewerProps } from "@/lib/contracts";
import { formatMm } from "@/lib/format";
import { t } from "@/lib/i18n";
import { PERSON, sectionBounds, type MeshData } from "./geometry";
import { createMaterial, disposeMaterial, type Finish } from "./materials";
import { buildModel, frameBox } from "./model";
import { contactShadow, roomEnvironment } from "./textures";

const MEASURE = "#2b59e0";
const GRAPHITE = "#23262a";
const SELECTED = "#c9785c";
const START_YAW = 0.5;
const OPEN_TURN = 0.36;
const MAX_YAW = 1.25;
const PITCH = 0.09;
const FOV = 26;

type SceneProps = Pick<WardrobeViewerProps, "selection" | "onSelectSection"> & {
  build: BuildResult;
  doorsOpen: boolean;
  selectedSection: number | null;
  showDimensions: boolean;
  showPerson: boolean;
  lite: boolean;
  onLost: () => void;
};

function toGeometry(data: MeshData): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(data.position, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(data.normal, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(data.uv, 2));
  geometry.setAttribute("color", new Float32BufferAttribute(data.color, 3));
  geometry.setAttribute("face", new Float32BufferAttribute(data.face, 4));
  geometry.setIndex(data.index);
  return geometry;
}

/** Materials are created once per finish and freed with the scene. */
function useMaterials(lite: boolean) {
  const cache = useMemo(() => {
    const made = new Map<Finish, MeshStandardMaterial>();
    return {
      get(finish: Finish) {
        let material = made.get(finish);
        if (!material) made.set(finish, (material = createMaterial(finish, lite)));
        return material;
      },
      dispose() {
        made.forEach(disposeMaterial);
        made.clear();
      },
    };
  }, [lite]);
  useEffect(() => () => cache.dispose(), [cache]);
  return cache;
}

function Boards({ finish, data, material, shadows }: { finish: Finish; data: MeshData; material: MeshStandardMaterial; shadows: boolean }) {
  const geometry = useMemo(() => toGeometry(data), [data]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const solid = finish !== "glass-alu";
  return <mesh geometry={geometry} material={material} castShadow={shadows && solid} receiveShadow={shadows && solid} dispose={null} />;
}

function Environment() {
  const texture = useMemo(() => roomEnvironment(), []);
  useEffect(() => () => texture.dispose(), [texture]);
  return <primitive object={texture} attach="environment" />;
}

function Floor({ width, depth }: { width: number; depth: number }) {
  const inner = 0.62;
  const texture = useMemo(() => contactShadow(inner), []);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh position={[width / 2, 1, depth / 2]} rotation-x={-Math.PI / 2} scale={[width / inner, (depth + 160) / inner, 1]} renderOrder={-1}>
      <planeGeometry />
      <meshBasicMaterial map={texture} color="#3a2c22" transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

function Person({ x, z }: { x: number; z: number }) {
  const geometry = useMemo(() => {
    const body = new Shape(PERSON.outline.map(([px, py]) => new Vector3(px, py, 0) as never));
    const head = new Shape().absellipse(0, PERSON.head.y, PERSON.head.rx, PERSON.head.ry, 0, Math.PI * 2);
    return new ShapeGeometry([body, head as Shape], 24);
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} position={[x, 0, z]}>
      <meshBasicMaterial color={GRAPHITE} transparent opacity={0.34} side={DoubleSide} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

interface Dimension {
  from: [number, number, number];
  to: [number, number, number];
  /** Direction of the short end ticks. */
  tick: [number, number, number];
}

/** `right`: the right side of the wardrobe faces the camera. */
function dimensionLines({ spec }: BuildResult, right: boolean): [Dimension, Dimension, Dimension] {
  const { width: W, height: H, depth: D } = spec;
  const depthX = right ? W + 80 : -80;
  const heightX = right ? -80 : W + 80;
  return [
    { from: [0, H + 80, D], to: [W, H + 80, D], tick: [0, 1, 0] },
    { from: [heightX, 0, D], to: [heightX, H, D], tick: [1, 0, 0] },
    { from: [depthX, 4, 0], to: [depthX, 4, D], tick: [1, 0, 0] },
  ];
}

function DimensionLine({ from, to, tick }: Dimension) {
  const points = useMemo(() => {
    const end = (p: number[], k: number) => p.map((v, i) => v + tick[i]! * k) as [number, number, number];
    return [from, to, end(from, -28), end(from, 28), end(to, -28), end(to, 28)];
  }, [from, to, tick]);
  return <Line points={points} segments color={MEASURE} lineWidth={1.75} depthTest={false} renderOrder={4} toneMapped={false} />;
}

type LabelRefs = RefObject<(HTMLSpanElement | null)[]>;

interface WardrobeProps extends Omit<SceneProps, "onLost"> {
  yaw: RefObject<number>;
  labels: LabelRefs;
}

function Wardrobe(props: WardrobeProps) {
  const { build, selection, doorsOpen, selectedSection, onSelectSection, showDimensions, showPerson, lite, yaw, labels } = props;
  const { width: W, height: H, depth: D } = build.spec;
  const invalidate = useThree((s) => s.invalidate);
  const materials = useMaterials(lite);
  const model = useMemo(() => buildModel(build, selection), [build, selection]);
  const bounds = useMemo(() => sectionBounds(build.parts, W), [build.parts, W]);
  const box = useMemo(() => frameBox(build, showDimensions, showPerson), [build, showDimensions, showPerson]);
  const [right, setRight] = useState(true);
  const lines = useMemo(() => dimensionLines(build, right), [build, right]);

  const doorGroups = useRef<(Group | null)[]>([]);
  const drawerGroups = useRef<(Group | null)[]>([]);
  const open = useRef(doorsOpen ? 1 : 0);
  const work = useMemo(() => ({ corner: new Vector3(), side: new Vector3(), up: new Vector3(), back: new Vector3(), target: new Vector3() }), []);

  useEffect(() => invalidate());

  useFrame(({ camera, size }, delta) => {
    if (!(camera instanceof PerspectiveCamera)) return;
    const goal = doorsOpen ? 1 : 0;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const left = goal - open.current;
    open.current = still || Math.abs(left) < 0.002 ? goal : open.current + left * (1 - Math.exp(-5.5 * Math.min(delta, 0.05)));
    if (open.current !== goal) invalidate();

    model.doors.forEach((door, i) => {
      const group = doorGroups.current[i];
      if (group) group.rotation.y = (door.hinge === "left" ? -1 : 1) * door.maxAngle * open.current;
    });
    model.drawers.forEach((drawer, i) => {
      const group = drawerGroups.current[i];
      if (group) group.position.z = drawer.pull * open.current;
    });

    // Move back just enough for every corner to fit, at any angle and aspect ratio.
    // Open doors stand in front of the inside, so the view turns towards the front.
    const angle = yaw.current - OPEN_TURN * open.current;
    if (angle > 0.06 !== right && Math.abs(angle - 0.06) > 0.04) setRight(angle > 0.06);
    const { corner, side, up, back, target } = work;
    back.set(Math.sin(angle) * Math.cos(PITCH), Math.sin(PITCH), Math.cos(angle) * Math.cos(PITCH));
    side.set(Math.cos(angle), 0, -Math.sin(angle));
    up.crossVectors(back, side);
    const doorReach = open.current * Math.max(0, ...model.doors.map((d) => d.width));
    const front = Math.max(box.max[2], D + doorReach * 0.85);
    const tanV = Math.tan((FOV * Math.PI) / 360) * 0.94;
    const tanH = tanV * (size.width / Math.max(1, size.height));
    target.set((box.min[0] + box.max[0]) / 2, (box.min[1] + box.max[1]) / 2, D / 2);
    // The first passes centre the picture, the last one finds the distance.
    let distance = 0;
    for (let pass = 0; pass < 3; pass++) {
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      const reference = distance || 6000;
      distance = 0;
      for (const x of [box.min[0], box.max[0]])
        for (const y of [box.min[1], box.max[1]])
          for (const z of [box.min[2], front]) {
            corner.set(x, y, z).sub(target);
            const cx = corner.dot(side);
            const cy = corner.dot(up);
            const cz = corner.dot(back);
            const near = reference / Math.max(1, reference - cz);
            minX = Math.min(minX, cx * near);
            maxX = Math.max(maxX, cx * near);
            minY = Math.min(minY, cy * near);
            maxY = Math.max(maxY, cy * near);
            distance = Math.max(distance, cz + Math.abs(cx) / tanH, cz + Math.abs(cy) / tanV);
          }
      if (pass < 2) target.addScaledVector(side, (minX + maxX) / 2).addScaledVector(up, (minY + maxY) / 2);
    }
    camera.fov = FOV;
    camera.near = Math.max(50, distance - 5000);
    camera.far = distance + 6000;
    camera.position.copy(target).addScaledVector(back, distance);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    lines.forEach((line, i) => {
      const label = labels.current[i];
      if (!label) return;
      corner.set((line.from[0] + line.to[0]) / 2, (line.from[1] + line.to[1]) / 2, (line.from[2] + line.to[2]) / 2).project(camera);
      // Height and depth labels stand outside the wardrobe, not on top of it.
      const shift = i === 0 ? -0.5 : (i === 1) === right ? -1.05 : 0.05;
      const w = label.offsetWidth;
      const x = Math.min(size.width - w - 4, Math.max(4, ((corner.x + 1) / 2) * size.width + shift * w));
      const y = Math.min(size.height - 14, Math.max(14, ((1 - corner.y) / 2) * size.height));
      label.style.transform = `translate(${x}px, ${y}px) translateY(-50%)`;
      label.style.visibility = "visible";
    });
  });

  const meshes = (group: Partial<Record<Finish, MeshData>>) =>
    (Object.entries(group) as [Finish, MeshData][]).map(([finish, data]) => (
      <Boards key={finish} finish={finish} data={data} material={materials.get(finish)} shadows={!lite} />
    ));

  const pick = (section: number) => (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (event.delta < 8) onSelectSection?.(section);
  };
  const chosen = selectedSection === null ? undefined : bounds[selectedSection];

  return (
    <>
      {meshes(model.fixed)}
      {model.rails.map((rail) => (
        <group key={rail.id} position={[rail.x, rail.y, rail.z]} rotation-z={Math.PI / 2}>
          <mesh material={materials.get("metal-light")} castShadow={!lite} dispose={null}>
            <cylinderGeometry args={[rail.radius, rail.radius, rail.length, 16]} />
          </mesh>
          {[-1, 1].map((end) => (
            <mesh key={end} material={materials.get("metal-light")} position-y={end * (rail.length / 2 - 4)} dispose={null}>
              <cylinderGeometry args={[rail.radius * 1.9, rail.radius * 1.9, 8, 20]} />
            </mesh>
          ))}
        </group>
      ))}
      {model.drawers.map((drawer, i) => (
        <group key={drawer.id} ref={(g) => void (drawerGroups.current[i] = g)}>
          {meshes(drawer.meshes)}
        </group>
      ))}
      {model.doors.map((door, i) => (
        <group key={door.id} ref={(g) => void (doorGroups.current[i] = g)} position={[door.pivot[0], 0, door.pivot[1]]}>
          {meshes(door.meshes)}
        </group>
      ))}
      {onSelectSection
        ? bounds.map(([from, to], i) => (
            <mesh key={i} visible={false} position={[(from + to) / 2, H / 2, D / 2]} onClick={pick(i)}>
              <boxGeometry args={[to - from, H, D]} />
            </mesh>
          ))
        : null}
      {chosen ? (
        <Line
          points={[[chosen[0], 0, D + 4], [chosen[1], 0, D + 4], [chosen[1], H, D + 4], [chosen[0], H, D + 4], [chosen[0], 0, D + 4]]}
          color={SELECTED}
          lineWidth={4}
          depthTest={false}
          renderOrder={5}
          toneMapped={false}
        />
      ) : null}
      {showDimensions ? lines.map((line, i) => <DimensionLine key={i} {...line} />) : null}
      {showPerson ? <Person x={-560} z={D / 2} /> : null}
      <Floor width={W} depth={D} />
    </>
  );
}

function Sun({ build, lite }: { build: BuildResult; lite: boolean }) {
  const { width: W, height: H, depth: D } = build.spec;
  const light = useRef<import("three").DirectionalLight>(null);
  useEffect(() => {
    if (!light.current) return;
    light.current.target.position.set(W / 2, H / 2, D / 2);
    light.current.target.updateMatrixWorld();
    light.current.shadow.camera.updateProjectionMatrix();
  }, [W, H, D]);
  const reach = Math.hypot(W, H) / 2 + 500;
  return (
    <directionalLight
      ref={light}
      position={[W / 2 + 1500, H + 1300, 4200]}
      intensity={1.9}
      color="#fffaf4"
      castShadow={!lite}
      shadow-mapSize={[1536, 1536]}
      shadow-normalBias={9}
      shadow-bias={-0.0004}
      shadow-radius={3}
      shadow-camera-left={-reach}
      shadow-camera-right={reach}
      shadow-camera-top={reach}
      shadow-camera-bottom={-reach}
      shadow-camera-near={500}
      shadow-camera-far={9000}
    />
  );
}

export default function Scene({ onLost, ...props }: SceneProps) {
  const { build, lite, showDimensions } = props;
  const yaw = useRef(START_YAW);
  const redraw = useRef<() => void>(() => {});
  const drag = useRef<{ x: number; id: number; moved: boolean } | null>(null);
  const labels = useRef<(HTMLSpanElement | null)[]>([]);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const { width, height, depth } = build.spec;

  useEffect(() => {
    const element = canvas.current;
    element?.addEventListener("webglcontextlost", onLost);
    return () => element?.removeEventListener("webglcontextlost", onLost);
  });

  const turn = (by: number) => {
    yaw.current = Math.min(MAX_YAW, Math.max(-MAX_YAW, yaw.current + by));
    redraw.current();
  };

  return (
    <div
      className="absolute inset-0 cursor-grab touch-pan-y select-none active:cursor-grabbing"
      onPointerDown={(e) => {
        if (e.button === 0) drag.current = { x: e.clientX, id: e.pointerId, moved: false };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        const by = e.clientX - d.x;
        if (!d.moved && Math.abs(by) < 6) return;
        if (!d.moved) e.currentTarget.setPointerCapture(e.pointerId);
        d.moved = true;
        d.x = e.clientX;
        turn(-by * 0.008);
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
    >
      <Canvas
        aria-hidden
        frameloop="demand"
        dpr={lite ? 1 : [1, 2]}
        shadows={lite ? false : "percentage"}
        gl={{ antialias: true, alpha: true, toneMapping: NeutralToneMapping, toneMappingExposure: 1.02 }}
        camera={{ fov: FOV, position: [0, 0, 8000], near: 50, far: 20000 }}
        style={{ touchAction: "pan-y" }}
        onCreated={(state) => {
          redraw.current = state.invalidate;
          canvas.current = state.gl.domElement;
          state.gl.domElement.addEventListener("webglcontextlost", onLost);
        }}
      >
        <hemisphereLight args={["#ffffff", "#b5aca2", 1]} />
        <Sun build={build} lite={lite} />
        <Environment />
        <Wardrobe {...props} yaw={yaw} labels={labels} />
      </Canvas>
      {showDimensions
        ? [width, height, depth].map((mm, i) => (
            <span
              key={i}
              aria-hidden
              ref={(el) => void (labels.current[i] = el)}
              className="pointer-events-none invisible absolute left-0 top-0 whitespace-nowrap rounded-sm bg-white px-1.5 text-sm font-semibold tabular-nums text-measure"
            >
              {formatMm(mm)}
            </span>
          ))
        : null}
      <div className="absolute left-2 top-2 flex gap-2">
        {([-1, 1] as const).map((way) => (
          <button
            key={way}
            type="button"
            onClick={() => turn(way * 0.3)}
            className="sr-only rounded-md bg-graphite px-4 font-semibold text-paper focus-visible:not-sr-only focus-visible:min-h-11"
          >
            {way === -1 ? t.configurator.viewer.turnLeft : t.configurator.viewer.turnRight}
          </button>
        ))}
      </div>
    </div>
  );
}
