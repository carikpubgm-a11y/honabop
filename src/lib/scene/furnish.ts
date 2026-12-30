import type { FurnitureBuild, Part, SpecOf } from "@/lib/contracts";
import { kindOf } from "@/lib/contracts";
import { appliancesOf } from "@/lib/engine";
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
    case "chest":
      // Next to a bed stands a lamp.
      return spec.width > 600 ? [] : [thing("lamp", random, { x: 30, y: spec.height, z: spec.depth / 2 - 115, w: 230, h: 420, d: 230 })];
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

function living(build: FurnitureBuild, spec: SpecOf<"tv">, random: Random): Thing[] {
  const place = appliancesOf(build).find((item) => item.type === "screen");
  if (!place) return [];
  const bar = Math.min(950, place.w - 100);
  return [
    thing("screen", random, { ...place, z: 4, d: 58 }),
    ...(place.y - spec.lowHeight >= 75 ? [thing("soundbar", random, { x: (spec.width - bar) / 2, y: spec.lowHeight, z: Math.max(90, spec.depth * 0.32), w: bar, h: 62, d: 88 })] : []),
  ];
}

function study(build: FurnitureBuild, random: Random): Thing[] {
  const desk = build.parts.find((part) => part.name === "worktop");
  if (!desk) return [];
  const y = top(desk);
  // A hutch takes the back of the desk, everything else stands in front of it.
  const hutch = build.parts.filter((part) => part.y >= y);
  const back = Math.max(desk.z, ...hutch.map(front));
  const near = front(desk);
  const middle = desk.x + desk.w / 2;
  const deep = Math.min(300, near - back - 20);
  const out = [
    thing("laptop", random, { x: middle - 165, y, z: near - 40 - deep, w: 330, h: 225, d: deep }),
    thing("mug", random, { x: middle + 235, y, z: near - 200, w: 118, h: 92, d: 84 }),
    thing("pencils", random, { x: desk.x + 95, y, z: back + 60, w: 84, h: 190, d: 84 }),
  ];
  if (hutch.length === 0) {
    out.push(thing("lamp", random, { x: desk.x + desk.w - 330, y, z: desk.z + 60, w: 250, h: 450, d: 250 }));
    if (desk.w >= 1700) out.push(thing("book-stack", random, { x: desk.x + 260, y, z: desk.z + 110, w: 240, h: 95, d: 180 }));
  }
  return out;
}

function kitchen(build: FurnitureBuild, spec: SpecOf<"kitchen">, random: Random): Thing[] {
  const { parts } = build;
  const worktops = parts.filter((part) => part.name === "worktop");
  const board = worktops[0];
  if (!board) return [];
  const y = spec.counterHeight;
  const out: Thing[] = [];
  const busy: [number, number][] = [];
  const fronts = parts.filter((part) => ["door", "drawer-front", "filler"].includes(part.name) && top(part) <= y);
  const face = Math.max(...fronts.map(front), spec.depth - 20);
  // Machines stand between the boards: only their face, in line with the doors, is seen.
  const body = Math.max(...parts.filter((part) => part.name === "side" && top(part) <= y).map(front), face - 22);

  for (const place of appliancesOf(build)) {
    const { type, x, w } = place;
    if (type === "sink") out.push(thing(type, random, place));
    // The glass lies on the worktop and covers the edge of its hole.
    if (type === "hob") out.push(thing(type, random, { x: x - 12, y, z: place.z - 10, w: w + 24, h: 5, d: place.d + 20 }));
    if (type === "sink" || type === "hob") busy.push([x - 80, x + w + 80]);
    if (type === "hood") out.push(thing(type, random, { ...place, x: x + 4, z: 5, w: w - 8, d: place.d - 5 }));
    if (type === "oven") {
      // Its face covers the edges of the cabinet, down to the strip below it.
      const strip = Math.max(...fronts.filter((part) => part.x + part.w / 2 > x && part.x + part.w / 2 < x + w).map(top), place.y - 13);
      const side = parts.find((part) => part.name === "side")!.w - 3;
      out.push(thing(type, random, { x: x - side, y: strip + 3, z: body, w: w + 2 * side, h: board.y - strip - 6, d: face - body }));
    }
    if (type === "dishwasher") out.push(thing(type, random, { x: x + 3, y: place.y + 3, z: body, w: w - 6, h: place.h - 6, d: face - body }));
  }

  // On the worktop, against the wall: each free stretch gets what fits it, big things first.
  const end = worktops.reduce((far, part) => Math.max(far, part.x + part.w), 0) - 50;
  const stretches: [number, number][] = [];
  let from = board.x + 50;
  for (const [low, high] of [...busy.sort((a, b) => a[0] - b[0]), [end, end] as [number, number]]) {
    if (low - from > 200) stretches.push([from, low]);
    from = Math.max(from, high);
  }
  const wanted: [ThingKind, number, number, number][] = [["boards", 330, 400, 130], ["kettle", 250, 240, 190], ["fruit", 280, 130, 280], ["jars", 330, 210, 100], ["plant", 210, 270, 210]];
  if (random.chance(0.5)) wanted.reverse();
  for (const [low, high] of stretches.sort((a, b) => b[1] - b[0] - (a[1] - a[0]))) {
    let x = low + 10;
    for (let i = 0; i < wanted.length; ) {
      const [kind, w, h, d] = wanted[i]!;
      if (x + w > high) {
        i++;
        continue;
      }
      out.push(thing(kind, random, { x, y, z: board.z + 45, w, h, d }));
      wanted.splice(i, 1);
      x += w + random.between(40, 130);
    }
  }
  return out;
}
