import { FRAME, type Shape } from "./camera";
import { APART_FRAMES, DOOR_FRAMES, frameOrder, framePath, type FrameName } from "./files";
import type { StoryState } from "./timeline";

/** Opened pictures kept in memory. One of a phone takes 4 MB, so only the neighbours of the current frame stay. */
const OPEN = 14;
const PARALLEL = 4;

/** One picture of the story: which frames lie over each other and how strong each is. */
export interface Layer {
  name: FrameName;
  alpha: number;
}

/** A pure function of the state: scrolling back gives exactly the same picture. */
export function layersOf({ apart, room, doors }: StoryState): Layer[] {
  const layers: Layer[] = [];
  if (room < 1) layers.push({ name: `apart-${Math.round(apart * (APART_FRAMES - 1))}`, alpha: 1 });
  if (room > 0) {
    const step = doors * DOOR_FRAMES;
    const low = Math.floor(step);
    layers.push({ name: `home-${low}`, alpha: room });
    // Between two steps of the doors both are shown, like the blur of a moving leaf.
    if (step > low) layers.push({ name: `home-${low + 1}`, alpha: room * (step - low) });
  }
  return layers;
}

interface PlayerOptions {
  shape: Shape;
  /** The first picture is on the canvas. */
  onFirst: () => void;
  /** Every frame has arrived. */
  onComplete: () => void;
  /** Not one frame can be had: pictures have to do. */
  onFail: () => void;
}

/** Loads the frames, rough ones first, and paints the right one on the canvas. */
export class Player {
  private readonly context: CanvasRenderingContext2D;
  private readonly files = new Map<FrameName, Blob>();
  private readonly open = new Map<FrameName, ImageBitmap>();
  private readonly opening = new Set<FrameName>();
  private readonly stop = new AbortController();
  private wanted: Layer[] = [];
  private painted = "";
  private first = false;
  private anchor = { x: 0.5, y: 0.5 };

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly options: PlayerOptions,
  ) {
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("no canvas");
    this.context = context;
    void this.load();
  }

  private async load() {
    const queue = frameOrder();
    const worker = async () => {
      for (let name = queue.shift(); name && !this.stop.signal.aborted; name = queue.shift()) {
        try {
          const answer = await fetch(framePath(this.options.shape, name), { signal: this.stop.signal });
          const file = await answer.blob();
          // A sign-in page of a public network also answers "ok".
          if (!answer.ok || !file.type.startsWith("image/")) continue;
          this.files.set(name, file);
          this.refresh();
        } catch {
          // A frame that did not arrive is left out, its neighbour is shown.
        }
      }
    };
    await Promise.all(Array.from({ length: PARALLEL }, worker));
    if (this.stop.signal.aborted) return;
    if (this.files.size === 0) this.options.onFail();
    else this.options.onComplete();
  }

  resize(width: number, height: number, ratio: number, anchor: { x: number; y: number }) {
    this.anchor = anchor;
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
    this.painted = "";
    this.refresh();
  }

  show(state: StoryState) {
    this.wanted = layersOf(state);
    this.refresh();
  }

  /** The frame itself or, until it is here, the nearest one of its kind. */
  private nearest(name: FrameName, among: ReadonlyMap<FrameName, unknown>): FrameName | null {
    if (among.has(name)) return name;
    const [kind, no] = split(name);
    let best: FrameName | null = null;
    let gap = Infinity;
    for (const other of among.keys()) {
      const [otherKind, otherNo] = split(other);
      if (otherKind !== kind || Math.abs(otherNo - no) >= gap) continue;
      gap = Math.abs(otherNo - no);
      best = other;
    }
    return best;
  }

  private refresh() {
    if (this.wanted.length === 0) return;
    for (const { name } of this.wanted) {
      const [kind, no] = split(name);
      for (const near of [no, no + 1, no - 1, no + 2, no - 2]) {
        const file = this.nearest(`${kind}-${near}` as FrameName, this.files);
        if (file && (near === no || split(file)[1] === near)) void this.decode(file);
      }
    }
    this.paint();
  }

  private async decode(name: FrameName) {
    if (this.open.has(name) || this.opening.has(name)) return;
    this.opening.add(name);
    try {
      const picture = await createImageBitmap(this.files.get(name)!);
      if (this.stop.signal.aborted) return picture.close();
      this.open.set(name, picture);
      this.close();
      this.paint();
    } catch {
      this.files.delete(name);
    } finally {
      this.opening.delete(name);
    }
  }

  /** Forgets the opened pictures farthest from what is shown now. */
  private close() {
    if (this.open.size <= OPEN) return;
    const far = (name: FrameName) => {
      const [kind, no] = split(name);
      return Math.min(...this.wanted.map((layer) => (split(layer.name)[0] === kind ? Math.abs(split(layer.name)[1] - no) : 100)));
    };
    const [last] = [...this.open.keys()].sort((a, b) => far(b) - far(a));
    this.open.get(last!)?.close();
    this.open.delete(last!);
  }

  private paint() {
    const { canvas, context } = this;
    const layers = this.wanted.map(({ name, alpha }) => ({ name: this.nearest(name, this.open), alpha }));
    // Half a picture would flash: wait until every layer has something to show.
    if (canvas.width === 0 || layers.some((layer) => layer.name === null)) return;
    const key = layers.map((layer) => `${layer.name}:${layer.alpha.toFixed(3)}`).join();
    if (key === this.painted) return;
    this.painted = key;
    const frame = FRAME[this.options.shape];
    const scale = Math.max(canvas.width / frame.width, canvas.height / frame.height);
    const [w, h] = [frame.width * scale, frame.height * scale];
    const [x, y] = [(canvas.width - w) * this.anchor.x, (canvas.height - h) * this.anchor.y];
    for (const { name, alpha } of layers) {
      context.globalAlpha = alpha;
      context.drawImage(this.open.get(name!)!, x, y, w, h);
    }
    context.globalAlpha = 1;
    canvas.dataset.frame = key;
    if (!this.first) {
      this.first = true;
      this.options.onFirst();
    }
  }

  dispose() {
    this.stop.abort();
    for (const picture of this.open.values()) picture.close();
    this.open.clear();
    this.files.clear();
  }
}

const split = (name: FrameName): [string, number] => {
  const at = name.indexOf("-");
  return [name.slice(0, at), Number(name.slice(at + 1))];
};
