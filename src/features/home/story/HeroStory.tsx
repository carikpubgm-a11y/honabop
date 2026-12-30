"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cx } from "@/lib/cx";
import { t } from "@/lib/i18n";
import { FRAME, type Shape } from "./camera";
import { anchorOf, STILLS, TALL } from "./files";
import { Player } from "./player";
import { StoryPicture } from "./StoryPicture";
import { REST_POINTS, storyAt } from "./timeline";
import s from "./story.module.css";

const text = t.hero;
/** Milliseconds in which the picture catches up with two thirds of the way to the finger. */
const EASE = 95;
/** Share of the story per second: a jump is still seen as a movement. */
const FASTEST = 0.7;

interface HeroStoryProps {
  /** Words of the four scenes. */
  copies: readonly [ReactNode, ReactNode, ReactNode, ReactNode];
  /** Sizes beside the pieces of the third scene. */
  labels: ReactNode;
  /** Width and height of the wardrobe in the first scene. */
  sizes: ReactNode;
  /** The kinds of furniture as links, at the foot of the first screen. */
  kinds: ReactNode;
}

/**
 * The wardrobe comes apart and goes together with the scroll. Frames are
 * fetched at the first movement; until then, without JavaScript, with reduced
 * motion or saved data, the four scenes are four pictures.
 */
export function HeroStory({ copies, labels, sizes, kinds }: HeroStoryProps) {
  const root = useRef<HTMLElement>(null);
  const [mode, setMode] = useState<"moving" | "static">("moving");

  useEffect(() => {
    const section = root.current!;
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const saving = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    const settle = () => setMode(calm.matches || saving || typeof createImageBitmap === "undefined" ? "static" : "moving");
    settle();
    calm.addEventListener("change", settle);
    return () => {
      calm.removeEventListener("change", settle);
      section.removeAttribute("data-canvas");
    };
  }, []);

  useEffect(() => {
    if (mode === "static") return;
    const section = root.current!;
    const canvas = section.querySelector("canvas")!;
    const stage = canvas.parentElement!;
    const strip = section.querySelector<HTMLElement>("[data-kinds]");
    const words = [...section.querySelectorAll<HTMLElement>("[data-copy]")];
    const marks = section.querySelector<HTMLElement>("[data-labels]");
    const measures = section.querySelector<HTMLElement>("[data-sizes]");
    const skip = section.querySelector<HTMLElement>("[data-skip]");
    const upright = matchMedia(TALL);
    let player: Player | null = null;
    let current = -1;
    let frame = 0;
    let last = 0;

    const target = () => {
      const { top, height } = section.getBoundingClientRect();
      return Math.min(1, Math.max(0, -top / Math.max(1, height - stage.clientHeight)));
    };
    const show = (p: number) => {
      const state = storyAt(p);
      words.forEach((copy, i) => {
        copy.style.opacity = String(state.copies[i]);
        copy.dataset.on = String(state.copies[i]! > 0.5);
      });
      if (marks) marks.style.opacity = String(state.labels);
      if (measures) measures.style.opacity = String(state.copies[0]);
      if (strip) {
        strip.style.opacity = String(state.copies[0]);
        strip.dataset.on = String(state.copies[0]! > 0.5);
      }
      section.dataset.first = String(state.copies[0] > 0);
      if (skip) skip.dataset.on = String(state.copies[1] + state.copies[2] > 0.5);
      player?.show(state);
    };
    const step = (now: number) => {
      const goal = target();
      const passed = Math.min(100, now - last);
      last = now;
      const way = (goal - current) * (1 - Math.exp(-passed / EASE));
      const most = (FASTEST * passed) / 1000;
      current += Math.min(most, Math.max(-most, way));
      if (Math.abs(goal - current) < 0.0003) current = goal;
      show(current);
      frame = current === goal ? 0 : requestAnimationFrame(step);
      section.dataset.moving = String(frame !== 0);
    };
    const wake = () => {
      if (frame) return;
      last = performance.now();
      section.dataset.moving = "true";
      frame = requestAnimationFrame(step);
    };

    const size = () => {
      const [w, h] = [canvas.clientWidth, canvas.clientHeight];
      const { width, height } = FRAME[shapeOf(upright)];
      // More pixels than the frames have would only cost memory.
      const enough = Math.max(1, 1 / Math.max(w / width, h / height));
      player?.resize(w, h, Math.min(devicePixelRatio, enough), anchorOf(shapeOf(upright), stage.clientWidth / stage.clientHeight));
    };
    const start = () => {
      player?.dispose();
      delete section.dataset.canvas;
      delete section.dataset.complete;
      player = new Player(canvas, {
        shape: shapeOf(upright),
        onFirst: () => (section.dataset.canvas = "ready"),
        onComplete: () => (section.dataset.complete = "true"),
        onFail: () => setMode("static"),
      });
      size();
      player.show(storyAt(current));
    };

    const first = ["scroll", "wheel", "touchstart", "pointermove", "keydown"] as const;
    const begin = () => {
      first.forEach((name) => removeEventListener(name, begin));
      start();
    };
    current = target();
    show(current);
    if (scrollY > 0) begin();
    else first.forEach((name) => addEventListener(name, begin, { passive: true }));

    const turned = () => player && start();
    const watcher = new ResizeObserver(() => {
      size();
      wake();
    });
    watcher.observe(canvas);
    upright.addEventListener("change", turned);
    addEventListener("scroll", wake, { passive: true });

    /** A button reached with the keyboard brings its scene. */
    const focus = (event: FocusEvent) => {
      const target = event.target as Node;
      const i = strip?.contains(target) ? 0 : words.findIndex((copy) => copy.contains(target));
      if (i < 0 || words[i]!.dataset.on === "true") return;
      const room = section.offsetHeight - stage.clientHeight;
      scrollTo({ top: section.getBoundingClientRect().top + scrollY + room * REST_POINTS[i]! });
    };
    section.addEventListener("focusin", focus);

    return () => {
      cancelAnimationFrame(frame);
      first.forEach((name) => removeEventListener(name, begin));
      watcher.disconnect();
      upright.removeEventListener("change", turned);
      removeEventListener("scroll", wake);
      section.removeEventListener("focusin", focus);
      player?.dispose();
      words.forEach((copy) => copy.removeAttribute("style"));
      marks?.removeAttribute("style");
      measures?.removeAttribute("style");
      strip?.removeAttribute("style");
      delete section.dataset.canvas;
      delete section.dataset.complete;
      delete section.dataset.moving;
      delete section.dataset.first;
    };
  }, [mode]);

  return (
    <section ref={root} aria-label={text.storyLabel} data-story data-mode={mode} className={cx(s.story, "bg-ember-deep")}>
      {mode === "moving" ? <span id="ajralish" className={s.apart} /> : null}
      <div className={s.stage}>
        {STILLS.map((id, i) => (
          <div key={id} data-scene className={s.scene}>
            <div className={cx(s.cover, i === 0 && "bg-paper")}>
              <StoryPicture id={id} alt={text.sceneAlt[i]!} priority={i === 0} />
            </div>
            {i === 0 ? (
              <div data-sizes className={cx(s.cover, s.labels, s.sizes)}>
                {sizes}
              </div>
            ) : null}
            {i === 2 ? (
              <div data-labels className={cx(s.cover, s.labels)}>
                {labels}
              </div>
            ) : null}
            <div data-copy className={s.words}>
              {copies[i]}
            </div>
            {i === 0 ? (
              <div data-kinds className={s.strip}>
                {kinds}
              </div>
            ) : null}
            <p className={cx(s.tag, i === 0 && s.above, "right-3 rounded-sm bg-graphite-deep/70 px-2 py-0.5 text-sm text-paper")}>{t.common.render}</p>
          </div>
        ))}
        <a href="#turlar" data-skip data-on="false" className={cx(s.skip, "min-h-11 items-center rounded-md px-3 font-semibold underline underline-offset-4 focus-visible:outline-paper")}>
          {text.story.skip}
        </a>
        {mode === "moving" ? <canvas aria-hidden className={s.canvas} /> : null}
      </div>
    </section>
  );
}

const shapeOf = (upright: MediaQueryList): Shape => (upright.matches ? "tall" : "wide");
