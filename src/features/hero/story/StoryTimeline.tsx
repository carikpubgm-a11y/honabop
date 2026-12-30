"use client";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { type RefObject } from "react";
import { REST_POINTS, type StoryState } from "./shots";
import { buildTimeline, sceneAt } from "./timeline";

gsap.registerPlugin(useGSAP, ScrollTrigger);

interface StoryTimelineProps {
  section: RefObject<HTMLElement | null>;
  story: RefObject<StoryState>;
  redraw: RefObject<(() => void) | null>;
  /** Called when another scene comes up, and again when the stage changes its size. */
  onScene: (scene: number) => void;
}

/** Ties the story to the scroll position. Renders nothing. */
export default function StoryTimeline({ section, story, redraw, onScene }: StoryTimelineProps) {
  useGSAP(
    (_, contextSafe) => {
      const root = section.current;
      if (!root || !contextSafe) return;
      const copies = gsap.utils.toArray<HTMLElement>("[data-copy]", root);
      const timeline = buildTimeline(story.current, copies);
      let scene = 0;
      timeline.eventCallback("onUpdate", () => {
        redraw.current?.();
        const next = sceneAt(timeline.progress());
        if (next !== scene) onScene((scene = next));
      });
      const trigger = ScrollTrigger.create({
        animation: timeline,
        trigger: root,
        start: "top top",
        end: "bottom bottom",
        scrub: 0.6,
        invalidateOnRefresh: false,
      });

      // The story is measured in screen heights: turning the phone changes its length
      // but not the scroll offset. Its length ignores the address bar (svh), so
      // only a real change of the screen moves the page, and only once.
      let length = root.offsetHeight;
      let share = 0;
      const remember = () => {
        if (root.offsetHeight === length) share = (window.scrollY - trigger.start) / (trigger.end - trigger.start);
      };
      const keepPlace = () => {
        if (root.offsetHeight === length) return;
        length = root.offsetHeight;
        ScrollTrigger.refresh();
        if (share <= 0 || share > 1) return;
        window.scrollTo({ top: trigger.start + (trigger.end - trigger.start) * share, behavior: "instant" });
        trigger.update();
        trigger.getTween()?.progress(1);
        onScene(scene);
      };
      remember();
      window.addEventListener("scroll", remember, { passive: true });
      window.addEventListener("resize", keepPlace);

      // Tabbing onto a button of a scene that is not on screen brings that scene up.
      const onFocus = (event: FocusEvent) => {
        const focused = copies.findIndex((copy) => copy.contains(event.target as Node));
        const copy = copies[focused];
        if (!copy || Number(gsap.getProperty(copy, "opacity")) > 0.5) return;
        window.scrollTo({ top: trigger.start + (trigger.end - trigger.start) * REST_POINTS[focused]! });
      };
      root.addEventListener("focusin", onFocus);
      return () => {
        root.removeEventListener("focusin", onFocus);
        window.removeEventListener("scroll", remember);
        window.removeEventListener("resize", keepPlace);
      };
    },
    { scope: section },
  );
  return null;
}
