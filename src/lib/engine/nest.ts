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

/** Pieces placed while improving a layout: the time limit, but deterministic. */
const EFFORT_PER_PIECE = 60;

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

function solve(problem: Problem): Bin[] {
  const { a, b, length, width } = problem;
  const area = a.map((value, i) => value * b[i]!);
  const totalArea = area.reduce((sum, value) => sum + value, 0);
  const lowerBound = Math.ceil(totalArea / (length * width));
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
  let effort = EFFORT_PER_PIECE * a.length;
  while (effort > 0 && best.length > lowerBound) {
    best.sort((x, y) => y.used - x.used);
    const taken = Math.min(best.length, 2 + Math.floor(next() * 3));
    const chosen = new Set<number>();
    if (next() < 0.5) chosen.add(best.length - 1);
    while (chosen.size < taken) chosen.add(Math.floor(next() * best.length));
    const old = best.filter((_, i) => chosen.has(i));
    const pieces: number[] = [];
    for (const bin of old) for (let i = 0; i < bin.put.length; i += 5) pieces.push(bin.put[i]!);
    const key = keys[Math.floor(next() * keys.length)]!;
    const noise = new Map(pieces.map((i) => [i, key[i]! * (0.6 + next() * 0.8)]));
    pieces.sort((i, j) => noise.get(j)! - noise.get(i)! || i - j);
    effort -= pieces.length;
    const fit = FITS[Math.floor(next() * 3)]!;
    const packed = pack(problem, pieces, fit, SPLITS[Math.floor(next() * 4)]!, taken);
    if (packed && (packed.length < taken || score(packed) >= score(old))) {
      best = [...best.filter((_, i) => !chosen.has(i)), ...packed];
    }
  }
  return best.sort((x, y) => y.used - x.used);
}

export function nestSheets(
  pieces: NestPiece[],
  sheet: Sheet,
  { allowRotation = false }: { allowRotation?: boolean } = {},
): NestResult {
  const length = sheet.length - 2 * sheet.trim;
  const width = sheet.width - 2 * sheet.trim;
  const fits = ({ a, b }: NestPiece) =>
    a > 0 && b > 0 && ((a <= length && b <= width) || (allowRotation && b <= length && a <= width));
  const placeable = pieces.filter(fits);

  const bins =
    placeable.length === 0
      ? []
      : solve({
          a: placeable.map((p) => p.a + sheet.kerf),
          b: placeable.map((p) => p.b + sheet.kerf),
          length: length + sheet.kerf,
          width: width + sheet.kerf,
          rotate: allowRotation,
        });

  const sheets = bins.map(({ put }) => {
    const placements: NestPlacement[] = [];
    for (let i = 0; i < put.length; i += 5) {
      const piece = placeable[put[i]!]!;
      const w = put[i + 3]! - sheet.kerf;
      const h = put[i + 4]! - sheet.kerf;
      placements.push({
        ...piece,
        x: sheet.trim + put[i + 1]!,
        y: sheet.trim + put[i + 2]!,
        w,
        h,
        rotated: w !== piece.a || h !== piece.b,
      });
    }
    return { placements };
  });
  const cut = placeable.reduce((sum, { a, b }) => sum + a * b, 0);
  return {
    sheet,
    sheets,
    unplaced: pieces.filter((p) => !fits(p)),
    waste: sheets.length === 0 ? 0 : 1 - cut / (sheets.length * sheet.length * sheet.width),
  };
}
