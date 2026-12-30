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

/**
 * Places numbers. A bubble lies on its own part where that has room for it,
 * otherwise on empty paper with a line to a spot of the part that can be seen.
 * It never covers another part and never another bubble. A thing that cannot
 * be seen at all gets no bubble and is returned in `hidden`.
 */
export function placeBubbles(seen: Seen, wishes: BubbleWish[], options: { gap?: number; minSpot?: number } = {}): { bubbles: Bubble[]; hidden: string[] } {
  const gap = options.gap ?? 0.6;
  const minSpot = options.minSpot ?? 0.6;
  const { columns, rows, cell, x0, y0, id, room } = seen;
  const xOf = (i: number) => x0 + ((i % columns) + 0.5) * cell;
  const yOf = (i: number) => y0 + (Math.floor(i / columns) + 0.5) * cell;

  // The roomiest cells of every thing, a few per thing.
  const cellsOf = new Map<string, number[]>();
  const wanted = new Set(wishes.flatMap((w) => w.ids));
  const index = seen.ids.map((name) => (wanted.has(name) ? [] : null) as number[] | null);
  for (let i = 0; i < id.length; i++) {
    const list = id[i]! > 0 ? index[id[i]! - 1] : null;
    if (list) list.push(i);
  }
  index.forEach((list, k) => {
    if (list && list.length > 0) cellsOf.set(seen.ids[k]!, list.sort((a, b) => room[b]! - room[a]!));
  });

  const bubbles: Bubble[] = [];
  const hidden: string[] = [];
  const free = (x: number, y: number, r: number) =>
    bubbles.every(
      (b) => distance(x, y, b.x, b.y) >= r + b.radius + gap && (!b.target || toSegment(x, y, [b.x, b.y], [b.target.x, b.target.y]) >= r + gap),
    );

  const later: { wish: BubbleWish; spots: { id: string; i: number }[] }[] = [];
  for (const wish of wishes) {
    const spots = wish.ids.flatMap((name) => (cellsOf.has(name) ? [{ id: name, i: cellsOf.get(name)![0]! }] : [])).filter(({ i }) => room[i]! >= minSpot);
    if (spots.length === 0) {
      hidden.push(wish.key);
      continue;
    }
    const need = wish.radius + gap * 0.5;
    const on = spots
      .filter(({ i }) => room[i]! >= need)
      .sort((a, b) => Math.min(room[b.i]!, need * 1.6) - Math.min(room[a.i]!, need * 1.6))
      .flatMap(({ id: name }) => {
        const cells = cellsOf.get(name)!.filter((c) => room[c]! >= need);
        // Close to the middle of what is seen of it.
        const [cx, cy] = [cells.reduce((s, c) => s + xOf(c), 0) / cells.length, cells.reduce((s, c) => s + yOf(c), 0) / cells.length];
        const far = (c: number) => distance(xOf(c), yOf(c), cx, cy) - Math.min(room[c]!, need * 1.5);
        const i = cells.sort((a, b) => far(a) - far(b)).find((c) => free(xOf(c), yOf(c), wish.radius));
        return i === undefined ? [] : [{ name, i }];
      })[0];
    if (on) bubbles.push({ key: wish.key, id: on.name, x: xOf(on.i), y: yOf(on.i), radius: wish.radius });
    else later.push({ wish, spots: spots.sort((a, b) => room[b.i]! - room[a.i]!).slice(0, 6) });
  }

  // Least room first: the others have more to choose from.
  later.sort((a, b) => room[a.spots[0]!.i]! - room[b.spots[0]!.i]!);
  const paper: number[] = [];
  const stride = Math.max(1, Math.round(1.2 / cell));
  const smallest = Math.min(...wishes.map((w) => w.radius)) + gap * 0.5;
  for (let r = 0; r < rows; r += stride) for (let c = 0; c < columns; c += stride) if (id[r * columns + c] === 0 && room[r * columns + c]! >= smallest) paper.push(r * columns + c);

  for (const { wish, spots } of later) {
    let best: { bubble: Bubble; cost: number } | null = null;
    for (const spot of spots) {
      const target: Point = [xOf(spot.i), yOf(spot.i)];
      for (const i of paper) {
        if (room[i]! < wish.radius + gap * 0.5) continue;
        const [x, y] = [xOf(i), yOf(i)];
        const length = distance(x, y, ...target);
        if (length < wish.radius + 1.5) continue;
        const cost = length - Math.min(room[spot.i]!, 3) * 2;
        if (best && cost >= best.cost) continue;
        if (!free(x, y, wish.radius)) continue;
        const clear = bubbles.every(
          (b) => toSegment(b.x, b.y, [x, y], target) >= b.radius + gap && (!b.target || !crosses([x, y], target, [b.x, b.y], [b.target.x, b.target.y])),
        );
        if (clear) best = { cost, bubble: { key: wish.key, id: spot.id, x, y, radius: wish.radius, target: { x: target[0], y: target[1] } } };
      }
    }
    if (best) bubbles.push(best.bubble);
    else hidden.push(wish.key);
  }
  return { bubbles, hidden };
}
