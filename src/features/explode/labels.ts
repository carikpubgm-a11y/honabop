import type { FurnitureBuild, NumberedPart } from "@/lib/contracts";
import { placeBubbles, type BubbleWish } from "@/lib/drawing/bubbles";
import { look, paintOrder, solidOf, stamp, type Solid } from "@/lib/drawing/view";
import { boxesOf, letterOf } from "@/lib/explode/shapes";
import type { World } from "./world";

export interface Label {
  key: string;
  text: string;
  /** Number of a part or key of a kind of fastener. */
  no?: number;
  hardware?: string;
  x: number;
  y: number;
  radius: number;
  target?: { x: number; y: number };
  /** Something stands in front of it: the ring shows where it is. */
  behind?: boolean;
}

interface Wanted {
  build: FurnitureBuild;
  parts: NumberedPart[];
  /** Fasteners of the step that is shown, after its boards. */
  extra: { key: string; placeIds: string[] }[];
  mode: "parts" | "hardware";
  /** One step of the assembly: what stands already may be crossed by lines. */
  step: boolean;
  /** The chosen number or key: gets its place first and a bigger bubble. */
  chosen: number | string | null;
  /** How many numbers at most. */
  few: number;
  /** Part of the canvas free of words, px. */
  area: { x: number; y: number; w: number; h: number };
  /** Buttons and words over the picture, px: no number may lie under them. */
  avoid?: { x: number; y: number; w: number; h: number }[];
}

const LARGE = 14;
const SMALL = 12;
const SMALLEST = 10.5;
/** Free way between a line and the dot of another number, px. */
const KEEP = 8;

/** Bubbles over the 3D picture. Same rule as on paper: a number touches only its own part. */
export function labelsFor(world: World, { build, parts, extra, mode, step, chosen, few, area, avoid = [] }: Wanted): Label[] {
  // Smaller on a phone, where more of them have to find a place. They are not the only way: every part is in the list as well.
  const RADIUS = area.w < 640 ? SMALL : LARGE;
  const solids: Solid[] = [];
  for (const part of build.parts) {
    const o = world.offset(part.id);
    if (o) solids.push(solidOf(part.id, part, o));
  }
  const inStep = new Map(extra.map(({ key, placeIds }) => [key, new Set(placeIds)]));
  if (mode === "hardware" || extra.length > 0)
    for (const item of build.hardwareItems)
      // Some copies are enough to point at; all of them would only slow a phone down.
      for (const place of thin(mode === "hardware" ? item.places : item.places.filter((p) => inStep.get(item.key)?.has(p.id)), item.key === chosen || step ? 40 : 14)) {
        const o = world.offset(place.id);
        if (o) for (const box of boxesOf(item, place)) solids.push(solidOf(place.id, box, o));
      }
  const { order } = paintOrder(solids, { project: world.project, eye: { at: world.eye() } });
  // Screws of a step are thinner than the points looked at otherwise.
  const seen = look(order, area, step ? 1.25 : area.w < 640 ? 2.5 : 2);

  for (const box of avoid)
    for (let i = 0; i < seen.room.length; i++) {
      const [x, y] = [seen.x0 + (i % seen.columns) * seen.cell, seen.y0 + Math.floor(i / seen.columns) * seen.cell];
      if (x > box.x - RADIUS && x < box.x + box.w + RADIUS && y > box.y - RADIUS && y < box.y + box.h + RADIUS) seen.room[i] = 0;
    }

  const here = ({ ids }: BubbleWish) => ids.some((id) => world.offset(id) !== null);
  const every: BubbleWish[] =
    mode === "parts"
      ? [
          ...parts.map((row) => ({ key: String(row.no), ids: row.partIds, radius: row.no === chosen ? RADIUS + 5 : RADIUS })),
          ...extra.map(({ key, placeIds }) => ({ key, ids: placeIds, radius: RADIUS - 1 })),
        ]
      : build.hardwareItems.map((item) => ({ key: item.key, ids: item.places.map((p) => p.id), radius: item.key === chosen ? RADIUS + 5 : RADIUS }));
  // One row of a kitchen: numbers of the other row have nothing to point at.
  const wishes = every.filter(here);
  const first = wishes.filter((w) => w.key === String(chosen));
  const rest = wishes.filter((w) => w.key !== String(chosen));
  const waiting = extra.length > 0 ? rest : biggest(rest, seen);
  const complete = first.length + waiting.length <= few;
  const place = (wishes: BubbleWish[], all = false, eager = false) => placeBubbles(seen, wishes, { gap: 3, minSpot: all ? 0.3 : eager ? 0.6 : 1, keep: eager ? 5 : KEEP, over: 8, solid: mode === "parts" && !step, ...(chosen !== null && { lead: String(chosen) }), grid: 6, longest: area.w < 640 ? (eager ? 150 : complete ? 100 : 64) : complete && mode === "parts" ? 190 : 130, must: (key) => all || key === String(chosen) });
  // A number without a good place gives its turn to the next largest part.
  let own = [...first, ...waiting.splice(0, few - first.length)];
  let { bubbles, hidden } = place(own);
  for (let round = 0; round < 4 && hidden.length > 0 && waiting.length > 0; round++) {
    own = [...own.filter((w) => w.key === String(chosen) || !hidden.includes(w.key)), ...waiting.splice(0, hidden.length)];
    ({ bubbles, hidden } = place(own));
  }
  // All but a few found a place: a little smaller, these fit on their own part.
  if (!step && complete && hidden.length > 0 && hidden.length <= 4) {
    own = own.map((w) => (hidden.includes(w.key) ? { ...w, radius: Math.min(w.radius, SMALLEST) } : w));
    const more = place(own);
    if (more.hidden.length < hidden.length) ({ bubbles, hidden } = more);
  }
  // Still not: all of them smaller, with longer lines and less of a part to point at.
  if (!step && complete && mode === "parts" && hidden.length > 0 && hidden.length <= 4) {
    const all = own.map((w) => ({ ...w, radius: Math.min(w.radius, w.key === String(chosen) ? w.radius : SMALLEST) }));
    const more = place(all, false, true);
    if (more.hidden.length < hidden.length) ({ bubbles, hidden } = more);
  }
  // In a step every number of the list is on the picture, if need be with a longer line. What was chosen always is.
  const asked = () => (step ? hidden : hidden.filter((key) => key === String(chosen)));
  const behind = new Set<string>();
  const taken = new Set<number>();
  if (step && hidden.length > 0) ({ bubbles, hidden } = place(own, true));
  // A handle screw sits behind the front it holds: the ring then shows where, and is dashed.
  // Twice: the spot of one may lie on the last that was seen of another.
  for (let round = 0; round < 2 && asked().length > 0; round++) {
    for (const key of asked()) {
      const ids = wishes.find((w) => w.key === key)!.ids;
      const some = thin(solids.filter((s) => ids.includes(s.id)), 5);
      if (some.filter((s) => stamp(seen, s, world.project, taken)).length > 0) behind.add(key);
    }
    ({ bubbles, hidden } = place(own, step));
  }
  const letters = new Map(build.hardwareItems.map((item, i) => [item.key, letterOf(i)]));
  return bubbles.map(({ key, x, y, radius, target }) => ({
    key,
    text: letters.get(key) ?? key,
    ...(letters.has(key) ? { hardware: key } : { no: Number(key) }),
    x,
    y,
    radius,
    ...(target && { target }),
    ...(behind.has(key) && { behind: true }),
  }));
}

function thin<T>(list: T[], count: number): T[] {
  if (list.length <= count) return list;
  return Array.from({ length: count }, (_, i) => list[Math.floor((i * list.length) / count)]!);
}

/** Things with the most room of their own first: their numbers cover nothing. */
function biggest(wishes: BubbleWish[], { id, ids, room }: ReturnType<typeof look>): BubbleWish[] {
  const best = new Map<string, number>();
  for (let i = 0; i < id.length; i++) {
    if (id[i] === 0) continue;
    const name = ids[id[i]! - 1]!;
    if (room[i]! > (best.get(name) ?? 0)) best.set(name, room[i]!);
  }
  const score = (w: BubbleWish) => Math.max(0, ...w.ids.map((name) => best.get(name) ?? 0));
  return [...wishes].sort((a, b) => score(b) - score(a));
}

