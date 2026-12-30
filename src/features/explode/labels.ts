import type { FurnitureBuild, NumberedPart } from "@/lib/contracts";
import { placeBubbles, type BubbleWish } from "@/lib/drawing/bubbles";
import { look, paintOrder, solidOf, type Solid } from "@/lib/drawing/view";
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
  /** Buttons over the picture, px: no number may lie under them. */
  avoid?: { x: number; y: number; w: number; h: number };
}

const RADIUS = 14;
/** Free way between a line and the dot of another number, px. */
const KEEP = 8;

/** Bubbles over the 3D picture. Same rule as on paper: a number touches only its own part. */
export function labelsFor(world: World, { build, parts, extra, mode, step, chosen, few, area, avoid }: Wanted): Label[] {
  const solids: Solid[] = [];
  for (const part of build.parts) {
    const o = world.offset(part.id);
    if (o) solids.push(solidOf(part.id, part, o));
  }
  const inStep = new Map(extra.map(({ key, placeIds }) => [key, new Set(placeIds)]));
  if (mode === "hardware" || extra.length > 0)
    for (const item of build.hardwareItems)
      // Some copies are enough to point at; all of them would only slow a phone down.
      for (const place of thin(mode === "hardware" ? item.places : item.places.filter((p) => inStep.get(item.key)?.has(p.id)), item.key === chosen ? 40 : 14)) {
        const o = world.offset(place.id);
        if (o) for (const box of boxesOf(item, place)) solids.push(solidOf(place.id, box, o));
      }
  const { order } = paintOrder(solids, { project: world.project, eye: { at: world.eye() } });
  const seen = look(order, area, area.w < 640 ? 2.5 : 2);

  if (avoid)
    for (let i = 0; i < seen.room.length; i++) {
      const [x, y] = [seen.x0 + (i % seen.columns) * seen.cell, seen.y0 + Math.floor(i / seen.columns) * seen.cell];
      if (x > avoid.x - RADIUS && x < avoid.x + avoid.w + RADIUS && y > avoid.y - RADIUS && y < avoid.y + avoid.h + RADIUS) seen.room[i] = 0;
    }

  const wishes: BubbleWish[] =
    mode === "parts"
      ? [
          ...parts.map((row) => ({ key: String(row.no), ids: row.partIds, radius: row.no === chosen ? RADIUS + 5 : RADIUS })),
          ...extra.map(({ key, placeIds }) => ({ key, ids: placeIds, radius: RADIUS - 1 })),
        ]
      : build.hardwareItems.map((item) => ({ key: item.key, ids: item.places.map((p) => p.id), radius: item.key === chosen ? RADIUS + 5 : RADIUS }));
  const first = wishes.filter((w) => w.key === String(chosen));
  const rest = wishes.filter((w) => w.key !== String(chosen));
  const waiting = extra.length > 0 ? rest : biggest(rest, seen);
  const all = first.length + waiting.length <= few;
  const place = (wishes: BubbleWish[]) => placeBubbles(seen, wishes, { gap: 3, minSpot: 1, keep: KEEP, over: 8, solid: mode === "parts" && !step, ...(chosen !== null && { lead: String(chosen) }), grid: 6, longest: area.w < 640 ? (all ? 100 : 64) : all && mode === "parts" ? 190 : 130, must: (key) => key === String(chosen) });
  // A number without a good place gives its turn to the next largest part.
  let own = [...first, ...waiting.splice(0, few - first.length)];
  let { bubbles, hidden } = place(own);
  for (let round = 0; round < 4 && hidden.length > 0 && waiting.length > 0; round++) {
    own = [...own.filter((w) => !hidden.includes(w.key)), ...waiting.splice(0, hidden.length)];
    ({ bubbles, hidden } = place(own));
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

