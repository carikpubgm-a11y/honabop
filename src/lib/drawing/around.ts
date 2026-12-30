import type { Bubble, BubbleWish } from "./bubbles";
import type { Seen } from "./view";

export interface Slot {
  x: number;
  y: number;
  /** Added to the length of its line: places that are used only when the others are full. */
  extra?: number;
}

/** Straight rows of places around a picture, after ISO 6433: columns at the sides first. */
export function slotsAround(width: number, height: number, inset: number, step: number): Slot[] {
  const line = (length: number) => {
    const count = Math.max(1, Math.floor((length - 2 * inset) / step) + 1);
    const start = (length - (count - 1) * step) / 2;
    return Array.from({ length: count }, (_, i) => start + i * step);
  };
  const across = line(width - 2 * step).map((x) => x + step);
  return [
    ...line(height).flatMap((y) => [{ x: inset, y }, { x: width - inset, y }]),
    ...across.flatMap((x) => [{ x, y: inset, extra: 45 }, { x, y: height - inset, extra: 45 }]),
  ];
}

/**
 * Gives every number a place in the rows so that all lines together are the
 * shortest. Then no two of them cross: exchanging the places of two crossed
 * lines would make both shorter.
 */
export function placeAround(seen: Seen, wishes: BubbleWish[], slots: Slot[]): { bubbles: Bubble[]; hidden: string[] } {
  const { columns, cell, x0, y0, id, room } = seen;
  const indexOf = new Map(seen.ids.map((name, i) => [name, i + 1]));
  const owner = new Int32Array(seen.ids.length + 1).fill(-1);
  wishes.forEach((wish, i) => wish.ids.forEach((name) => indexOf.has(name) && (owner[indexOf.get(name)!] = i)));

  const best = new Float32Array(wishes.length);
  for (let i = 0; i < id.length; i++) if (owner[id[i]!]! >= 0) best[owner[id[i]!]!] = Math.max(best[owner[id[i]!]!]!, room[i]!);
  // Spots that are clearly inside of what they point at.
  const spots: number[][] = wishes.map(() => []);
  for (let i = 0; i < id.length; i++) {
    const own = owner[id[i]!]!;
    if (own >= 0 && room[i]! >= Math.min(1.1, best[own]! * 0.8)) spots[own]!.push(i);
  }
  const shown = wishes.map((_, i) => i).filter((i) => best[i]! >= 0.2);
  const spotAt = (i: number) => [x0 + ((i % columns) + 0.5) * cell, y0 + (Math.floor(i / columns) + 0.5) * cell] as const;
  const near = shown.map((own) =>
    slots.map(({ x, y, extra = 0 }) => {
      let [least, spot] = [Infinity, 0];
      const all = spots[own]!;
      const skip = Math.max(1, Math.floor(all.length / 400));
      for (let k = 0; k < all.length; k += skip) {
        const [sx, sy] = spotAt(all[k]!);
        const far = Math.hypot(sx - x, sy - y);
        if (far < least) [least, spot] = [far, all[k]!];
      }
      return { cost: least + extra, spot };
    }),
  );
  const chosen = assign(near.map((row) => row.map(({ cost }) => cost)));
  const bubbles = shown.map((own, i): Bubble => {
    const { spot } = near[i]![chosen[i]!]!;
    const { x, y } = slots[chosen[i]!]!;
    const [tx, ty] = spotAt(spot);
    return { key: wishes[own]!.key, id: seen.ids[id[spot]! - 1]!, x, y, radius: wishes[own]!.radius, target: { x: tx, y: ty } };
  });
  return { bubbles, hidden: wishes.filter((_, i) => !shown.includes(i)).map(({ key }) => key) };
}

/** The cheapest pairing of rows with columns (Hungarian method). Needs at least as many columns as rows. */
export function assign(cost: number[][]): number[] {
  const [rows, columns] = [cost.length, cost[0]?.length ?? 0];
  const u = new Float64Array(rows + 1);
  const v = new Float64Array(columns + 1);
  const rowOf = new Int32Array(columns + 1);
  const way = new Int32Array(columns + 1);
  for (let row = 1; row <= rows; row++) {
    rowOf[0] = row;
    let at = 0;
    const least = new Float64Array(columns + 1).fill(Infinity);
    const used = new Uint8Array(columns + 1);
    do {
      used[at] = 1;
      const own = rowOf[at]!;
      let [delta, next] = [Infinity, 0];
      for (let j = 1; j <= columns; j++) {
        if (used[j]) continue;
        const reduced = cost[own - 1]![j - 1]! - u[own]! - v[j]!;
        if (reduced < least[j]!) [least[j], way[j]] = [reduced, at];
        if (least[j]! < delta) [delta, next] = [least[j]!, j];
      }
      for (let j = 0; j <= columns; j++) {
        if (used[j]) {
          u[rowOf[j]!]! += delta;
          v[j]! -= delta;
        } else least[j]! -= delta;
      }
      at = next;
    } while (rowOf[at] !== 0);
    do {
      const before = way[at]!;
      rowOf[at] = rowOf[before]!;
      at = before;
    } while (at !== 0);
  }
  const chosen = new Array<number>(rows).fill(-1);
  for (let j = 1; j <= columns; j++) if (rowOf[j]) chosen[rowOf[j]! - 1] = j - 1;
  return chosen;
}
