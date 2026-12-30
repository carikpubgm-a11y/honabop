import type { Point, Seen } from "./view";

export interface BubbleWish {
  key: string;
  /** Things that may carry the bubble, the best ones first. */
  ids: string[];
  radius: number;
}

export interface Bubble {
  key: string;
  id: string;
  x: number;
  y: number;
  radius: number;
  /** End of the leader line on a visible spot of `id`. Absent: the bubble lies on it. */
  target?: { x: number; y: number };
}

const distance = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);

function toSegment(px: number, py: number, [ax, ay]: Point, [bx, by]: Point): number {
  const [dx, dy] = [bx - ax, by - ay];
  const k = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / Math.max(1e-9, dx * dx + dy * dy)));
  return distance(px, py, ax + k * dx, ay + k * dy);
}

const crosses = (a: Point, b: Point, c: Point, d: Point) => {
  const side = (o: Point, p: Point, q: Point) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
};

interface Options {
  gap?: number;
  minSpot?: number;
  /** Gets its place before all others. */
  lead?: string;
  /** Longest line worth drawing for a number that may also be left out. */
  longest?: number;
  /** These should all find a place; the others only if there is room. */
  must?: (key: string) => boolean;
}

/**
 * Places numbers. A bubble lies on its own part where that has room for it,
 * otherwise on empty paper with a line to a spot of the part that can be seen.
 * It never covers another part and never another bubble. A thing that cannot
 * be seen at all gets no bubble and is returned in `hidden`.
 */
export function placeBubbles(seen: Seen, wishes: BubbleWish[], options: Options = {}): { bubbles: Bubble[]; hidden: string[] } {
  // A number that found no way out gets the first choice in the next round.
  const first: string[] = options.lead === undefined ? [] : [options.lead];
  let best = place(seen, wishes, options, first);
  for (let round = 0; round < 5 && best.stuck.length > 0; round++) {
    first.unshift(...best.stuck.filter((key) => !first.includes(key)));
    const next = place(seen, wishes, options, first);
    if (next.stuck.length < best.stuck.length) best = next;
  }
  // Crossed lines are better than a missing number.
  if (best.stuck.length > 0) {
    const next = place(seen, wishes, options, first, true);
    if (next.stuck.length < best.stuck.length) best = next;
  }
  return { bubbles: best.bubbles, hidden: best.hidden };
}

function place(seen: Seen, wishes: BubbleWish[], options: Options, first: string[], crossed = false) {
  const gap = options.gap ?? 0.6;
  const minSpot = options.minSpot ?? 0.2;
  const { columns, rows, cell, x0, y0, id, room } = seen;
  const xOf = (i: number) => x0 + ((i % columns) + 0.5) * cell;
  const yOf = (i: number) => y0 + (Math.floor(i / columns) + 0.5) * cell;

  // Cells of every wanted thing and its roomiest one.
  const cellsOf = new Map<string, { cells: number[]; best: number }>();
  const wanted = new Set(wishes.flatMap((w) => w.ids));
  const index = seen.ids.map((name) => (wanted.has(name) ? { cells: [] as number[], best: -1 } : null));
  for (let i = 0; i < id.length; i++) {
    const own = id[i]! > 0 ? index[id[i]! - 1] : null;
    if (!own) continue;
    own.cells.push(i);
    if (own.best < 0 || room[i]! > room[own.best]!) own.best = i;
  }
  index.forEach((own, k) => {
    if (own && own.cells.length > 0) cellsOf.set(seen.ids[k]!, own);
  });

  const bubbles: Bubble[] = [];
  const hidden: string[] = [];
  const free = (x: number, y: number, r: number) =>
    bubbles.every(
      (b) => distance(x, y, b.x, b.y) >= r + b.radius + gap && (!b.target || toSegment(x, y, [b.x, b.y], [b.target.x, b.target.y]) >= r + gap),
    );

  const stuck: string[] = [];
  const later: { wish: BubbleWish; spots: { id: string; i: number }[] }[] = [];
  for (const wish of wishes) {
    const spots = wish.ids.flatMap((name) => (cellsOf.has(name) ? [{ id: name, i: cellsOf.get(name)!.best }] : [])).filter(({ i }) => room[i]! >= minSpot);
    if (spots.length === 0) {
      hidden.push(wish.key);
      continue;
    }
    const need = wish.radius + gap * 0.5;
    let on: { name: string; i: number } | undefined;
    for (const { id: name, i } of [...spots].sort((a, b) => Math.min(room[b.i]!, need * 1.6) - Math.min(room[a.i]!, need * 1.6))) {
      if (room[i]! < need) break;
      const cells = cellsOf.get(name)!.cells.filter((c) => room[c]! >= need);
      // Close to the middle of what is seen of it.
      let [cx, cy] = [0, 0];
      for (const c of cells) [cx, cy] = [cx + xOf(c) / cells.length, cy + yOf(c) / cells.length];
      let least = Infinity;
      for (const c of cells) {
        const far = distance(xOf(c), yOf(c), cx, cy) - Math.min(room[c]!, need * 1.5);
        if (far < least && free(xOf(c), yOf(c), wish.radius)) [least, on] = [far, { name, i: c }];
      }
      if (on) break;
    }
    if (on) bubbles.push({ key: wish.key, id: on.name, x: xOf(on.i), y: yOf(on.i), radius: wish.radius });
    else later.push({ wish, spots: spots.sort((a, b) => room[b.i]! - room[a.i]!).slice(0, 6) });
  }

  // Least room first: the others have more to choose from.
  const turn = (key: string) => (first.includes(key) ? first.indexOf(key) : first.length);
  later.sort((a, b) => turn(a.wish.key) - turn(b.wish.key) || room[a.spots[0]!.i]! - room[b.spots[0]!.i]!);
  const paper: { x: number; y: number; room: number }[] = [];
  const stride = Math.max(1, Math.round(1.6 / cell));
  const smallest = Math.min(...wishes.map((w) => w.radius)) + gap * 0.5;
  for (let r = 0; r < rows; r += stride)
    for (let c = 0; c < columns; c += stride) {
      const i = r * columns + c;
      if (id[i] === 0 && room[i]! >= smallest) paper.push({ x: xOf(i), y: yOf(i), room: room[i]! });
    }

  /** Length of the part of a line that lies on other wanted things. */
  const over = (own: string[], [ax, ay]: Point, [bx, by]: Point, length: number) => {
    const steps = Math.ceil(length / (cell * 2));
    let hits = 0;
    for (let k = 1; k < steps; k++) {
      const c = Math.floor((ax + ((bx - ax) * k) / steps - x0) / cell);
      const r = Math.floor((ay + ((by - ay) * k) / steps - y0) / cell);
      const there = id[r * columns + c]!;
      if (there > 0 && index[there - 1] && !own.includes(seen.ids[there - 1]!)) hits++;
    }
    return (hits / steps) * length;
  };

  for (const { wish, spots } of later) {
    let best: { bubble: Bubble; cost: number } | null = null;
    const need = wish.radius + gap * 0.5;
    for (const spot of spots) {
      const target: Point = [xOf(spot.i), yOf(spot.i)];
      const bonus = Math.min(room[spot.i]!, 3) * 2;
      for (const at of paper) {
        const length = distance(at.x, at.y, target[0], target[1]);
        if ((best && length - bonus >= best.cost) || at.room < need || length < wish.radius + 1.5 || !free(at.x, at.y, wish.radius)) continue;
        const from: Point = [at.x, at.y];
        const clear = bubbles.every(
          (b) => toSegment(b.x, b.y, from, target) >= b.radius + gap && (!b.target || crossed || !crosses(from, target, [b.x, b.y], [b.target.x, b.target.y])),
        );
        if (!clear) continue;
        // A line that runs over other numbered things reads as theirs: a longer way around, or another copy, is better.
        const cost = length - bonus + over(wish.ids, from, target, length) * 1.6;
        if (!best || cost < best.cost) best = { cost, bubble: { key: wish.key, id: spot.id, x: at.x, y: at.y, radius: wish.radius, target: { x: target[0], y: target[1] } } };
      }
    }
    const far = best?.bubble.target && !options.must?.(wish.key) && distance(best.bubble.x, best.bubble.y, best.bubble.target.x, best.bubble.target.y) > (options.longest ?? Infinity);
    if (best && !far) bubbles.push(best.bubble);
    else {
      hidden.push(wish.key);
      if (options.must?.(wish.key)) stuck.push(wish.key);
    }
  }
  return { bubbles, hidden, stuck };
}
