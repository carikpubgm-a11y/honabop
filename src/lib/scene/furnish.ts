import type { FurnitureBuild, Part, SpecOf } from "@/lib/contracts";
import { kindOf } from "@/lib/contracts";
import type { Random } from "./random";
import type { Box, Thing, ThingKind } from "./types";

/**
 * Things with one right place: the screen over a TV cabinet, the sink and hob
 * in a worktop, a laptop on a desk. Never made by the workshop, so they are
 * decoration here and never a line in the parts list.
 */
export function furnish(build: FurnitureBuild, random: Random): Thing[] {
  const { spec } = build;
  switch (kindOf(spec)) {
    case "tv":
      return living(build, spec as SpecOf<"tv">, random);
    case "desk":
      return study(build, random);
    case "kitchen":
      return kitchen(build, spec as SpecOf<"kitchen">, random);
    default:
      return [];
  }
}

const thing = (kind: ThingKind, random: Random, box: Box): Thing => ({
  kind,
  seed: random.seed(),
  x: Math.round(box.x),
  y: Math.round(box.y),
  z: Math.round(box.z),
  w: Math.round(box.w),
  h: Math.round(box.h),
  d: Math.round(box.d),
});

const top = (part: Part) => part.y + part.h;
const front = (part: Part) => part.z + part.d;

/** A 16:9 picture with a thin rim. */
export function screenSize(inches: number): { w: number; h: number } {
  const diagonal = inches * 25.4;
  return { w: Math.round((diagonal * 16) / Math.hypot(16, 9)) + 10, h: Math.round((diagonal * 9) / Math.hypot(16, 9)) + 14 };
}

function living(build: FurnitureBuild, spec: SpecOf<"tv">, random: Random): Thing[] {
  if (spec.screen === 0) return [];
  const { w, h } = screenSize(spec.screen);
  const above = build.parts.filter((part) => part.y >= spec.lowHeight + h).reduce((low, part) => Math.min(low, part.y), Infinity);
  // On the wall, eyes of a sitting person at about its middle.
  const gap = Math.min(260, Math.max(20, (above === Infinity ? 520 : above - spec.lowHeight) - h) / 2);
  const x = (spec.width - w) / 2;
  const bar = Math.min(950, w - 100);
  return [
    thing("screen", random, { x, y: spec.lowHeight + gap, z: 4, w, h, d: 58 }),
    ...(gap >= 80 ? [thing("soundbar", random, { x: (spec.width - bar) / 2, y: spec.lowHeight, z: Math.max(90, spec.depth * 0.32), w: bar, h: 62, d: 88 })] : []),
  ];
}

function study(build: FurnitureBuild, random: Random): Thing[] {
  const desk = build.parts.find((part) => part.name === "worktop");
  if (!desk) return [];
  const y = top(desk);
  // Under a hutch there is less room for the lamp.
  const above = build.parts.filter((part) => part.y > y + 60).reduce((low, part) => Math.min(low, part.y), Infinity);
  const middle = desk.x + desk.w / 2;
  const near = front(desk);
  const out = [
    thing("laptop", random, { x: middle - 165, y, z: near - 380, w: 330, h: 225, d: 300 }),
    thing("mug", random, { x: middle + 235, y, z: near - 270, w: 118, h: 92, d: 84 }),
    thing("pencils", random, { x: desk.x + 95, y, z: desk.z + 130, w: 84, h: 190, d: 84 }),
  ];
  if (above - y > 520) {
    out.push(thing("lamp", random, { x: desk.x + desk.w - 330, y, z: desk.z + 60, w: 250, h: 450, d: 250 }));
    if (desk.w >= 1700) out.push(thing("book-stack", random, { x: desk.x + 260, y, z: desk.z + 110, w: 240, h: 95, d: 180 }));
  }
  return out;
}

/** Left edge of every module: widths in a row add up to the whole. */
function starts(modules: readonly { width: number }[]): number[] {
  let x = 0;
  return modules.map(({ width }) => (x += width) - width);
}

function kitchen(build: FurnitureBuild, spec: SpecOf<"kitchen">, random: Random): Thing[] {
  const { parts } = build;
  const worktops = parts.filter((part) => part.name === "worktop");
  const board = worktops[0];
  if (!board) return [];
  const y = spec.counterHeight;
  const under = board.y;
  const out: Thing[] = [];
  const busy: [number, number][] = [];
  const xs = starts(spec.lower);
  const fronts = parts.filter((part) => (part.name === "door" || part.name === "drawer-front") && top(part) <= y);
  const face = Math.max(...fronts.map(front), spec.depth - 20);
  const foot = parts.find((part) => part.name === "plinth");
  const floor = foot ? top(foot) : 100;

  for (const [i, { type, width }] of spec.lower.entries()) {
    const x = xs[i]!;
    const middle = x + width / 2;
    if (type === "sink") {
      const w = Math.min(560, width - 110);
      out.push(thing("sink", random, { x: middle - w / 2, y: y - 185, z: board.z + 105, w, h: 185, d: 420 }));
      busy.push([middle - w / 2 - 60, middle + w / 2 + 60]);
    }
    if (type === "hob" || type === "oven") {
      const w = Math.min(585, width - 15);
      out.push(thing("hob", random, { x: middle - w / 2, y, z: board.z + 55, w, h: 5, d: 510 }));
      busy.push([middle - w / 2 - 80, middle + w / 2 + 80]);
    }
    if (type === "oven" || type === "dishwasher") {
      // Whatever the fronts of this module leave open is the machine's own face.
      const own = fronts.filter((part) => part.x + part.w / 2 > x && part.x + part.w / 2 < x + width).sort((a, b) => a.y - b.y);
      let from = floor;
      let best: [number, number] = [floor, floor];
      for (const [low, high] of [...own.map((part) => [part.y, top(part)] as const), [under, under] as const]) {
        if (low - from > best[1] - best[0]) best = [from, low];
        from = Math.max(from, high);
      }
      if (best[1] - best[0] > 350) out.push(thing(type, random, { x: x + 3, y: best[0] + 3, z: 60, w: width - 6, h: best[1] - best[0] - 6, d: face - 60 }));
    }
  }

  const uppers = starts(spec.upper);
  for (const [i, { type, width }] of spec.upper.entries()) {
    if (type !== "hood") continue;
    const x = uppers[i]!;
    const own = parts.filter((part) => part.y > y + 200 && part.name !== "backsplash" && part.x + part.w / 2 > x && part.x + part.w / 2 < x + width);
    const low = own.reduce((least, part) => Math.min(least, part.y), spec.height);
    out.push(thing("hood", random, { x: x + 4, y: low - 58, z: 25, w: width - 8, h: 57, d: spec.upperDepth + 60 }));
  }

  // On the worktop, against the wall, between sink and hob.
  const back = board.z + 45;
  const wanted: [ThingKind, number, number, number][] = random.chance(0.5)
    ? [["boards", 330, 400, 130], ["jars", 330, 210, 100], ["kettle", 250, 240, 190], ["fruit", 280, 130, 280], ["plant", 210, 270, 210]]
    : [["kettle", 250, 240, 190], ["boards", 330, 400, 130], ["fruit", 280, 130, 280], ["jars", 330, 210, 100], ["plant", 210, 270, 210]];
  let x = board.x + 60;
  const end = worktops.reduce((far, part) => Math.max(far, part.x + part.w), 0) - 50;
  for (const [kind, w, h, d] of wanted) {
    for (const [from, to] of busy) if (x + w > from && x < to) x = to;
    if (x + w > end) break;
    out.push(thing(kind, random, { x, y, z: back, w, h, d }));
    x += w + random.between(70, 240);
  }
  return out;
}
