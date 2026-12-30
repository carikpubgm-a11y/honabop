"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { FurnitureBuild, TierSelection } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { drawings, mm } from "@/lib/drawing";
import { numberParts } from "@/lib/engine";
import { explode } from "@/lib/explode";
import { t as words } from "@/lib/i18n";
import type { Label } from "./labels";
import type { KitchenRow } from "./rows";
import type { Inset, Look, World } from "./world";

const text = words.explode;

export interface ExplodeStageProps {
  build: FurnitureBuild;
  selection: TierSelection;
  /** 0 assembled, 1 fully apart. */
  t: number;
  /** Part number, or null. */
  selected: number | null;
  onSelect: (no: number | null) => void;
  /** Numbers over the picture. "hardware": letters of the fasteners instead. */
  labels?: boolean | "hardware";
  /** Key of a kind of fastener to light up. */
  hardware?: string | null;
  onHardware?: (key: string | null) => void;
  /** 1-based step of the assembly: `t` then moves only the pieces of this step. */
  step?: number | null;
  /** The 3D picture, or the drawing in its place, can be seen. */
  onReady?: () => void;
  /** Room for words over the picture, px. */
  inset?: Partial<Inset>;
  /** More buttons beside those that zoom. With them the row lies in the lower corner of a phone. */
  tools?: ReactNode;
  /** Only the lower or the upper cabinets of a kitchen: on a small phone both together are too small to read. */
  row?: KitchenRow | null;
  /** false: only fingers zoom, the picture has no room for the buttons. */
  zoomButtons?: boolean;
  className?: string;
}

/** Numbers that fit between fingers on a phone. Closer up there is room for more. */
const FEW = 16;
/** More than this hides a kitchen behind its own numbers. The rest come closer up or when they are chosen. */
export const MANY = 32;
/** Name and size of the furniture, over the picture in the upper left corner. */
const WORDS = { w: 236, h: 160 };
/** Thin edges of far boards break into dashes at one point per pixel, so a computer always draws two. */
const ratio = () => (isLite() ? Math.min(window.devicePixelRatio || 1, 1.75) : 2);
/** Phones and small computers get a lighter picture: no blur, simpler screws. */
const isLite = () => ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 4 || window.matchMedia("(pointer: coarse) and (max-width: 1023px)").matches;

/** The furniture in the air: turned with a finger, every piece can be touched. */
export function ExplodeStage(props: ExplodeStageProps) {
  const { build, t, selected, onSelect, labels = true, hardware = null, onHardware, step = null, inset, row = null, zoomButtons = true, className } = props;
  const { top = 24, right = 24, bottom = 24, left = 24 } = inset ?? {};
  // By value: a parent may make a new object on every render.
  const { tier, variant } = props.selection;
  const selection = useMemo(() => ({ tier, variant }), [tier, variant]);
  const plan = useMemo(() => explode(build), [build]);
  const parts = useMemo(() => numberParts(build, selection), [build, selection]);
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const buttons = useRef<HTMLDivElement>(null);
  const world = useRef<World | null>(null);
  const eye = useRef<Look | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "flat">("loading");
  const [bubbles, setBubbles] = useState<Label[]>([]);
  const [ways, setWays] = useState<[number, number, number, number][]>([]);
  const [height, setHeight] = useState<ReturnType<World["height"]>>(null);
  const [turned, setTurned] = useState(false);
  const mode: "parts" | "hardware" = labels === "hardware" ? "hardware" : "parts";

  // The newest props for code that runs outside of React.
  const now = useRef({ t, selected, hardware, step, row, labels, mode, inset: { top, right, bottom, left } });
  const frame = useRef(0);
  const lastFrame = useRef(0);
  const slow = useRef(0);
  const coarse = useRef(false);
  const rest = useRef<ReturnType<typeof setTimeout>>(undefined);

  const label = useCallback(async () => {
    const w = world.current;
    const element = root.current;
    if (!w || !element) return;
    const { labels: on, mode: kind, selected: no, hardware: key, step: at, inset: free } = now.current;
    setWays(at === null ? [] : w.ways());
    setHeight(w.height());
    if (!on) return setBubbles([]);
    const nearer = w.zoom();
    const { labelsFor } = await import("./labels");
    if (world.current !== w) return;
    const { clientWidth: width, clientHeight: height } = element;
    const few = Math.round((width < 640 ? FEW : MANY) * (eye.current?.zoom ?? 1) * nearer);
    const fresh = new Set(at === null ? [] : plan.steps[at - 1]?.partIds);
    const rows = at === null ? parts : parts.map((row) => ({ ...row, partIds: row.partIds.filter((id) => fresh.has(id)) })).filter((row) => row.partIds.length > 0);
    // On a phone the words lie on a dark band that no number may touch.
    const top = width < 640 ? free.top + 6 : free.top * 0.92;
    const area = { x: 6, y: top, w: width - 6 - Math.max(6, free.right - 4), h: height - top - free.bottom - 6 };
    const [box, own] = [buttons.current?.getBoundingClientRect(), element.getBoundingClientRect()];
    const avoid = [...(box ? [{ x: box.x - own.x, y: box.y - own.y, w: box.width, h: box.height }] : []), ...(width < 640 ? [] : [{ x: 0, y: 0, ...WORDS }])];
    const extra = at === null ? [] : (plan.steps[at - 1]?.hardware ?? []).map(({ key: name, placeIds }) => ({ key: name, placeIds }));
    setBubbles(labelsFor(w, { build, parts: rows, extra, mode: kind, step: at !== null, chosen: kind === "hardware" ? key : no, few: at === null ? few : 40, area, avoid }));
  }, [build, parts, plan]);

  const again = useRef(() => {});
  /** One picture at the next frame, however often it is asked for. */
  const redraw = useCallback(() => {
    clearTimeout(rest.current);
    rest.current = setTimeout(() => {
      root.current?.removeAttribute("data-moving");
      void label();
    }, 140);
    if (frame.current) return;
    root.current?.setAttribute("data-moving", "");
    frame.current = requestAnimationFrame((time) => {
      frame.current = 0;
      // Six slow frames in a row: this computer has no real graphics card, so it draws fewer points from now on.
      const gap = time - lastFrame.current;
      lastFrame.current = time;
      slow.current = gap > 55 && gap < 1000 ? slow.current + 1 : 0;
      if (slow.current === 6 && coarse.current === false && root.current) {
        coarse.current = true;
        world.current?.resize(root.current.clientWidth, root.current.clientHeight, 1, now.current.inset);
      }
      const { t: share, selected: no, hardware: key, step: at, row: own, mode: kind } = now.current;
      if (!world.current || !eye.current || !root.current) return;
      const phone = root.current.clientWidth < 640;
      const most = at !== null ? (phone ? 2.2 : 1.45) : phone && (no !== null || key !== null) ? 1.9 : 1;
      const since = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? Infinity : Math.min(gap, 60);
      if (world.current.draw({ t: share, selected: no, hardware: key, step: at, fasteners: kind === "hardware", row: at === null ? own : null }, eye.current, { most, since, ...(!phone && { words: WORDS }) })) again.current();
    });
  }, [label]);
  useEffect(() => void (again.current = redraw), [redraw]);

  useEffect(() => {
    now.current = { t, selected, hardware, step, row, labels, mode, inset: { top, right, bottom, left } };
    redraw();
  }, [t, selected, hardware, step, row, labels, mode, top, right, bottom, left, redraw]);

  useEffect(() => {
    const element = root.current;
    const surface = canvas.current;
    if (!element || !surface) return;
    let alive = true;
    let made: World | null = null;
    const watch = new ResizeObserver(() => fit());
    const fit = () => {
      if (!made) return;
      made.resize(element.clientWidth, element.clientHeight, coarse.current ? 1 : ratio(), now.current.inset);
      redraw();
    };
    const lost = () => alive && setStatus("flat");
    surface.addEventListener("webglcontextlost", lost);
    void import("./world")
      .then(({ createWorld, START }) => {
        if (!alive) return;
        eye.current ??= { ...START, pan: [0, 0] };
        made = createWorld(surface, build, selection, plan, { lite: isLite(), onChange: redraw });
        world.current = made;
        fit();
        watch.observe(element);
        element.dataset.counts = JSON.stringify(made.counts());
        if (process.env.NODE_ENV !== "production" || location.search.includes("info")) Object.assign(window, { __explode: made });
        setStatus("ready");
      })
      .catch(lost);
    return () => {
      alive = false;
      watch.disconnect();
      surface.removeEventListener("webglcontextlost", lost);
      cancelAnimationFrame(frame.current);
      frame.current = 0;
      clearTimeout(rest.current);
      world.current = null;
      made?.dispose();
    };
  }, [build, selection, plan, redraw]);

  useEffect(() => {
    const element = root.current;
    if (!element || !world.current) return;
    world.current.resize(element.clientWidth, element.clientHeight, coarse.current ? 1 : ratio(), { top, right, bottom, left });
    redraw();
  }, [top, right, bottom, left, redraw]);

  const change = useCallback(
    (by: { yaw?: number; pitch?: number; zoom?: number; pan?: [number, number] }) => {
      const own = eye.current;
      if (!own) return;
      own.yaw = Math.min(1.45, Math.max(-1.45, own.yaw + (by.yaw ?? 0)));
      own.pitch = Math.min(1.1, Math.max(-0.12, own.pitch + (by.pitch ?? 0)));
      own.zoom = Math.min(6, Math.max(1, own.zoom * (by.zoom ?? 1)));
      const far = (own.zoom * (world.current?.zoom() ?? 1) - 1) / 2;
      const free = (value: number) => Math.min(far, Math.max(-far, value));
      own.pan = [free(own.pan[0] + (by.pan?.[0] ?? 0)), free(own.pan[1] + (by.pan?.[1] ?? 0))];
      setTurned(true);
      redraw();
    },
    [redraw],
  );
  const reset = async () => {
    const { START } = await import("./world");
    eye.current = { ...START, pan: [0, 0] };
    setTurned(false);
    redraw();
  };

  /* One finger turns, two fingers zoom and move. */
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(false);
  const down = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.current.size === 1) moved.current = false;
  };
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    const own = fingers.current.get(e.pointerId);
    if (!own) return;
    const [dx, dy] = [e.clientX - own.x, e.clientY - own.y];
    if (!moved.current && Math.hypot(dx, dy) < 6) return;
    if (!moved.current) {
      moved.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    const { clientWidth: w, clientHeight: h } = e.currentTarget;
    const other = [...fingers.current].find(([id]) => id !== e.pointerId)?.[1];
    if (other) {
      const before = Math.hypot(own.x - other.x, own.y - other.y);
      const after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
      change({ zoom: after / Math.max(1, before), pan: [dx / 2 / w, dy / 2 / h] });
    } else change({ yaw: -dx * 0.007, ...(e.pointerType === "touch" ? {} : { pitch: dy * 0.005 }) });
    own.x = e.clientX;
    own.y = e.clientY;
  };
  const up = (e: React.PointerEvent) => fingers.current.delete(e.pointerId);
  const click = (e: React.MouseEvent<HTMLDivElement>) => {
    if (moved.current || !world.current) return;
    const box = e.currentTarget.getBoundingClientRect();
    const hit = world.current.pick(e.clientX - box.left, e.clientY - box.top);
    if (hit && "key" in hit) (onHardware ?? (() => {}))(hit.key === hardware ? null : hit.key);
    else onSelect(hit && hit.no !== selected ? hit.no : null);
  };

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    // Pinch on a touchpad arrives as a wheel with ctrl; a plain wheel scrolls the page.
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      change({ zoom: Math.exp(-e.deltaY * 0.01) });
    };
    element.addEventListener("wheel", wheel, { passive: false });
    return () => element.removeEventListener("wheel", wheel);
  }, [change]);

  const ready = useRef(props.onReady);
  useEffect(() => void (ready.current = props.onReady), [props.onReady]);
  useEffect(() => {
    if (status !== "loading") ready.current?.();
  }, [status]);

  const chosen = mode === "hardware" ? hardware : selected === null ? null : String(selected);

  if (status === "flat") return <FlatStage {...props} parts={parts} plan={plan} />;
  return (
    <div
      ref={root}
      data-stage={status}
      className={cx("group/stage ember-stage relative touch-pan-y select-none overflow-hidden", className)}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onClick={click}
    >
      <canvas ref={canvas} role="img" aria-label={text.stage(build.parts.length)} className="absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing" />
      <div className="pointer-events-none absolute inset-0 transition-opacity duration-150 group-data-moving/stage:opacity-0" aria-hidden>
        <svg className="absolute inset-0 h-full w-full" fill="none">
          {ways.map(([x1, y1, x2, y2], i) => (
            <path key={i} d={`M${x1} ${y1}L${x2} ${y2}`} strokeWidth="1.5" strokeDasharray="5 4" className={height ? "stroke-measure" : "stroke-paper"} />
          ))}
          {height ? <path d={`M${height.from}L${height.to}M${height.from[0] - 7} ${height.from[1]}h14M${height.to[0] - 7} ${height.to[1]}h14`} strokeWidth="2" className="stroke-measure" /> : null}
          {bubbles.map(({ key, x, y, target, behind, hardware: item }) =>
            target ? (
              <g key={key} className={cx("transition-opacity", chosen !== null && key !== chosen && "opacity-45")}>
                <path d={`M${x} ${y}L${end(x, y, target, item ? 7 : 0)}`} strokeWidth="4" className="stroke-paper" />
                <circle cx={target.x} cy={target.y} r={item ? 7 : 4.5} strokeWidth="4" className={item ? "stroke-paper" : "fill-paper"} />
                <path d={`M${x} ${y}L${end(x, y, target, item ? 7 : 0)}`} strokeWidth="1.5" className="stroke-measure" />
                <circle cx={target.x} cy={target.y} r={item ? 7 : 3} strokeWidth="1.5" {...(behind && { strokeDasharray: "3 2.5" })} className={item ? "stroke-measure" : "fill-measure"} />
              </g>
            ) : null,
          )}
        </svg>
        {height ? (
          <span data-height="" style={{ left: `min(${(height.from[0] + height.to[0]) / 2}px, 100% - 3rem)`, top: (height.from[1] + height.to[1]) / 2 }} className="display absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-sm bg-paper px-1.5 py-0.5 text-[1.125rem] leading-none text-measure">
            {`${mm(height.mm)} mm`}
          </span>
        ) : null}
        {bubbles.map(({ key, text: name, no, hardware: item, x, y, radius }) => (
          <button
            key={key}
            type="button"
            tabIndex={-1}
            data-label={name}
            onClick={(e) => {
              e.stopPropagation();
              if (no !== undefined) onSelect(no === selected ? null : no);
              else onHardware?.(item === hardware ? null : item!);
            }}
            style={{ left: x, top: y, width: radius * 2, height: radius * 2, fontSize: `${radius * (key === chosen ? 1.26 : 1.28)}px` }}
            className={cx(
              "display pointer-events-auto absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2",
              "transition-opacity after:absolute after:-inset-2",
                            // Quiet, not see-through: the line behind must not strike the number out.
              chosen !== null && key !== chosen ? "border-paper/60 bg-[color-mix(in_oklab,var(--color-measure)_35%,#75605a)] text-white hover:bg-measure" : key === chosen ? "border-paper bg-measure text-white" : item ? "border-measure bg-paper text-measure" : "border-paper bg-measure text-white",
            )}
          >
            {name}
          </button>
        ))}
      </div>
      <div
        ref={buttons}
        style={{ "--tools": `${bottom}px` } as React.CSSProperties}
        className={cx("absolute flex gap-1.5 lg:right-3 lg:top-1/2 lg:-translate-y-1/2 lg:flex-col", props.tools === undefined ? "max-lg:right-2 max-lg:top-1/2 max-lg:-translate-y-1/2 max-lg:flex-col" : "max-lg:bottom-(--tools) max-lg:right-3")}
        onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}
      >
        {zoomButtons ? (
          <>
            <ViewButton name={text.zoomIn} path="M4 9h10M9 4v10" onClick={() => change({ zoom: 1.35 })} />
            <ViewButton name={text.zoomOut} path="M4 9h10" onClick={() => change({ zoom: 1 / 1.35 })} />
          </>
        ) : null}
        <ViewButton wide name={text.turnLeft} path="M11 4 6 9l5 5" onClick={() => change({ yaw: -0.3 })} />
        <ViewButton wide name={text.turnRight} path="M7 4l5 5-5 5" onClick={() => change({ yaw: 0.3 })} />
        {props.tools}
        {turned ? <ViewButton name={text.resetView} path="M4 9a5 5 0 1 1 2 4M4 14V9h5" onClick={() => void reset()} /> : null}
      </div>
    </div>
  );
}

/** A screw stays visible inside its ring, so the line stops at the ring. */
function end(x: number, y: number, target: { x: number; y: number }, ring: number) {
  const k = 1 - ring / Math.max(1, Math.hypot(target.x - x, target.y - y));
  return `${x + (target.x - x) * k} ${y + (target.y - y) * k}`;
}

/** `wide`: a finger does the same on a phone, where the picture needs the room. */
export function ViewButton({ name, path, wide, light, onClick }: { name: string; path: string; wide?: boolean; light?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={name}
      title={name}
      onClick={onClick}
      className={cx("flex size-11 items-center justify-center rounded-md text-paper focus-visible:outline-paper", light ? "bg-paper/18 hover:bg-paper/28" : "bg-ember-night/45 hover:bg-ember-night/75", wide && "max-lg:hidden")}
    >
      <svg viewBox="0 0 18 18" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <path d={path} />
      </svg>
    </button>
  );
}

/** Without WebGL: the exact drawing, with the same numbers to touch. */
function FlatStage({ build, selection, t, selected, onSelect, parts, plan, className }: ExplodeStageProps & { parts: ReturnType<typeof numberParts>; plan: ReturnType<typeof explode> }) {
  const share = Math.round(t * 20) / 20;
  const svg = useMemo(
    () => drawings.exploded({ build, selection, parts, plan }, { t: share, ...(selected !== null && { highlight: selected }) }).svg,
    [build, selection, parts, plan, share, selected],
  );
  return (
    <div
      data-stage="flat"
      className={cx("ember-stage relative flex items-center justify-center overflow-hidden p-4 [&_svg]:h-full [&_svg]:max-h-full [&_svg]:w-full", className)}
      onClick={(e) => {
        const no = Number((e.target as Element).closest("[data-no]")?.getAttribute("data-no"));
        onSelect(no && no !== selected ? no : null);
      }}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
