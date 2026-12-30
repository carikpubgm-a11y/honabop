import { DEFAULT_SHEET, MATERIALS, type MaterialCutPlan, type MaterialId, type NestPiece, type NestPlacement, type Remnant, type Sheet } from "@/lib/contracts";
import { nestSheets } from "@/lib/engine";

/** Smaller pieces are not worth a place on the shelf. */
export const OFFCUT_MIN = { long: 400, short: 200 } as const;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const isUsable = ({ w, h }: Rect) => Math.max(w, h) >= OFFCUT_MIN.long && Math.min(w, h) >= OFFCUT_MIN.short;

/**
 * What stays whole after the last piece is sawn. Tries every straight through cut
 * and keeps the sequence that leaves the biggest rectangles, blade width taken off.
 */
export function offcutsOf(sheet: Sheet, placements: NestPlacement[]): Rect[] {
  const { kerf, trim } = sheet;
  const known = new Map<string, { score: number; rects: Rect[] }>();
  const nothing = { score: 0, rects: [] as Rect[] };

  const solve = (region: Rect, inside: NestPlacement[]): { score: number; rects: Rect[] } => {
    if (region.w <= 0 || region.h <= 0) return nothing;
    if (inside.length === 0) return isUsable(region) ? { score: (region.w * region.h) ** 2, rects: [region] } : nothing;
    const key = `${region.x},${region.y},${region.w},${region.h}`;
    const before = known.get(key);
    if (before) return before;
    let best = nothing;
    for (const [at, size] of [["x", "w"], ["y", "h"]] as const) {
      const start = region[at];
      const end = start + region[size];
      const lines = new Set(inside.flatMap((p) => [p[at] - kerf, p[at] + p[size]]));
      for (const line of lines) {
        // At the very border there is nothing to separate.
        if (line <= start - kerf || line >= end) continue;
        if (inside.some((p) => p[at] < line + kerf && p[at] + p[size] > line)) continue;
        const first = { ...region, [size]: line - start };
        const second = { ...region, [at]: line + kerf, [size]: end - line - kerf };
        const one = solve(first, inside.filter((p) => p[at] < line));
        const two = solve(second, inside.filter((p) => p[at] > line));
        const score = one.score + two.score;
        if (score > best.score) best = { score, rects: [...one.rects, ...two.rects] };
      }
    }
    known.set(key, best);
    return best;
  };

  return solve({ x: trim, y: trim, w: sheet.length - 2 * trim, h: sheet.width - 2 * trim }, placements).rects.sort((p, q) => q.w * q.h - p.w * p.h);
}

/** A shelf piece with the parts sawn from it. */
export interface RemnantCut {
  remnant: Remnant;
  sheet: Sheet;
  placements: NestPlacement[];
}

export interface RemnantPlan extends MaterialCutPlan {
  /** Sawn from the shelf, not from new sheets. */
  fromShelf: RemnantCut[];
  /** New sheets needed without the shelf. */
  sheetsWithout: number;
}

const asSheet = ({ a, b }: Remnant): Sheet => ({ length: a, width: b, trim: 0, kerf: DEFAULT_SHEET.kerf });
const toPiece = ({ id, label, a, b, orderRef }: NestPiece): NestPiece => ({ id, label, a, b, ...(orderRef !== undefined && { orderRef }) });

/** Shelf pieces are only used where they save a whole new sheet: otherwise they are better kept. */
export function planWithRemnants(plans: MaterialCutPlan[], remnants: Remnant[], effort?: number): RemnantPlan[] {
  return plans.map((plan) => {
    const { material, nest } = plan;
    const unchanged: RemnantPlan = { ...plan, fromShelf: [], sheetsWithout: nest.sheets.length };
    const shelf = remnants
      .filter((r) => r.material === material)
      .flatMap((r) => Array.from({ length: r.qty }, () => r))
      .sort((p, q) => q.a * q.b - p.a * p.b);
    if (!shelf.length || !nest.sheets.length) return unchanged;
    const pieces = nest.sheets.flatMap(({ placements }) => placements.map(toPiece));
    const options = { allowRotation: !MATERIALS[material].grain, ...(effort !== undefined && { effort }) };

    const attempt = (list: Remnant[]) => {
      let rest = pieces;
      const fromShelf: RemnantCut[] = [];
      for (const remnant of list) {
        const sheet = asSheet(remnant);
        const fullest = nestSheets(rest, sheet, options).sheets[0];
        if (!fullest) continue;
        const taken = new Set(fullest.placements.map((p) => p.id));
        rest = rest.filter((p) => !taken.has(p.id));
        fromShelf.push({ remnant, sheet, placements: fullest.placements });
      }
      return { fromShelf, nest: nestSheets(rest, nest.sheet, options) };
    };

    let best = attempt(shelf);
    if (best.nest.sheets.length >= nest.sheets.length) return unchanged;
    // Every piece that is not needed for the saving goes back on the shelf, the biggest first.
    for (const candidate of best.fromShelf.map((cut) => cut.remnant)) {
      const list = best.fromShelf.map((cut) => cut.remnant);
      list.splice(list.indexOf(candidate), 1);
      const lighter = attempt(list);
      if (lighter.nest.sheets.length <= best.nest.sheets.length) best = lighter;
    }
    return { material, nest: { ...best.nest, unplaced: nest.unplaced }, fromShelf: best.fromShelf, sheetsWithout: nest.sheets.length };
  });
}

export interface NewOffcut {
  material: MaterialId;
  a: number;
  b: number;
  qty: number;
}

/** Everything worth keeping after this job, equal sizes together, the biggest first. */
export function newOffcuts(plans: RemnantPlan[]): NewOffcut[] {
  const found = new Map<string, NewOffcut>();
  for (const { material, nest, fromShelf } of plans) {
    const cuts = [...nest.sheets.map(({ placements }) => ({ sheet: nest.sheet, placements })), ...fromShelf];
    for (const { sheet, placements } of cuts) {
      for (const { w, h } of offcutsOf(sheet, placements)) {
        // Without grain the long side comes first, as it is written on the shelf.
        const [a, b] = MATERIALS[material].grain || w >= h ? [w, h] : [h, w];
        const key = `${material}/${a}/${b}`;
        const same = found.get(key);
        if (same) same.qty += 1;
        else found.set(key, { material, a, b, qty: 1 });
      }
    }
  }
  return [...found.values()].sort((p, q) => q.a * q.b - p.a * p.b);
}

type SavedRemnant = Omit<Remnant, "id" | "createdAt"> & { id?: string };
export interface ShelfStore {
  listRemnants(): Promise<Remnant[]>;
  saveRemnant(remnant: SavedRemnant): Promise<Remnant>;
  deleteRemnant(id: string): Promise<void>;
}

/** Takes sawn pieces off the shelf and puts new ones on it. Reads the shelf first: it may have changed in another window. Gives back what it added. */
export async function updateShelf(store: ShelfStore, used: Remnant[], added: NewOffcut[], note: string): Promise<Remnant[]> {
  const taken = new Map<string, number>();
  for (const { id } of used) taken.set(id, (taken.get(id) ?? 0) + 1);
  for (const [id, count] of taken) {
    const now = (await store.listRemnants()).find((r) => r.id === id);
    if (!now) continue;
    if (now.qty > count) await store.saveRemnant({ id, material: now.material, a: now.a, b: now.b, note: now.note, qty: now.qty - count });
    else await store.deleteRemnant(id);
  }
  const saved: Remnant[] = [];
  for (const { material, a, b, qty } of added) saved.push(await store.saveRemnant({ material, a, b, qty, note }));
  return saved;
}

/** The way back: what was sawn stands on the shelf again and the new pieces are gone. False: somebody used the new ones already, nothing is touched. */
export async function restoreShelf(store: ShelfStore, used: Remnant[], added: Remnant[]): Promise<boolean> {
  const shelf = await store.listRemnants();
  if (!added.every(({ id, qty }) => shelf.find((r) => r.id === id)?.qty === qty)) return false;
  for (const { id } of added) await store.deleteRemnant(id);
  const back = new Map<string, Remnant>();
  for (const remnant of used) back.set(remnant.id, { ...remnant, qty: (back.get(remnant.id)?.qty ?? 0) + 1 });
  for (const { id, material, a, b, note, qty } of back.values()) {
    const now = shelf.find((r) => r.id === id);
    await store.saveRemnant(now ? { id, material, a: now.a, b: now.b, note: now.note, qty: now.qty + qty } : { material, a, b, note, qty });
  }
  return true;
}
