"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { ButtonLink } from "@/components/ui";
import { formatMm } from "@/lib/format";
import { t } from "@/lib/i18n";
import { ORDER_PATH } from "@/lib/site";
import type { DimensionLabel } from "../scene/world";
import styles from "./hero.module.css";
import { picturePath, pictures } from "./pictures";
import { StandIn, type StandInProps } from "./StandIn";
import { createStoryState, type StoryState } from "./shots";

const StoryTimeline = dynamic(() => import("./StoryTimeline"), { ssr: false });
const HeroCanvas = dynamic(() => import("../scene/HeroCanvas"), { ssr: false });

const REDUCED = "(prefers-reduced-motion: reduce)";
const subscribeMotion = (notify: () => void) => {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};

function hasWebGL(): boolean {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return gl !== null;
  } catch {
    return false;
  }
}

const onIdle = (run: () => void) => {
  if (!("requestIdleCallback" in window)) return setTimeout(run, 200);
  return requestIdleCallback(run, { timeout: 1500 });
};

/** First signs that the visitor is about to scroll: 3D starts loading at once. */
const SIGNS = ["scroll", "wheel", "touchstart", "pointermove", "pointerdown", "keydown"] as const;
/** Without any sign it starts by itself after this many milliseconds. */
const PATIENCE = 2500;

/** What has been loaded so far; "static" means pictures instead of 3D. */
type Phase = "html" | "timeline" | "canvas" | "static";

export function HeroStory({ sketch }: { sketch: ReactNode }) {
  const section = useRef<HTMLElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const story = useRef<StoryState>(createStoryState());
  const redraw = useRef<(() => void) | null>(null);
  const reduced = useSyncExternalStore(subscribeMotion, () => window.matchMedia(REDUCED).matches, () => null);
  const [phase, setPhase] = useState<Phase>("html");
  const [canvas, setCanvas] = useState<"loading" | "ready" | "lost">("loading");

  useEffect(() => {
    if (reduced !== false) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const load3d = () => {
      clearTimeout(timer);
      if (active) setPhase("canvas");
    };
    const start = () => {
      if (!active) return;
      if (!hasWebGL()) return setPhase("static");
      setPhase((phase) => (phase === "html" ? "timeline" : phase));
      SIGNS.forEach((sign) => window.addEventListener(sign, load3d, { once: true, passive: true }));
      timer = setTimeout(() => onIdle(load3d), window.scrollY > 0 ? 0 : PATIENCE);
    };
    // Text and sketch are already on screen; the rest waits until the page has settled.
    const afterLoad = () => onIdle(start);
    if (document.readyState === "complete") afterLoad();
    else window.addEventListener("load", afterLoad, { once: true });
    return () => {
      active = false;
      clearTimeout(timer);
      window.removeEventListener("load", afterLoad);
      SIGNS.forEach((sign) => window.removeEventListener(sign, load3d));
    };
  }, [reduced]);

  const showLabels = useCallback((items: DimensionLabel[]) => {
    items.forEach(({ mm, x, y, opacity }, i) => {
      const label = labels.current?.children[i];
      if (!(label instanceof HTMLElement)) return;
      label.textContent = formatMm(mm);
      label.style.opacity = String(opacity);
      label.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
    });
  }, []);
  // Someone who starts in the middle sees that scene's picture until 3D is ready.
  const [standIn, setStandIn] = useState<StandInProps | null>(null);
  const showScene = useCallback((scene: number) => {
    const stage = section.current?.firstElementChild;
    if (redraw.current || !stage) return;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    setStandIn(scene === 0 ? null : { scene, width: stage.clientWidth, height: stage.clientHeight, rem });
  }, []);
  const drawable = useCallback((draw: (() => void) | null) => {
    redraw.current = draw;
  }, []);
  const ready = useCallback(() => setCanvas("ready"), []);
  const lost = useCallback(() => setCanvas("lost"), []);

  const moving = reduced === false && (phase === "timeline" || phase === "canvas");
  return (
    <section
      ref={section}
      aria-label={t.hero.storyLabel}
      className={styles.story}
      data-mode={phase === "static" ? "static" : undefined}
      data-canvas={canvas}
      data-stand-in={standIn ? "" : undefined}
    >
      <div className={styles.stage}>
        {sketch}
        {standIn ? <StandIn {...standIn} /> : null}
        <div aria-hidden className={styles.canvas}>
          {moving && phase === "canvas" ? (
            <HeroCanvas story={story} onDrawable={drawable} onLabels={showLabels} onReady={ready} onLost={lost} />
          ) : null}
        </div>
        <div aria-hidden ref={labels} className={styles.labels}>
          <span className={styles.label} />
          <span className={styles.label} />
          <span className={styles.label} />
        </div>
        {t.hero.scenes.map((scene, i) => (
          <SceneCopy key={scene.title} index={i} />
        ))}
      </div>
      {moving ? <StoryTimeline section={section} story={story} redraw={redraw} onScene={showScene} /> : null}
    </section>
  );
}

function SceneCopy({ index }: { index: number }) {
  const scene = t.hero.scenes[index]!;
  const Title = index === 0 ? "h1" : "h2";
  const last = index === t.hero.scenes.length - 1;
  return (
    <div data-copy className={styles.scene}>
      <div className={styles.copy}>
        <Title className={styles.title}>{scene.title}</Title>
        <p className={styles.lead}>{scene.text}</p>
        {index === 0 || last ? (
          <div className={styles.action}>
            <ButtonLink href={ORDER_PATH} className="min-h-13 px-7 text-lg">
              {t.common.order}
            </ButtonLink>
            <p>{last ? t.hero.sofaNote : t.common.onlyWardrobes}</p>
          </div>
        ) : null}
      </div>
      <picture className={styles.picture}>
        <source media="(max-width: 767px)" srcSet={picturePath(index, "phone")} {...pictures.phone.size} />
        <img src={picturePath(index, "desktop")} {...pictures.desktop.size} alt={t.hero.sceneAlt[index]} loading="lazy" decoding="async" />
      </picture>
    </div>
  );
}
