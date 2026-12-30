import { kindOf, type FurnitureBuild, type FurnitureKind } from "@/lib/contracts";
import type { Cell } from "./cells";
import { furnish } from "./furnish";
import type { Random } from "./random";
import type { Thing, ThingKind } from "./types";

type Range = readonly [number, number];
/** Width, height and depth things have in life, mm. */
const SIZES: Partial<Record<ThingKind, readonly [Range, Range, Range]>> = {
  folded: [[270, 340], [110, 270], [270, 340]],
  basket: [[260, 380], [170, 250], [260, 340]],
  box: [[240, 340], [120, 210], [260, 350]],
  books: [[130, 420], [215, 290], [150, 215]],
  "book-stack": [[200, 250], [45, 130], [150, 190]],
  vase: [[90, 150], [170, 300], [90, 150]],
  branches: [[260, 380], [480, 580], [240, 320]],
  plant: [[190, 270], [220, 330], [190, 260]],
  bowl: [[210, 280], [75, 105], [210, 280]],
  frame: [[180, 280], [230, 350], [60, 80]],
  lamp: [[240, 300], [420, 520], [240, 300]],
  candle: [[65, 85], [85, 130], [65, 85]],
  suitcase: [[480, 620], [210, 250], [340, 420]],
  plates: [[230, 270], [70, 150], [230, 270]],
  glasses: [[150, 330], [105, 135], [80, 170]],
  jars: [[200, 330], [150, 220], [90, 110]],
  tray: [[300, 380], [35, 45], [200, 260]],
};

const MENU: Record<FurnitureKind, { low: ThingKind[]; middle: ThingKind[]; high: ThingKind[]; top: ThingKind[] }> = {
  wardrobe: { low: ["box", "basket", "folded"], middle: ["folded", "folded", "basket", "folded"], high: ["box", "suitcase", "basket"], top: ["basket", "box"] },
  "walk-in": { low: ["box", "basket"], middle: ["folded", "folded", "basket"], high: ["suitcase", "box", "basket"], top: [] },
  chest: { low: ["basket", "folded", "box"], middle: ["book-stack", "basket", "vase"], high: ["books"], top: ["branches", "book-stack", "lamp", "candle", "bowl", "frame", "tray"] },
  tv: { low: ["book-stack", "basket", "box"], middle: ["books", "vase", "book-stack", "bowl", "candle"], high: ["book-stack", "candle", "bowl", "books", "book-stack"], top: ["branches", "book-stack", "candle", "bowl", "vase"] },
  bookcase: { low: ["basket", "books", "box"], middle: ["books", "books", "vase", "frame", "book-stack", "plant", "bowl", "books"], high: ["books", "box", "vase", "books"], top: ["plant", "branches", "book-stack"] },
  desk: { low: ["books", "basket", "box"], middle: ["books", "book-stack", "plant"], high: ["books", "vase"], top: [] },
  kitchen: { low: [], middle: ["plates", "glasses", "jars"], high: ["plates", "glasses", "jars", "bowl"], top: [] },
};

const MARGIN = 18;

/** Height above the floor where a hand reaches without bending or a chair. */
function zone(cell: Cell): "low" | "middle" | "high" {
  return cell.y < 500 ? "low" : cell.y < 1650 ? "middle" : "high";
}

function sized(kind: ThingKind, cell: Cell, room: number, random: Random): Pick<Thing, "w" | "h" | "d"> | null {
  const size = SIZES[kind];
  if (!size) return null;
  const limits = [room, cell.h - (cell.open ? 0 : 35), cell.d - 30];
  const out: number[] = [];
  for (const [i, [min, max]] of size.entries()) {
    const limit = limits[i]!;
    // Folded clothes and boxes also come smaller, a vase or a lamp does not.
    const least = kind === "folded" || kind === "box" || kind === "basket" || kind === "books" ? min * 0.72 : min;
    if (limit < least) return null;
    out.push(Math.round(random.between(Math.min(min, limit), Math.min(max, limit))));
  }
  return { w: out[0]!, h: out[1]!, d: out[2]! };
}

/** Fills a shelf from left to right, never quite full. */
function shelf(cell: Cell, menu: readonly ThingKind[], random: Random, spare: number): Thing[] {
  const things: Thing[] = [];
  const end = cell.x + cell.w - MARGIN;
  let x = cell.x + MARGIN + random.between(0, 30);
  let last: ThingKind | null = null;
  for (let tries = 0; tries < 24 && end - x > 90; tries++) {
    const kind = random.pick(menu);
    if (kind === last && kind !== "folded" && kind !== "box") continue;
    const size = sized(kind, cell, end - x, random);
    if (!size) continue;
    // Pushed towards the front edge, as people leave things.
    const front = cell.z + cell.d - random.between(14, Math.max(15, Math.min(70, cell.d - size.d - 8)));
    things.push({ kind, seed: random.seed(), x: Math.round(x), y: cell.y, z: Math.round(Math.max(cell.z + 4, front - size.d)), ...size });
    last = kind;
    x += size.w + random.between(16, 60);
    if (random.chance(spare)) x += random.between(120, 320);
  }
  return things;
}

function hanging(cell: Cell, random: Random): Thing[] {
  const rail = cell.rail!;
  const drop = rail.y - cell.y;
  const things: Thing[] = [];
  const below = drop > 1150;
  const longest = below ? drop - 330 : drop - 60;
  const w = Math.round(rail.w * random.between(0.72, 0.9));
  const depth = Math.min(460, 2 * Math.min(rail.z - cell.z, cell.z + cell.d - rail.z) - 10);
  if (longest > 350 && depth > 200) {
    const x = Math.round(rail.x + (random.chance(0.5) ? 25 : rail.w - w - 25));
    things.push({ kind: "clothes", seed: random.seed(), x, y: Math.round(rail.y - longest), z: Math.round(rail.z - depth / 2), w, h: Math.round(longest), d: Math.round(depth) });
  }
  if (below) things.push(...shelf({ ...cell, h: 300 }, ["box", "basket", "box"], random, 0.2).filter((thing) => thing.h < 270));
  return things;
}

/** The parts of a cell left and right of what already has its place there. */
function beside(cell: Cell, fixed: readonly Thing[]): Cell[] {
  return fixed.reduce<Cell[]>(
    (parts, thing) =>
      parts.flatMap((part) => {
        const clear = thing.y >= part.y + part.h || thing.y + thing.h <= part.y || thing.x >= part.x + part.w || thing.x + thing.w <= part.x;
        if (clear) return [part];
        const right = thing.x + thing.w;
        return [
          { ...part, w: thing.x - part.x },
          { ...part, x: right, w: part.x + part.w - right },
        ].filter((side) => side.w >= 120);
      }),
    [cell],
  );
}

/** What stands in the cells one can look into. */
export function dress(build: FurnitureBuild, cells: Cell[], visible: (cell: Cell) => boolean, random: Random): Thing[] {
  const menu = MENU[kindOf(build.spec)];
  const reach = build.spec.height <= 1500;
  const fixed = furnish(build, random);
  const worktops = new Set(build.parts.filter((part) => part.name === "worktop").map((part) => part.id));
  const free = cells.filter((cell) => !worktops.has(cell.on) && visible(cell)).flatMap((cell) => beside(cell, fixed));
  const loose = free.flatMap((cell) => {
    if (cell.rail) return hanging(cell, random);
    if (cell.open) return reach && menu.top.length > 0 ? shelf(cell, menu.top, random, 0.75) : [];
    // The top of a low cabinet with something hung high above it.
    const list = cell.h > 700 && menu.top.length > 0 ? menu.top : menu[zone(cell)];
    return list.length > 0 && cell.h >= 110 ? shelf(cell, list, random, 0.3) : [];
  });
  const all = [...fixed, ...loose];
  // The same print or suitcase twice in one picture looks copied.
  for (const kind of ["frame", "suitcase"] as const) {
    const same = all.filter((thing) => thing.kind === kind);
    if (same.length > 1) same.forEach((thing, i) => (thing.variant = i));
  }
  return all;
}
