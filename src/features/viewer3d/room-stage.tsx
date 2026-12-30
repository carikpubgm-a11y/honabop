"use client";

import { useEffect, useImperativeHandle, useRef, useState, type ReactNode, type RefObject } from "react";
import type { FurnitureBuild, RoomStyle, TierSelection } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { RoomFlat } from "./room-flat";
import { StageLink } from "./room-link";
import type { Pad } from "./room-shape";
import type { DoorState, Inset, Projection, RoomView } from "./room-render";

export type { DoorState, Inset, Projection, RoomView } from "./room-render";

/** What an overlay may ask of the stage, in 3D and in the flat drawing alike. */
export interface StageHandle {
  subscribe(listener: (projection: Projection) => void): () => void;
  turn(yaw: number, pitch: number): void;
}

export interface RoomStageProps {
  build: FurnitureBuild;
  selection: TierSelection;
  style?: RoomStyle;
  /** "off": taken away, to see and change the inside. */
  doors?: DoorState;
  /** "front": straight from the front, for changing and measuring. */
  view?: RoomView;
  /** Clothes, boxes and books inside. */
  things?: boolean;
  /** Fewer pixels and smaller shadows, for weak phones. */
  lite?: boolean;
  pad?: Pad;
  /** Edges of the stage that something else covers, px. */
  inset?: Inset;
  /** Turning by hand. */
  turnable?: boolean;
  /** Something else is shown in its place: it keeps its room and draws nothing. */
  covered?: boolean;
  handleRef?: RefObject<StageHandle | null>;
  /** What is drawn, for screen readers. */
  label: string;
  onMode?: (mode: "3d" | "flat") => void;
  className?: string;
  /** Lies over the picture. */
  children?: ReactNode;
}

const NO_PAD = { x: 260, top: 190, bottom: 230 };
const NO_INSET: Inset = { top: 0, right: 0, bottom: 0, left: 0 };
type Renderer = import("./room-render").RoomRenderer;

/**
 * Furniture in a room, at its real size. A flat drawing from the same parts is
 * there at once and stays when there is no WebGL. Fills its parent.
 */
export function RoomStage({
  build,
  selection,
  style = "light",
  doors = "closed",
  view = "room",
  things = true,
  lite = false,
  pad = NO_PAD,
  inset = NO_INSET,
  turnable = true,
  covered = false,
  handleRef,
  label,
  onMode,
  className,
  children,
}: RoomStageProps) {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<Renderer | null>(null);
  const flat = useRef<StageHandle | null>(null);
  const [link] = useState(() => new StageLink());
  const [mode, setMode] = useState<"loading" | "3d" | "flat">("loading");
  const drag = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);
  const state = { build, selection, style, doors, view, things, pad, inset };
  const latest = useRef(state);
  const report = useRef(onMode);
  const sight = useRef({ covered, away: false });
  useEffect(() => {
    latest.current = state;
    report.current = onMode;
    sight.current.covered = covered;
  });

  useEffect(() => {
    const element = canvas.current;
    const box = host.current;
    if (!element || !box) return;
    let alive = true;
    let stop = () => {};
    const lost = (event?: Event) => {
      event?.preventDefault();
      if (!alive) return;
      stop();
      setMode("flat");
      report.current?.("flat");
    };
    void import("./room-render")
      .then(({ RoomRenderer }) => {
        if (!alive) return;
        const made = new RoomRenderer(element, {
          lite,
          onReady: () => {
            if (!alive) return;
            // Here and not after `mode`, which stays "3d" when one renderer replaces another.
            link.connect(made);
            setMode("3d");
            report.current?.("3d");
          },
        });
        renderer.current = made;
        const sizes = new ResizeObserver(() => made.resize(box.clientWidth, box.clientHeight));
        const seen = new IntersectionObserver(([entry]) => {
          sight.current.away = !entry?.isIntersecting;
          made.sleep(sight.current.away || sight.current.covered);
        });
        stop = () => {
          stop = () => {};
          sizes.disconnect();
          seen.disconnect();
          element.removeEventListener("webglcontextlost", lost);
          renderer.current = null;
          link.connect(null);
          made.dispose();
        };
        element.addEventListener("webglcontextlost", lost);
        made.set(latest.current);
        made.resize(box.clientWidth, box.clientHeight);
        sizes.observe(box);
        seen.observe(box);
      })
      .catch(() => lost());
    return () => {
      alive = false;
      stop();
    };
  }, [lite, link]);

  // The picture follows every change at once, or all of them together when it is seen again.
  useEffect(() => {
    if (!covered) renderer.current?.set({ build, selection, style, doors, view, things, pad, inset });
    renderer.current?.sleep(sight.current.away || covered);
  }, [covered, build, selection, style, doors, view, things, pad, inset]);

  // Overlays talk to whichever of the two pictures is on.
  useEffect(() => {
    if (mode !== "3d") link.connect(flat.current);
  }, [mode, link]);
  useImperativeHandle(
    handleRef,
    () => ({ turn: (yaw, pitch) => renderer.current?.turn(yaw, pitch), subscribe: (listener) => link.subscribe(listener) }),
    [link],
  );

  const can3d = mode === "3d" && turnable;
  return (
    <div ref={host} role="group" aria-label={label} data-mode={mode} className={cx("relative overflow-hidden", covered && "invisible", className)}>
      {mode === "3d" ? null : <RoomFlat ref={flat} {...state} />}
      <canvas
        ref={canvas}
        aria-hidden
        className={cx("absolute inset-0 h-full w-full select-none", mode !== "3d" && "invisible", can3d && "cursor-grab touch-none active:cursor-grabbing")}
        onPointerDown={(e) => {
          if (can3d && e.button === 0) drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId) return;
          const [dx, dy] = [e.clientX - d.x, e.clientY - d.y];
          if (!d.moved && Math.hypot(dx, dy) < 5) return;
          if (!d.moved) e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { id: d.id, x: e.clientX, y: e.clientY, moved: true };
          renderer.current?.turn(-dx * 0.005, dy * 0.003);
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      />
      {children}
    </div>
  );
}
