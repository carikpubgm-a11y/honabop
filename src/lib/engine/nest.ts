import type { NestPiece, NestPlacement, NestResult, Sheet } from "@/lib/contracts";

/**
 * Nesting for a panel saw: every free rectangle is split edge to edge, so each
 * layout can be sawn with straight through cuts only.
 *
 * Pieces and sheet are inflated by one kerf, which makes the blade width
 * disappear from the arithmetic.
 */
interface Bin {
  /** Free rectangles: x, y, w, h, x, y, w, h... */
  free: number[];
  /** Placed pieces: index, x, y, w, h... */
  put: number[];
  used: number;
}

interface Problem {
  a: number[];
  b: number[];
  length: number;
  width: number;
  rotate: boolean;
}

type Fit = 0 | 1 | 2;
type Split = 0 | 1 | 2 | 3;
const FITS: Fit[] = [0, 1, 2];
const SPLITS: Split[] = [0, 1, 2, 3];

/**
 * How many times each piece may be moved while a layout is being improved: a time
 * limit that gives the same result on every machine.
 */
export const EFFORT = { quick: 100, thorough: 1500 } as const;
/** Ceiling for big batches, about a second. */
const MAX_MOVES = 1_500_000;

function random(seed: number): () => number {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

/** Best-fit guillotine packing in the given order. null when it needs more than `maxBins`. */
function pack(problem: Problem, order: number[], fit: Fit, split: Split, maxBins: number): Bin[] | null {
  const { length, width, rotate } = problem;
  const bins: Bin[] = [];
  for (const piece of order) {
    const a = problem.a[piece]!;
    const b = problem.b[piece]!;
    const area = a * b;
    const turns = rotate && a !== b ? 2 : 1;
    let target: Bin | undefined;
    let at = -1;
    let turned = false;
    for (const bin of bins) {
      if (length * width - bin.used < area) continue;
      let best = Infinity;
      const { free } = bin;
      for (let i = 0; i < free.length; i += 4) {
        const freeW = free[i + 2]!;
        const freeH = free[i + 3]!;
        for (let turn = 0; turn < turns; turn++) {
          const restW = freeW - (turn ? b : a);
          const restH = freeH - (turn ? a : b);
          if (restW < 0 || restH < 0) continue;
          const score =
            fit === 0 ? freeW * freeH - area : fit === 1 ? Math.min(restW, restH) : Math.max(restW, restH);
          if (score < best) {
            best = score;
            at = i;
            turned = turn === 1;
          }
        }
      }
      if (best < Infinity) {
        target = bin;
        break;
      }
    }
    if (!target) {
      if (bins.length === maxBins) return null;
      target = { free: [0, 0, length, width], put: [], used: 0 };
      at = 0;
      turned = a > length || b > width;
      bins.push(target);
    }

    const w = turned ? b : a;
    const h = turned ? a : b;
    const [x, y, freeW, freeH] = target.free.splice(at, 4) as [number, number, number, number];
    target.put.push(piece, x, y, w, h);
    target.used += area;
    const restW = freeW - w;
    const restH = freeH - h;
    const alongLength = split === 0 ? restW < restH : split === 1 ? restW >= restH : split === 2;
    if (restW > 0) target.free.push(x + w, y, restW, alongLength ? h : freeH);
    if (restH > 0) target.free.push(x, y + h, alongLength ? freeW : w, restH);
  }
  return bins;
}

/** Fuller sheets score higher, so emptiness gathers on one sheet until it disappears. */
const score = (bins: Bin[]) => bins.reduce((sum, bin) => sum + bin.used ** 2, 0);

/**
 * Dual feasible functions: sizes that fit side by side still sum to at most 1
 * after the mapping, so the mapped area never exceeds the number of sheets.
 */
const DUAL_FUNCTIONS: ((size: number, full: number) => number)[] = [
  (size, full) => size / full,
  ...[1, 2, 3, 4, 5].map((k) => (size: number, full: number) => {
    const scaled = (k + 1) * size;
    return scaled % full === 0 ? size / full : Math.floor(scaled / full) / k;
  }),
  ...[0.1, 0.2, 0.3, 0.4].map((cut) => (size: number, full: number) => {
    const share = size / full;
    return share > 1 - cut ? 1 : share < cut ? 0 : share;
  }),
];

/** No layout can use fewer sheets. */
function minimumSheets({ a, b, length, width, rotate }: Problem): number {
  const lengthShares = (sizes: number[]) => DUAL_FUNCTIONS.map((f) => sizes.map((s) => (s > length ? Infinity : f(s, length))));
  const widthShares = (sizes: number[]) => DUAL_FUNCTIONS.map((f) => sizes.map((s) => (s > width ? Infinity : f(s, width))));
  const straight = [lengthShares(a), widthShares(b)] as const;
  const turned = rotate ? ([lengthShares(b), widthShares(a)] as const) : null;
  let bound = 1;
  for (let f = 0; f < DUAL_FUNCTIONS.length; f++) {
    for (let g = 0; g < DUAL_FUNCTIONS.length; g++) {
      let sum = 0;
      for (let i = 0; i < a.length; i++) {
        const share = product(straight[0][f]![i]!, straight[1][g]![i]!);
        sum += turned ? Math.min(share, product(turned[0][f]![i]!, turned[1][g]![i]!)) : share;
      }
      bound = Math.max(bound, Math.ceil(sum - 1e-9));
    }
  }
  return bound;
}

/** Infinity marks an orientation that does not fit, even if the other share is 0. */
const product = (x: number, y: number) => (x === Infinity || y === Infinity ? Infinity : x * y);

function solve(problem: Problem, effort: number): Bin[] {
  const { a, b } = problem;
  const area = a.map((value, i) => value * b[i]!);
  const lowerBound = minimumSheets(problem);
  const indices = a.map((_, i) => i);
  const keys = [area, b.map((value, i) => value * 1e4 + a[i]!), a.map((value, i) => value * 1e4 + b[i]!)];

  let best: Bin[] = [];
  let bestScore = -1;
  for (const key of keys) {
    const order = [...indices].sort((i, j) => key[j]! - key[i]! || i - j);
    for (const fit of FITS) {
      for (const split of SPLITS) {
        const bins = pack(problem, order, fit, split, bestScore < 0 ? Infinity : best.length);
        if (!bins) continue;
        const value = score(bins);
        if (bestScore < 0 || bins.length < best.length || value > bestScore) {
          best = bins;
          bestScore = value;
        }
        if (best.length === lowerBound) return best;
      }
    }
  }

  // Take a few sheets apart, repack them in a noisy order, keep what is not worse.
  const next = random(11);
  let moves = Math.min(MAX_MOVES, effort * a.length);
  while (moves > 0 && best.length > lowerBound) {
    best.sort((x, y) => y.used - x.used);
    const taken = Math.min(best.length, 2 + Math.floor(next() * 2));
    const chosen = new Set<number>();
    if (next() < 0.5) chosen.add(best.length - 1);
    while (chosen.size < taken) chosen.add(Math.floor(next() * best.length));
    const old = best.filter((_, i) => chosen.has(i));
    const pieces: number[] = [];
    for (const bin of old) for (let i = 0; i < bin.put.length; i += 5) pieces.push(bin.put[i]!);
    const key = keys[Math.floor(next() * keys.length)]!;
    const noise = new Map(pieces.map((i) => [i, key[i]! * (0.6 + next() * 0.8)]));
    pieces.sort((i, j) => noise.get(j)! - noise.get(i)! || i - j);
    moves -= pieces.length;
    const fit = FITS[Math.floor(next() * 3)]!;
    const packed = pack(problem, pieces, fit, SPLITS[Math.floor(next() * 4)]!, taken);
    if (packed && (packed.length < taken || score(packed) >= score(old))) {
      best = [...best.filter((_, i) => !chosen.has(i)), ...packed];
    }
  }
  return best.sort((x, y) => y.used - x.used);
}

/** Quoting nine variants asks for the same few layouts again and again. */
const solved = new Map<string, Bin[]>();
const MAX_SOLVED = 64;

function solveOnce(problem: Problem, effort: number): Bin[] {
  const { a, b, length, width, rotate } = problem;
  const key = [length, width, rotate, effort, a, b].join(";");
  let bins = solved.get(key);
  if (!bins) {
    bins = solve(problem, effort);
    if (solved.size === MAX_SOLVED) solved.delete(solved.keys().next().value!);
    solved.set(key, bins);
  }
  return bins;
}

export function nestSheets(
  pieces: NestPiece[],
  sheet: Sheet,
  { allowRotation = false, effort = EFFORT.quick }: { allowRotation?: boolean; effort?: number } = {},
): NestResult {
  const length = sheet.length - 2 * sheet.trim;
  const width = sheet.width - 2 * sheet.trim;
  const fits = ({ a, b }: NestPiece) =>
    a > 0 && b > 0 && ((a <= length && b <= width) || (allowRotation && b <= length && a <= width));
  // Sorted, so that the layout depends on the sizes and not on the order of the list.
  const placeable = pieces.filter(fits).sort((p, q) => q.a - p.a || q.b - p.b);

  const bins =
    placeable.length === 0
      ? []
      : solveOnce(
          {
            a: placeable.map((p) => p.a + sheet.kerf),
            b: placeable.map((p) => p.b + sheet.kerf),
            length: length + sheet.kerf,
            width: width + sheet.kerf,
            rotate: allowRotation,
          },
          effort,
        );

  const sheets = bins.map(({ put }) => ({
    placements: Array.from({ length: put.length / 5 }, (_, n): NestPlacement => {
      const [index, x, y, w, h] = put.slice(n * 5, n * 5 + 5) as [number, number, number, number, number];
      const piece = placeable[index]!;
      return {
        ...piece,
        x: sheet.trim + x,
        y: sheet.trim + y,
        w: w - sheet.kerf,
        h: h - sheet.kerf,
        rotated: w - sheet.kerf !== piece.a || h - sheet.kerf !== piece.b,
      };
    }),
  }));
  const cut = placeable.reduce((sum, { a, b }) => sum + a * b, 0);
  return {
    sheet,
    sheets,
    unplaced: pieces.filter((p) => !fits(p)),
    waste: sheets.length === 0 ? 0 : 1 - cut / (sheets.length * sheet.length * sheet.width),
  };
}
