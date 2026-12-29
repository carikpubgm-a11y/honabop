"use client";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { type RefObject } from "react";
import type { StoryState } from "./shots";
import { buildTimeline, REST_POINTS } from "./timeline";

gsap.registerPlugin(useGSAP, ScrollTrigger);

interface StoryTimelineProps {
  section: RefObject<HTMLElement | null>;
  story: RefObject<StoryState>;
  redraw: RefObject<(() => void) | null>;
}

/** Ties the story to the scroll position. Renders nothing. */
export default function StoryTimeline({ section, story, redraw }: StoryTimelineProps) {
  useGSAP(
    (_, contextSafe) => {
      const root = section.current;
      if (!root || !contextSafe) return;
      const copies = gsap.utils.toArray<HTMLElement>("[data-copy]", root);
      const timeline = buildTimeline(story.current, copies);
      timeline.eventCallback("onUpdate", () => redraw.current?.());
      const trigger = ScrollTrigger.create({
        animation: timeline,
        trigger: root,
        start: "top top",
        end: "bottom bottom",
        scrub: 0.6,
        invalidateOnRefresh: false,
      });

      // Tabbing onto a button of a scene that is not on screen brings that scene up.
      const onFocus = (event: FocusEvent) => {
        const scene = copies.findIndex((copy) => copy.contains(event.target as Node));
        const copy = copies[scene];
        if (!copy || Number(gsap.getProperty(copy, "opacity")) > 0.5) return;
        window.scrollTo({ top: trigger.start + (trigger.end - trigger.start) * REST_POINTS[scene]! });
      };
      root.addEventListener("focusin", onFocus);
      return () => root.removeEventListener("focusin", onFocus);
    },
    { scope: section },
  );
  return null;
}
