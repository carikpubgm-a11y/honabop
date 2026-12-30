import { bottom, right, type Rect } from "./geometry";

/**
 * Can somebody `size` mm wide walk from a door to a place? The person is a
 * square that never turns. Instead of moving the square between things, a point
 * is moved between things grown by half its size. All edges are straight, so
 * the plan falls into a few rectangles along those edges and the answer is
 * exact: nothing is sampled. Doubled coordinates keep the halves whole.
 */

/** Where the middle of a person of this size stands right in front of a segment. `out`: the way into the room. */
export interface Edge {
  /** From and to along the wall or the front, and its place across. */
  from: number;
  to: number;
  at: number;
  axis: "x" | "y";
  out: 1 | -1;
}

interface Span {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/** Doubled coordinates of the middles in front of an edge. `inside`: the whole person must be within it, as in a doorway. */
function standing({ from, to, at, axis, out }: Edge, size: number, inside: boolean): Span {
  const across = 2 * at + out * size;
  let [a, b] = [2 * from, 2 * to];
  if (inside) {
    a += size;
    b -= size;
    // A doorway narrower than the person: its middle, the door itself is not what this is about.
    if (a > b) a = b = from + to;
  }
  return axis === "x" ? { x0: a, x1: b, y0: across, y1: across } : { x0: across, x1: across, y0: a, y1: b };
}

/** For every goal, whether a person of this size gets there. A goal is a list of edges, any of them will do. */
export function reachable(room: Rect, things: Rect[], doors: Edge[], goals: Edge[][], size: number): boolean[] {
  const free: Span = { x0: 2 * room.x + size, x1: 2 * right(room) - size, y0: 2 * room.y + size, y1: 2 * bottom(room) - size };
  if (free.x0 > free.x1 || free.y0 > free.y1) return goals.map(() => false);
  const grown = things.map((r): Span => ({ x0: 2 * r.x - size, x1: 2 * right(r) + size, y0: 2 * r.y - size, y1: 2 * bottom(r) + size }));
  const starts = doors.map((door) => standing(door, size, true));
  const ends = goals.map((edges) => edges.map((edge) => standing(edge, size, false)));
  const cuts = (low: "x0" | "y0", high: "x1" | "y1") => {
    const all = [free, ...grown, ...starts, ...ends.flat()].flatMap((span) => [span[low], span[high]]);
    return [...new Set(all.filter((v) => v >= free[low] && v <= free[high]))].sort((a, b) => a - b);
  };
  const xs = cuts("x0", "x1");
  const ys = cuts("y0", "y1");
  // Even cells are the edges themselves, odd ones the open space between two of them.
  const at = (list: number[], i: number) => (i % 2 === 0 ? list[i / 2]! : (list[(i - 1) / 2]! + list[(i + 1) / 2]!) / 2);
  const [columns, rows] = [2 * xs.length - 1, 2 * ys.length - 1];
  const open = new Uint8Array(columns * rows);
  for (let r = 0; r < rows; r++) {
    const y = at(ys, r);
    const beside = grown.filter((g) => y > g.y0 && y < g.y1);
    for (let c = 0; c < columns; c++) {
      const x = at(xs, c);
      if (!beside.some((g) => x > g.x0 && x < g.x1)) open[r * columns + c] = 1;
    }
  }
  const cellsOf = (span: Span): number[] => {
    const cells: number[] = [];
    for (let r = 0; r < rows; r++) {
      const y = at(ys, r);
      if (y < span.y0 || y > span.y1) continue;
      for (let c = 0; c < columns; c++) {
        const x = at(xs, c);
        if (x >= span.x0 && x <= span.x1 && open[r * columns + c]) cells.push(r * columns + c);
      }
    }
    return cells;
  };
  const queue = starts.flatMap(cellsOf);
  const seen = new Uint8Array(columns * rows);
  for (const cell of queue) seen[cell] = 1;
  while (queue.length > 0) {
    const cell = queue.pop()!;
    const c = cell % columns;
    const next = [cell - columns, cell + columns, c > 0 ? cell - 1 : -1, c < columns - 1 ? cell + 1 : -1];
    for (const n of next)
      if (n >= 0 && n < open.length && open[n] && !seen[n]) {
        seen[n] = 1;
        queue.push(n);
      }
  }
  return ends.map((spans) => spans.some((span) => cellsOf(span).some((cell) => seen[cell])));
}

/** The widest person, up to `wanted`, who gets to each goal. Exact to the millimetre. */
export function widestWays(room: Rect, things: Rect[], doors: Edge[], goals: Edge[][], wanted: number): number[] {
  const whole = reachable(room, things, doors, goals, wanted);
  return goals.map((goal, i) => {
    if (whole[i]) return wanted;
    let [low, high] = [0, wanted];
    // `low` gets through, `high` does not.
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (reachable(room, things, doors, [goal], middle)[0]) low = middle;
      else high = middle;
    }
    return low;
  });
}
