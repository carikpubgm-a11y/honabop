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
  mode: "parts" | "hardware";
  /** The chosen number or key: gets its place first and a bigger bubble. */
  chosen: number | string | null;
  /** On a phone only a few numbers fit between fingers. */
  few: boolean;
  /** Part of the canvas free of words, px. */
  area: { x: number; y: number; w: number; h: number };
}

const RADIUS = 14;
const FEW = 6;

/** Bubbles over the 3D picture. Same rule as on paper: a number touches only its own part. */
export function labelsFor(world: World, { build, parts, mode, chosen, few, area }: Wanted): Label[] {
  const solids: Solid[] = [];
  for (const part of build.parts) {
    const o = world.offset(part.id);
    if (o) solids.push(solidOf(part.id, part, o));
  }
  if (mode === "hardware")
    for (const item of build.hardwareItems)
      // Some copies are enough to point at; all of them would only slow a phone down.
      for (const place of thin(item.places, item.key === chosen ? 40 : 14)) {
        const o = world.offset(place.id);
        if (o) for (const box of boxesOf(item, place)) solids.push(solidOf(place.id, box, o));
      }
  const { order } = paintOrder(solids, { project: world.project, eye: { at: world.eye() } });
  const seen = look(order, area, few ? 2.5 : 3);

  const wishes: BubbleWish[] =
    mode === "parts"
      ? parts.map((row) => ({ key: String(row.no), ids: row.partIds, radius: row.no === chosen ? RADIUS + 5 : RADIUS }))
      : build.hardwareItems.map((item) => ({ key: item.key, ids: item.places.map((p) => p.id), radius: item.key === chosen ? RADIUS + 5 : RADIUS }));
  const first = wishes.filter((w) => w.key === String(chosen));
  let rest = wishes.filter((w) => w.key !== String(chosen));
  if (few) rest = biggest(rest, seen).slice(0, FEW - first.length);
  const { bubbles } = placeBubbles(seen, [...first, ...rest], { gap: 3, minSpot: mode === "parts" ? 2 : 1, must: (key) => key === String(chosen) });
  const letters = new Map(build.hardwareItems.map((item, i) => [item.key, letterOf(i)]));
  return bubbles.map(({ key, x, y, radius, target }) => ({
    key,
    text: mode === "parts" ? key : letters.get(key)!,
    ...(mode === "parts" ? { no: Number(key) } : { hardware: key }),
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

