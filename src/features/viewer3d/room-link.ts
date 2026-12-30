import type { Projection } from "./room-render";

type Listener = (projection: Projection) => void;
/** A picture that reports where things are: the 3D view or the flat drawing. */
export interface ProjectionSource {
  subscribe(listener: Listener): () => void;
}

/**
 * Keeps overlays connected while the picture under them is made, changed or
 * replaced. An overlay may come before there is any picture: it is told as soon
 * as one is connected.
 */
export class StageLink implements ProjectionSource {
  private source: ProjectionSource | null = null;
  private readonly stops = new Map<Listener, () => void>();

  connect(source: ProjectionSource | null) {
    if (source === this.source) return;
    this.source = source;
    for (const [listener, stop] of this.stops) {
      stop();
      this.stops.set(listener, source?.subscribe(listener) ?? (() => {}));
    }
  }

  subscribe(listener: Listener) {
    this.stops.get(listener)?.();
    this.stops.set(listener, this.source?.subscribe(listener) ?? (() => {}));
    return () => {
      this.stops.get(listener)?.();
      this.stops.delete(listener);
    };
  }
}
