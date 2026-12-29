"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef, type RefObject } from "react";
import { NeutralToneMapping, type PerspectiveCamera } from "three";
import { loadHeroModel } from "../model/load-model";
import type { StoryState } from "../story/shots";
import { createWorld, type DimensionLabel, type World } from "./world";

export interface HeroCanvasProps {
  story: RefObject<StoryState>;
  /** Set here, called by the timeline after every scroll step. */
  redraw: RefObject<(() => void) | null>;
  onLabels: (labels: DimensionLabel[]) => void;
  onReady: () => void;
  onLost: () => void;
}

const isPhone = () => Math.min(window.innerWidth, window.innerHeight) < 600;
const isBlockout = () => new URLSearchParams(window.location.search).get("hero") === "blockout";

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

function HeroWorld({ story, redraw, onLabels, onReady, onLost, phone, blockout }: HeroCanvasProps & { phone: boolean; blockout: boolean }) {
  const get = useThree((s) => s.get);
  const world = useRef<World | null>(null);
  const announced = useRef(false);

  useEffect(() => {
    const { gl, scene, invalidate } = get();
    const canvas = gl.domElement;
    let active = true;
    let onScreen = true;

    // The light and the sofa never move, only the camera does: one shadow pass is enough.
    gl.shadowMap.autoUpdate = false;

    const draw = () => {
      if (onScreen && !document.hidden) invalidate();
    };
    const lost = () => {
      announced.current = false;
      onLost();
    };
    const restored = () => {
      gl.shadowMap.needsUpdate = true;
      draw();
    };
    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry?.isIntersecting ?? true;
      draw();
    });

    loadHeroModel(blockout ? { blockout, inner: 2, corner: 0, tube: 3 } : { blockout, inner: phone ? 8 : 14, corner: phone ? 4 : 6, tube: phone ? 5 : 8 }, phone)
      .then((model) => {
        if (!active) {
          model.fabric.dispose();
          model.legs.dispose();
          return;
        }
        world.current = createWorld(model, { blockout, phone });
        scene.add(world.current.root);
        gl.shadowMap.needsUpdate = true;
        redraw.current = draw;
        draw();
      })
      .catch((error: unknown) => {
        console.error(error);
        if (active) onLost();
      });

    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", restored);
    document.addEventListener("visibilitychange", draw);
    observer.observe(canvas);
    return () => {
      active = false;
      redraw.current = null;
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
  }, [get, redraw, onLost, phone, blockout]);

  useFrame(({ camera, size, gl }) => {
    if (!world.current || gl.getContext().isContextLost()) return;
    onLabels(world.current.update(story.current, camera as PerspectiveCamera, size.width, size.height));
    if (!announced.current) {
      announced.current = true;
      onReady();
    }
  });
  return null;
}
