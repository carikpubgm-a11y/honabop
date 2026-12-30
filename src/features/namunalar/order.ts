import { FURNITURE_KINDS, kindOf, type Sample } from "@/lib/contracts";

/** One of each kind in turn, so that the gallery does not open with nine wardrobes. */
export function mixKinds(samples: readonly Sample[]): Sample[] {
  const place = new Map<Sample, number>();
  for (const [k, kind] of FURNITURE_KINDS.entries()) {
    const own = samples.filter((sample) => kindOf(sample.spec) === kind);
    // Nine wardrobes and three desks are both spread over the whole list, no kind on the same spot as another.
    own.forEach((sample, i) => place.set(sample, (i + 0.5) / own.length + k * 0.04));
  }
  return [...samples].sort((a, b) => place.get(a)! - place.get(b)!);
}

/** Spreads the big pictures evenly between the others: the first one opens the list. */
export function withWide<T>(wide: readonly T[], rest: readonly T[]): T[] {
  const step = Math.ceil(rest.length / Math.max(1, wide.length));
  return [...wide.flatMap((item, i) => [item, ...rest.slice(i * step, (i + 1) * step)]), ...rest.slice(wide.length * step)];
}
