import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

/** A mouse that moved less than this has clicked. */
const DRAG_FROM_PX = 6;

export interface Drag<T, K extends string> {
  item: T;
  /** Pointer inside the card. */
  dx: number;
  dy: number;
  x: number;
  y: number;
  width: number;
  over: K | null;
}

export interface Dragging<T, K extends string> {
  active: Drag<T, K> | null;
  start: (event: ReactPointerEvent<HTMLElement>, item: T) => void;
}

/** What lies under the pointer: the value of `data-<place>`. */
const placeAt = (place: string, x: number, y: number) =>
  (document.elementsFromPoint(x, y).find((element) => element instanceof HTMLElement && element.dataset[place]) as HTMLElement | undefined)?.dataset[place];

/** Pointer events only: one code path for a mouse, a finger and a pen. Esc puts the card back. */
export function useDrag<T, K extends string>(place: string, canDrop: (item: T, to: K) => boolean, onDrop: (item: T, to: K) => void): Dragging<T, K> {
  const [active, setActive] = useState<Drag<T, K> | null>(null);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);

  const start = useCallback(
    (event: ReactPointerEvent<HTMLElement>, item: T) => {
      const inner = (event.target as HTMLElement).closest("button");
      if (event.button !== 0 || (inner && inner !== event.currentTarget)) return;
      const card = event.currentTarget.closest("article") ?? event.currentTarget;
      const box = card.getBoundingClientRect();
      const touch = event.pointerType !== "mouse";
      if (touch) event.preventDefault();
      const from = { x: event.clientX, y: event.clientY };
      const width = Math.min(box.width, 220);
      const grip = { dx: touch ? width / 2 : Math.min(from.x - box.left, width - 12), dy: touch ? 60 : from.y - box.top };
      let last = from;
      let state: Drag<T, K> | null = null;
      let frame = 0;

      const show = () => {
        state = { item, ...grip, ...last, width, over: (placeAt(place, last.x, last.y) as K | undefined) ?? null };
        setActive(state);
      };
      /** Near the top or bottom edge the page moves by itself. */
      const scroll = () => {
        const edge = 72;
        const speed = last.y < edge ? last.y - edge : last.y > innerHeight - edge ? last.y - innerHeight + edge : 0;
        if (speed) {
          scrollBy(0, speed / 5);
          show();
        }
        frame = requestAnimationFrame(scroll);
      };
      const move = (e: PointerEvent) => {
        if (e.pointerId !== event.pointerId) return;
        last = { x: e.clientX, y: e.clientY };
        if (!state) {
          if (Math.hypot(last.x - from.x, last.y - from.y) < DRAG_FROM_PX) return;
          frame = requestAnimationFrame(scroll);
        }
        show();
      };
      const end = (drop: boolean) => {
        stop.current?.();
        if (!state) return;
        // The click that ends a drag must not open the order.
        const swallow = (e: MouseEvent) => (e.preventDefault(), e.stopPropagation());
        window.addEventListener("click", swallow, { capture: true, once: true });
        setTimeout(() => window.removeEventListener("click", swallow, true), 0);
        setActive(null);
        const to = placeAt(place, last.x, last.y) as K | undefined;
        if (drop && to && canDrop(item, to)) onDrop(item, to);
      };
      const up = (e: PointerEvent) => e.pointerId === event.pointerId && end(true);
      const cancel = (e: PointerEvent) => e.pointerId === event.pointerId && end(false);
      const key = (e: KeyboardEvent) => e.key === "Escape" && end(false);
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", cancel);
      window.addEventListener("keydown", key);
      stop.current = () => {
        cancelAnimationFrame(frame);
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", cancel);
        window.removeEventListener("keydown", key);
        stop.current = null;
      };
    },
    [place, canDrop, onDrop],
  );
  return useMemo(() => ({ active, start }), [active, start]);
}
