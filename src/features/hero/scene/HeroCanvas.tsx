"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef, type RefObject } from "react";
import { NeutralToneMapping, type PerspectiveCamera } from "three";
import type { StoryState } from "../story/shots";
import { PAPER } from "./palette";
import { prepareScene } from "./prepare";
import { createWorld, type DimensionLabel, type World } from "./world";

export interface HeroCanvasProps {
  story: RefObject<StoryState>;
  /** Hands over the function that the timeline calls after every scroll step, null when it is gone. */
  onDrawable: (draw: (() => void) | null) => void;
  onLabels: (labels: DimensionLabel[]) => void;
  onReady: () => void;
  onLost: () => void;
}

const isPhone = () => Math.min(window.innerWidth, window.innerHeight) < 600;
const isBlockout = () => new URLSearchParams(window.location.search).get("hero") === "blockout";

/** Gives the main thread back to scrolling and input between two pieces of work. */
const pause = (idle: boolean) =>
  new Promise<void>((resolve) => {
    if (idle && "requestIdleCallback" in window) requestIdleCallback(() => resolve(), { timeout: 1000 });
    else setTimeout(resolve, 0);
  });

export default function HeroCanvas(props: HeroCanvasProps) {
  const phone = isPhone();
  return (
    <Canvas
      frameloop="demand"
      shadows="percentage"
      dpr={[1, phone ? 1.5 : 2]}
      camera={{ manual: true }}
      gl={{ antialias: true, toneMapping: NeutralToneMapping, powerPreference: "high-performance" }}
      style={{ pointerEvents: "none" }}
      resize={{ scroll: false }}
    >
      <HeroWorld {...props} phone={phone} blockout={isBlockout()} />
    </Canvas>
  );
}

function HeroWorld({ story, onDrawable, onLabels, onReady, onLost, phone, blockout }: HeroCanvasProps & { phone: boolean; blockout: boolean }) {
  const get = useThree((s) => s.get);
  const world = useRef<World | null>(null);
  /** Nothing is drawn before the first frame can be complete. */
  const open = useRef(false);
  const announced = useRef(false);

  useEffect(() => {
    const { gl, scene, invalidate } = get();
    const canvas = gl.domElement;
    let active = true;
    let onScreen = true;

    gl.shadowMap.autoUpdate = false;
    // Opaque paper from the first frame: the lines darken what is behind them, and the SVG sketch must not shine through.
    gl.setClearColor(PAPER, 1);

    const draw = () => {
      if (onScreen && !document.hidden) invalidate();
    };
    const lost = () => {
      announced.current = false;
      onLost();
    };
    const restored = () => {
      world.current?.forgetShadow();
      draw();
    };
    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry?.isIntersecting ?? true;
      draw();
    });

    const soon = () => pause(false).then(() => active);
    const whenIdle = () => pause(true).then(() => active);
    const load = async () => {
      const data = await prepareScene(blockout, phone);
      if (!(await soon())) return;
      const next = createWorld(data, { blockout, phone });
      const camera = get().camera as PerspectiveCamera;
      for (const part of next.sketchParts) {
        await gl.compileAsync(part, camera, scene);
        if (!(await soon())) return next.dispose();
      }
      world.current = next;
      scene.add(next.root);
      // Someone who has scrolled past the sketch needs the fabric at once.
      if (story.current.reveal > 0) await next.prepareDressed(gl, camera, scene, soon);
      if (!active) return;
      onDrawable(draw);
      open.current = true;
      draw();
      await next.prepareDressed(gl, camera, scene, whenIdle);
    };
    load().catch((error: unknown) => {
      console.error(error);
      if (active) onLost();
    });

    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", restored);
    document.addEventListener("visibilitychange", draw);
    observer.observe(canvas);
    return () => {
      active = false;
      open.current = false;
      onDrawable(null);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
      document.removeEventListener("visibilitychange", draw);
      observer.disconnect();
      if (world.current) {
        scene.remove(world.current.root);
        world.current.dispose();
        world.current = null;
      }
    };
  }, [get, story, onDrawable, onLost, phone, blockout]);

  useFrame(({ camera, size, gl }) => {
    if (!world.current || !open.current || gl.getContext().isContextLost()) return;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    onLabels(world.current.update(story.current, gl, camera as PerspectiveCamera, size.width, size.height, rem));
    if (!announced.current) {
      announced.current = true;
      onReady();
    }
  });
  return null;
}
