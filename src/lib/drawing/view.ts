import type { Vec3 } from "@/lib/contracts";

/**
 * Looking at boxes: projection, which one hides which, and where each of them
 * can be seen. Used by the printed drawing (no perspective) and by the number
 * bubbles over the 3D scene (with perspective).
 */
export type Point = readonly [number, number];

export interface Solid {
  /** Things with the same id are one thing: a pair of runners. */
  id: string;
  min: Vec3;
  max: Vec3;
}

export interface View {
  project(p: Vec3): Point;
  /** Direction to the eye when it is infinitely far, or the place of the eye. */
  eye: { far: Vec3 } | { at: Vec3 };
}

/** Seen from the right, a little from above. The viewer axis z runs down to the left, as in the sample drawing. */
export function parallelView(yaw: number, pitch: number, scale: number): View {
  const [sy, cy, sp, cp] = [Math.sin(yaw), Math.cos(yaw), Math.sin(pitch), Math.cos(pitch)];
  return {
    project: ([x, y, z]) => [(x * cy - z * sy) * scale, -(y * cp - (x * sy + z * cy) * sp) * scale],
    eye: { far: [sy * cp, sp, cy * cp] },
  };
}

export const solidOf = (id: string, b: { x: number; y: number; z: number; w: number; h: number; d: number }, o: readonly number[] = [0, 0, 0]): Solid => ({
  id,
  min: [b.x + o[0]!, b.y + o[1]!, b.z + o[2]!],
  max: [b.x + b.w + o[0]!, b.y + b.h + o[1]!, b.z + b.d + o[2]!],
});

export const cornersOf = ({ min, max }: Pick<Solid, "min" | "max">): Vec3[] =>
  [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [i & 1 ? max[0] : min[0], i & 2 ? max[1] : min[1], i & 4 ? max[2] : min[2]]);

export type FaceKey = "x-" | "x+" | "y-" | "y+" | "z-" | "z+";

/** The faces turned to the eye, each as four corners. */
export function facesOf({ min, max }: Pick<Solid, "min" | "max">, { eye }: View): { key: FaceKey; corners: Vec3[] }[] {
  const faces: { key: FaceKey; corners: Vec3[] }[] = [];
  for (const axis of [0, 1, 2] as const) {
    const side = "far" in eye ? Math.sign(eye.far[axis]) : eye.at[axis] > max[axis] ? 1 : eye.at[axis] < min[axis] ? -1 : 0;
    if (side === 0) continue;
    const [u, v] = [0, 1, 2].filter((a) => a !== axis) as [number, number];
    const at = (a: number, b: number): Vec3 => {
      const p = [0, 0, 0];
      p[axis] = side > 0 ? max[axis] : min[axis];
      p[u] = a ? max[u]! : min[u]!;
      p[v] = b ? max[v]! : min[v]!;
      return p as unknown as Vec3;
    };
    faces.push({ key: `${"xyz"[axis]}${side > 0 ? "+" : "-"}` as FaceKey, corners: [at(0, 0), at(1, 0), at(1, 1), at(0, 1)] });
  }
  return faces;
}

/** Does one of these stand between the eye, infinitely far away, and this point? */
export function covered(p: Vec3, far: Vec3, solids: readonly Pick<Solid, "min" | "max">[]): boolean {
  return solids.some(({ min, max }) => {
    let [near, end] = [0.5, Infinity];
    for (const i of [0, 1, 2] as const) {
      const [a, b] = [(min[i] - p[i]) / far[i], (max[i] - p[i]) / far[i]];
      near = Math.max(near, Math.min(a, b));
      end = Math.min(end, Math.max(a, b));
    }
    return near < end;
  });
}

export function hull(points: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: Point, a: Point, b: Point) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: Point[]) => {
    const out: Point[] = [];
    for (const p of list) {
      while (out.length > 1 && cross(out[out.length - 2]!, out[out.length - 1]!, p) <= 1e-9) out.pop();
      out.push(p);
    }
    out.pop();
    return out;
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

/** 1: `a` can hide `b`. -1: `b` can hide `a`. 0: neither. Boxes that do not share space always have an answer. */
function nearer(a: Solid, b: Solid, eye: View["eye"]): number {
  let result = 0;
  for (const i of [0, 1, 2] as const) {
    const above = a.min[i] >= b.max[i] - 0.01;
    const below = b.min[i] >= a.max[i] - 0.01;
    if (!above && !below) continue;
    const [low, high] = above ? [b.max[i], a.min[i]] : [a.max[i], b.min[i]];
    const side = "far" in eye ? Math.sign(eye.far[i]) : eye.at[i] >= high ? 1 : eye.at[i] <= low ? -1 : 0;
    const answer = side * (above ? 1 : -1);
    // The eye looks into the gap, or two axes disagree: they cannot lie behind each other.
    if (answer === 0 || answer === -result) return 0;
    result = answer;
  }
  return result;
}

const apart = (p: Point[], q: Point[]) => {
  for (const [a, b] of [
    [p, q],
    [q, p],
  ] as const)
    for (let i = 0; i < a.length; i++) {
      const [x1, y1] = a[i]!;
      const [x2, y2] = a[(i + 1) % a.length]!;
      const side = (o: Point) => (x2 - x1) * (o[1] - y1) - (y2 - y1) * (o[0] - x1);
      if (b.every((o) => side(o) <= 1e-6)) return true;
    }
  return false;
};

export interface Placed {
  solid: Solid;
  outline: Point[];
}

/** From the farthest to the nearest: painted in this order everything hides what it should. */
export function paintOrder(solids: Solid[], view: View): { order: Placed[]; cycles: number } {
  const items = solids.map((solid) => {
    const outline = hull(cornersOf(solid).map((c) => view.project(c)));
    const xs = outline.map((p) => p[0]);
    const ys = outline.map((p) => p[1]);
    return { solid, outline, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  });
  const n = items.length;
  const waits = new Int32Array(n);
  const hides: number[][] = items.map(() => []);
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const [a, b] = [items[i]!, items[j]!];
      if (a.x1 <= b.x0 || b.x1 <= a.x0 || a.y1 <= b.y0 || b.y1 <= a.y0) continue;
      const near = nearer(a.solid, b.solid, view.eye);
      if (near === 0 || apart(a.outline, b.outline)) continue;
      const [front, back] = near > 0 ? [i, j] : [j, i];
      hides[back]!.push(front);
      waits[front]!++;
    }
  const order: Placed[] = [];
  const done = new Uint8Array(n);
  let cycles = 0;
  const ready: number[] = [];
  for (let i = 0; i < n; i++) if (waits[i] === 0) ready.push(i);
  while (order.length < n) {
    let next = ready.shift();
    if (next === undefined) {
      cycles++;
      next = items.findIndex((_, i) => !done[i]);
    }
    if (done[next]) continue;
    done[next] = 1;
    order.push(items[next]!);
    for (const front of hides[next]!) if (--waits[front]! === 0) ready.push(front);
  }
  return { order, cycles };
}

/** What is seen at every cell of a grid, and how far the border of that thing is. */
export interface Seen {
  columns: number;
  rows: number;
  cell: number;
  x0: number;
  y0: number;
  /** Index into `ids` plus 1, 0 for the background. */
  id: Uint16Array;
  ids: string[];
  /** Distance to the nearest cell that shows something else, in drawing units. */
  room: Float32Array;
}

export function look(order: Placed[], area: { x: number; y: number; w: number; h: number }, cell: number): Seen {
  const columns = Math.max(1, Math.ceil(area.w / cell));
  const rows = Math.max(1, Math.ceil(area.h / cell));
  const id = new Uint16Array(columns * rows);
  const ids: string[] = [];
  const known = new Map<string, number>();
  for (const { solid, outline } of order) {
    let index = known.get(solid.id);
    if (index === undefined) {
      ids.push(solid.id);
      known.set(solid.id, (index = ids.length));
    }
    fill(outline, index);
  }
  const room = new Float32Array(columns * rows).fill(Infinity);
  // Steps along the grid overstate a slanted way by up to 8%, so they are counted a little short.
  const [near, slant] = [cell * 0.925, cell * 0.925 * Math.SQRT2];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < columns; c++) {
      const i = r * columns + c;
      const own = id[i];
      const edge =
        r === 0 || c === 0 || r === rows - 1 || c === columns - 1 || id[i - 1] !== own || id[i + 1] !== own || id[i - columns] !== own || id[i + columns] !== own;
      if (edge) room[i] = cell / 2;
    }
  const relax = (i: number, j: number, step: number) => {
    if (room[j]! + step < room[i]!) room[i] = room[j]! + step;
  };
  for (let r = 1; r < rows; r++)
    for (let c = 0; c < columns; c++) {
      const i = r * columns + c;
      if (c > 0) {
        relax(i, i - 1, near);
        relax(i, i - columns - 1, slant);
      }
      relax(i, i - columns, near);
      if (c < columns - 1) relax(i, i - columns + 1, slant);
    }
  for (let r = rows - 2; r >= 0; r--)
    for (let c = columns - 1; c >= 0; c--) {
      const i = r * columns + c;
      if (c < columns - 1) {
        relax(i, i + 1, near);
        relax(i, i + columns + 1, slant);
      }
      relax(i, i + columns, near);
      if (c > 0) relax(i, i + columns - 1, slant);
    }
  return { columns, rows, cell, x0: area.x, y0: area.y, id, ids, room };

  function fill(outline: Point[], index: number) {
    const ys = outline.map((p) => p[1]);
    const from = Math.max(0, Math.floor((Math.min(...ys) - area.y) / cell - 0.5));
    const to = Math.min(rows - 1, Math.ceil((Math.max(...ys) - area.y) / cell));
    for (let r = from; r <= to; r++) {
      const y = area.y + (r + 0.5) * cell;
      let left = Infinity;
      let right = -Infinity;
      for (let k = 0; k < outline.length; k++) {
        const [x1, y1] = outline[k]!;
        const [x2, y2] = outline[(k + 1) % outline.length]!;
        if (y1 > y === y2 > y) continue;
        const x = x1 + ((y - y1) / (y2 - y1)) * (x2 - x1);
        left = Math.min(left, x);
        right = Math.max(right, x);
      }
      const c0 = Math.max(0, Math.ceil((left - area.x) / cell - 0.5));
      const c1 = Math.min(columns - 1, Math.floor((right - area.x) / cell - 0.5));
      if (c1 >= c0) id.fill(index, r * columns + c0, r * columns + c1 + 1);
    }
  }
}

/** Puts a thing that something else hides on top, as one small spot. false: it is outside the picture. */
export function stamp(seen: Seen, { id, min, max }: Solid, project: (p: Vec3) => Point, taken: Set<number>): boolean {
  const [x, y] = project([(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2]);
  const [column, row] = [Math.floor((x - seen.x0) / seen.cell), Math.floor((y - seen.y0) / seen.cell)];
  if (column < 1 || row < 1 || column >= seen.columns - 2 || row >= seen.rows - 1) return false;
  if (!seen.ids.includes(id)) seen.ids.push(id);
  // Two screws of one bracket meet in one spot: the second takes the one beside it.
  const at = row * seen.columns + column;
  const i = taken.has(at) ? at + 1 : at;
  taken.add(i);
  seen.id[i] = seen.ids.indexOf(id) + 1;
  seen.room[i] = seen.cell;
  return true;
}
