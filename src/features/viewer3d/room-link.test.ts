import { describe, expect, it, vi } from "vitest";
import { StageLink } from "./room-link";
import type { Projection } from "./room-render";

const at = (width: number) => ({ width, height: 1 }) as Projection;
/** Reports once on subscribing, as both pictures do. */
function picture(width: number) {
  const listeners = new Set<(p: Projection) => void>();
  return {
    listeners,
    subscribe(listener: (p: Projection) => void) {
      listeners.add(listener);
      listener(at(width));
      return () => void listeners.delete(listener);
    },
  };
}

describe("overlays and the picture under them", () => {
  it("reaches an overlay that came while the 3D view was being made again", () => {
    const link = new StageLink();
    const [first, second] = [picture(1), picture(2)];
    link.connect(first);
    // The switch to "fewer details" drops one renderer; the next is still loading.
    link.connect(null);
    const overlay = vi.fn();
    link.subscribe(overlay);
    expect(overlay).not.toHaveBeenCalled();
    link.connect(second);
    expect(overlay).toHaveBeenCalledExactlyOnceWith(at(2));
  });

  it("moves an open overlay to the new picture and leaves the old one", () => {
    const link = new StageLink();
    const [flat, room] = [picture(1), picture(2)];
    link.connect(flat);
    const overlay = vi.fn();
    const stop = link.subscribe(overlay);
    link.connect(room);
    expect(overlay.mock.calls).toEqual([[at(1)], [at(2)]]);
    expect([flat.listeners.size, room.listeners.size]).toEqual([0, 1]);
    // Connecting the same picture again tells nothing twice.
    link.connect(room);
    expect(overlay).toHaveBeenCalledTimes(2);
    stop();
    expect(room.listeners.size).toBe(0);
    link.connect(flat);
    expect(overlay).toHaveBeenCalledTimes(2);
  });
});
