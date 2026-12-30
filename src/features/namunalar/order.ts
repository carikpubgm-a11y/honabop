import { FURNITURE_KINDS, kindOf, type Sample } from "@/lib/contracts";

/** One of each kind in turn, so that the gallery does not open with nine wardrobes. */
export function mixKinds(samples: readonly Sample[]): Sample[] {
  const queues = FURNITURE_KINDS.map((kind) => samples.filter((sample) => kindOf(sample.spec) === kind));
  const list: Sample[] = [];
  for (let i = 0; list.length < samples.length; i++) for (const queue of queues) if (queue[i]) list.push(queue[i]!);
  return list;
}
