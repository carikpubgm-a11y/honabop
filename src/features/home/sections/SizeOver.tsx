"use client";
import { useEffect, useRef, type RefObject } from "react";
import type { StageHandle } from "@/features/viewer3d/room-stage";
import { formatMm } from "@/lib/format";

interface SizeOverProps {
  stage: RefObject<StageHandle | null>;
  width: number;
  height: number;
  depth: number;
  /** Between the wardrobe and the line, mm. */
  above: number;
}

/** The width drawn above the wardrobe itself; follows every turn of the room. */
export function SizeOver({ stage, width, height, depth, above }: SizeOverProps) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = root.current;
    if (!box) return;
    return stage.current?.subscribe(({ toScreen }) => {
      const [a, b] = [toScreen(0, height + above, depth), toScreen(width, height + above, depth)];
      const feet = [toScreen(0, height, depth), toScreen(width, height, depth)];
      const line = (from: { x: number; y: number }, to: { x: number; y: number }) => `M${from.x} ${from.y}L${to.x} ${to.y}`;
      const stroke = ({ x, y }: { x: number; y: number }) => `M${x - 6} ${y + 6}L${x + 6} ${y - 6}`;
      box.querySelector("path")!.setAttribute("d", [line(a, b), stroke(a), stroke(b), line(feet[0]!, a), line(feet[1]!, b)].join(""));
      const words = box.querySelector("span")!;
      words.style.left = `${(a.x + b.x) / 2}px`;
      words.style.top = `${(a.y + b.y) / 2}px`;
      box.style.opacity = "1";
    });
  }, [stage, width, height, depth, above]);
  return (
    <div ref={root} aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden opacity-0">
      <svg className="absolute inset-0 size-full fill-none stroke-measure" strokeWidth={1.75}>
        <path />
      </svg>
      <span className="display absolute -translate-1/2 whitespace-nowrap rounded-sm bg-paper px-1.5 py-0.5 text-xl text-measure lg:text-2xl">{formatMm(width)}</span>
    </div>
  );
}
