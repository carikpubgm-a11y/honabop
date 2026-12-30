import { MATERIALS, offsetAt, type Drawing, type Drawings, type HardwareItem, type HardwarePlace, type NumberedPart, type Part, type Vec3 } from "@/lib/contracts";
import { VIEW } from "@/lib/explode/parts";
import { assembly } from "@/lib/explode/assembly";
import { boxesOf, isRound, letterOf } from "@/lib/explode/shapes";
import { t } from "@/lib/i18n";
import { placeAround, slotsAround } from "./around";
import { placeBubbles, type BubbleWish } from "./bubbles";
import { INK, LINE, PAPER, Sheet, n, path, scaleText } from "./svg";
import { cornersOf, facesOf, hull, look, paintOrder, parallelView, solidOf, stamp, type Point, type Solid } from "./view";

/** Around the furniture, for bubbles that stand beside it. */
const MARGIN = 9;
const HEIGHT = 158;
export const BUBBLE = 3.1;

/** Light on the three faces that are seen. */
const SHADE = { "y+": 1, "z+": 0.95, "x+": 0.84 } as const;
export const shade = (hex: string, k: number) =>
  `#${[1, 3, 5].map((i) => Math.round(Math.min(255, parseInt(hex.slice(i, i + 2), 16) * k)).toString(16).padStart(2, "0")).join("")}`;

export const colorOf = (row: NumberedPart | undefined) => (row?.material ? MATERIALS[row.material].color : "#b4b8bb");

export const isGlass = (row: NumberedPart | undefined) => !!row?.material && MATERIALS[row.material].look === "glass";
/** Glass on a drawing is a tint: what stands behind it is seen. */
export const GLASS = ' fill-opacity=".3"';

const add = (p: readonly number[], o: readonly number[]): Vec3 => [p[0]! + o[0]!, p[1]! + o[1]!, p[2]! + o[2]!];

type Input = Parameters<Drawings["exploded"]>[0];

export const exploded: Drawings["exploded"] = (input, options = {}) => draw(input, options);

/**
 * For print: only the numbers of the parts, in straight rows around the picture. Letters are for the steps.
 * `only` leaves the pieces that belong on this picture, as one row of a kitchen.
 */
export function explodedSheet(input: Input, { only, height }: { only?: (id: string) => boolean; height?: number } = {}): Drawing {
  const own = !only
    ? input
    : {
        ...input,
        build: { ...input.build, hardwareItems: input.build.hardwareItems.map((item) => ({ ...item, places: item.places.filter((p) => only(p.id)) })) },
        parts: input.parts.map((row) => ({ ...row, partIds: row.partIds.filter(only) })).filter((row) => row.partIds.length > 0),
      };
  return draw(own, { aligned: true }, { width: PAPER.width, height: height ?? HEIGHT });
}

/** Air around small fittings when the picture shows nothing else that is new, mm. */
const NEAR = 170;
/** How far the wall is drawn past the furniture, mm. */
const WALL = 160;

/**
 * One step of the assembly for a page with several of them: what stands
 * already is pale, the pieces of this step wait beside it with their numbers.
 */
export function stepDrawing(input: Input, no: number, page: { width: number; height: number }): Drawing {
  const boxes = boxesIn(input, no);
  if (!boxes) return drawStep(input, no, page);
  // Four boxes in a wardrobe are a smudge: one of each kind is drawn large, where they go stands small beside it.
  const main = drawStep(input, no, { width: page.width - INSET - 2, height: page.height }, { only: boxes.shown });
  return beside(main, drawStep(input, no, { width: INSET, height: page.height }, { bare: true }), page.width, boxes.times > 1 ? t.explode.drawing.alike(boxes.times) : "");
}

/** Width of the small picture beside the large one, mm. */
const INSET = 27;

/**
 * One drawer of each kind that is put together in this step, with everything that is screwed to it.
 * The same for their fronts, and for doors when all of them are of one size.
 */
function boxesIn({ build, parts, plan }: Input, no: number): { shown: Set<string>; times: number } | null {
  const step = plan.steps[no - 1];
  const ids = new Set(step?.partIds);
  const own = build.parts.filter((p) => ids.has(p.id));
  const doors = own.length > 1 && own.every((p) => p.name === "door");
  if (!doors && !own.some((p) => p.name === "drawer-side") && !own.every((p) => p.name === "drawer-front")) return null;
  const noOf = new Map(parts.flatMap((row) => row.partIds.map((id) => [id, row.no] as const)));
  const boxes = new Map<string, Part[]>();
  for (const p of own) {
    const key = doors ? p.id : [p.unit, p.section, p.drawer].join("/");
    boxes.set(key, [...(boxes.get(key) ?? []), p]);
  }
  const kinds = new Map<string, Part[]>();
  for (const box of boxes.values()) {
    const key = box.map((p) => noOf.get(p.id)).sort().join();
    if (!kinds.has(key)) kinds.set(key, box);
  }
  if (own.length === 0 || (doors && kinds.size > 1)) return null;
  const shown = new Set([...kinds.values()].flat().map((p) => p.id));
  const places = build.hardwareItems.flatMap((item) => item.places);
  const now = new Set(step!.hardware.flatMap((line) => line.placeIds));
  // A runner is on the box, its screws are on the runner.
  for (let grown = true; grown; ) {
    grown = false;
    for (const place of places) {
      if (!now.has(place.id) || shown.has(place.id) || !place.joins.some((a) => (a.kind === "part" || a.kind === "place") && shown.has(a.id))) continue;
      shown.add(place.id);
      grown = true;
    }
  }
  return { shown, times: kinds.size === 1 ? boxes.size : 1 };
}

/** Two drawings as one: the small one stands to the right of the large one, on its floor. */
function beside(main: Drawing, small: Drawing, width: number, times: string): Drawing {
  const height = Math.max(main.height, small.height);
  const inset = small.svg.replace("<svg ", `<svg x="${n(width - small.width)}" y="${n(height - small.height)}" width="${n(small.width)}" height="${n(small.height)}" `).replace(/ role="img" aria-label="[^"]*"| data-(part|place|no|key)="[^"]*"/g, "");
  const words = new Sheet();
  if (times) words.text(times, 1, 4, { anchor: "start", weight: 720 });
  const svg = main.svg
    .replace(/viewBox="[^"]*"/, `viewBox="0 0 ${n(width)} ${n(height)}"`)
    .replace(/--w:[\d.]+mm/, `--w:${n(width)}mm`)
    .replace(/<\/svg>$/, `${words.out.join("")}${inset}</svg>`);
  return { ...main, svg, width, height, labels: [...main.labels, ...words.labels] };
}

/** Only a picture, without numbers: how it stands, for a free corner of the general sheet. */
export const plainView = (input: Input, page: { width: number; height: number }): Drawing => draw(input, { t: 0, bare: true }, page);

function drawStep(input: Input, no: number, page: { width: number; height: number }, { only, bare }: { only?: ReadonlySet<string>; bare?: boolean } = {}): Drawing {
  const { build, plan, parts } = input;
  const { at, stepOf } = assembly(build, plan);
  // While one carcass is built the others would only make it small.
  const own = plan.steps[no - 1]?.unit === undefined ? undefined : new Set(unitsIn(input, no));
  const unitOf = new Map([...build.parts, ...build.hardwareItems.flatMap((item) => item.places)].map((piece) => [piece.id, piece.unit]));
  const here = (id: string) => (!only || only.has(id)) && (stepOf.get(id) ?? 1) <= no && (!own || own.has(unitOf.get(id)));
  const now = new Set([...stepOf].filter(([, step]) => step === no).map(([id]) => id));
  return draw(
    {
      ...input,
      build: {
        ...build,
        parts: build.parts.filter((p) => here(p.id)),
        // The whole list stays, empty lines too: letters go by place in it.
        hardwareItems: build.hardwareItems.map((item) => ({ ...item, places: item.places.filter((p) => here(p.id)) })),
      },
      parts: parts.map((row) => ({ ...row, partIds: row.partIds.filter(here) })).filter((row) => row.partIds.length > 0),
      plan: { ...plan, moves: Object.fromEntries(Object.entries(plan.moves).map(([id, move]) => [id, { ...move, offset: at(id, no, 1) ?? move.offset, from: 0, to: 1 }])) },
    },
    { now, bare },
    page,
  );
}

const unitsIn = ({ build, plan }: Input, no: number) => {
  const ids = new Set([...plan.steps[no - 1]!.partIds, ...plan.steps[no - 1]!.hardware.flatMap((line) => line.placeIds)]);
  return [...build.parts, ...build.hardwareItems.flatMap((item) => item.places)].filter((piece) => ids.has(piece.id)).map((piece) => piece.unit);
};

function draw({ build, parts, plan }: Input, options: { t?: number; highlight?: number; now?: Set<string>; aligned?: boolean; bare?: boolean }, page: { width: number; height: number } = { width: PAPER.width, height: HEIGHT }): Drawing {
  const { t: share = 1, highlight, now, aligned = false, bare = false } = options;
  const margin = bare ? 1 : aligned ? 4 * BUBBLE : MARGIN;
  const rowOf = new Map(parts.flatMap((row) => row.partIds.map((id) => [id, row] as const)));
  const offset = (id: string) => (plan.moves[id] ? offsetAt(plan.moves[id], share) : ([0, 0, 0] as const));

  const boards = build.parts.filter((p) => rowOf.has(p.id));
  const partIds = new Set(boards.map((p) => p.id));
  const places = new Map<string, { item: HardwareItem; place: HardwarePlace }>();
  const solids: Solid[] = boards.map((p) => solidOf(p.id, p, offset(p.id)));
  for (const item of build.hardwareItems)
    for (const place of item.places) {
      places.set(place.id, { item, place });
      for (const box of boxesOf(item, place)) solids.push(solidOf(place.id, box, offset(place.id)));
    }

  // Paper millimetres: measure at 1:1, then choose the scale that fills the sheet.
  const flat = parallelView(VIEW.yaw, VIEW.pitch, 1);
  const extent = (points: Point[]) => {
    const [xs, ys] = [points.map((p) => p[0]), points.map((p) => p[1])];
    return points.length ? { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) } : { x: 0, y: 0, w: 1, h: 1 };
  };
  // Fittings alone are too small beside a whole carcass: the picture goes closer to them.
  const small = now && !boards.some((p) => now.has(p.id)) ? solids.filter((s) => now.has(s.id)) : [];
  const onWall = small.some((s) => places.get(s.id)!.place.joins.some((a) => a.kind === "wall") && places.get(s.id)!.item.type === "wall-bracket-screw");
  const focus = small.length > 0 && !onWall ? small.map(({ id, min, max }): Solid => ({ id, min: add(min, [-NEAR, -NEAR, -NEAR]), max: add(max, [NEAR, NEAR, NEAR]) })) : solids;
  const [right, top] = [0, 1].map((i) => Math.max(...solids.map((s) => s.max[i]!)));
  const left = Math.min(...solids.map((s) => s.min[0]));
  const wall: Vec3[] = onWall ? [[left - WALL, 0, 0], [right! + WALL, 0, 0], [right! + WALL, top! + WALL, 0], [left - WALL, top! + WALL, 0]] : [];
  const real = extent([...focus.flatMap((s) => cornersOf(s)), ...wall].map((c) => flat.project(c)));
  const denominator = Math.max(2, Math.ceil(Math.max(real.w / (page.width - 2 * margin), real.h / (page.height - 2 * margin))));
  const scale = 1 / denominator;
  const width = page.width;
  const height = Math.min(page.height, real.h * scale + 2 * margin);
  const [dx, dy] = [(width - real.w * scale) / 2 - real.x * scale, (height - real.h * scale) / 2 - real.y * scale];
  const base = parallelView(VIEW.yaw, VIEW.pitch, scale);
  const view = {
    ...base,
    project: (p: Vec3): Point => {
      const [x, y] = base.project(p);
      return [x + dx, y + dy];
    },
  };

  const sheet = new Sheet();
  if (wall.length > 0) sheet.add(`<path data-wall="" d="${path(wall.map((c) => view.project(c)))}" fill="#eceae4" stroke="#a9aba9" stroke-width=".25"/>`);
  const { order } = paintOrder(solids, view);
  for (const { solid } of order) {
    const row = rowOf.get(solid.id);
    if (row && partIds.has(solid.id)) {
      const on = row.no === highlight;
      const pale = now && !now.has(solid.id);
      const color = pale ? "#f4f4f1" : on ? "#6f90f2" : colorOf(row);
      const open = `<g data-part="${solid.id}" data-no="${row.no}" stroke="${pale ? "#a9aba9" : INK}" stroke-width="${n(LINE * 0.62)}" stroke-linejoin="round">`;
      if (row.role === "metal") sheet.add(`${open}${rod(solid, color)}</g>`);
      else {
        const faces = facesOf(solid, view).map(({ key, corners }) => `<path d="${path(corners.map((c) => view.project(c)))}" fill="${shade(color, SHADE[key as keyof typeof SHADE] ?? 0.9)}"${isGlass(row) && !pale ? GLASS : ""}/>`);
        sheet.add(open + faces.join("") + "</g>");
      }
      continue;
    }
    const { item, place } = places.get(solid.id)!;
    // Driven in already: what can still be seen of it only crowds a small picture.
    const done = now && !now.has(solid.id);
    if ((done && !item.type.startsWith("leg")) || (bare && !now && isRound(item.type))) continue;
    sheet.add(`<g data-place="${solid.id}" data-key="${item.key}">${isRound(item.type) ? fastener(item, place, offset(solid.id)) : fitting(solid, done ? "#d9dbd8" : undefined, done ? "#a9aba9" : INK)}</g>`);
  }

  if (bare) return sheet.done(width, height, scale, t.explode.drawing.exploded(boards.length));

  // Numbers. A place in front of a board hides it too, so the picture is looked at as a whole,
  // and round things take the room they are drawn with, not that of their box.
  const drawn = order.map((placed) => {
    const { id } = placed.solid;
    const spot = places.get(id);
    if (spot && isRound(spot.item.type)) return { ...placed, outline: needle(spot.item, spot.place, offset(id)) };
    return rowOf.get(id)?.role === "metal" ? { ...placed, outline: rodOutline(placed.solid) } : placed;
  });
  const seen = look(drawn, { x: 0, y: 0, w: width, h: height }, 0.5);
  const fresh = (ids: string[]) => (now ? ids.filter((id) => now.has(id)) : ids);
  const numbers: BubbleWish[] = parts.map((row) => ({ key: `n${row.no}`, ids: fresh(row.partIds), radius: BUBBLE })).filter((wish) => wish.ids.length > 0);
  const letters: BubbleWish[] = build.hardwareItems
    .map((item, i) => ({ key: `h${letterOf(i)}`, ids: fresh(item.places.map((p) => p.id)), radius: BUBBLE * 0.9 }))
    .filter((wish) => wish.ids.length > 0);
  const wishes = aligned ? numbers : [...numbers, ...letters];
  // In a step every number of its list is on the drawing; what a board hides is shown by a dashed ring.
  const rule = now ? { must: () => true, keep: 2.2, minSpot: 0.3 } : { must: (key: string) => key[0] === "n" };
  let { bubbles, hidden } = aligned ? placeAround(seen, wishes, slotsAround(width, height, BUBBLE + 0.4, BUBBLE * 2 + 1.8)) : placeBubbles(seen, wishes, rule);
  const behind = new Set<string>();
  const taken = new Set<number>();
  for (let round = 0; now && round < 2 && hidden.length > 0; round++) {
    for (const wish of wishes.filter(({ key }) => hidden.includes(key)))
      for (const id of [...new Set([0, 0.25, 0.5, 0.75].map((k) => wish.ids[Math.floor(k * wish.ids.length)]!))])
        if (stamp(seen, solids.find((s) => s.id === id)!, view.project, taken)) behind.add(wish.key);
    ({ bubbles, hidden } = placeBubbles(seen, wishes, rule));
  }
  for (const { key, id, x, y, radius, target } of bubbles) {
    const name = key.slice(1);
    const no = Number(name);
    if (key[0] === "n") sheet.bubble(name, x, y, radius, { target, label: { no, partId: id }, data: ` data-no="${no}"` });
    else sheet.bubble(name, x, y, radius, { target, label: { partId: id }, tone: "hardware", behind: behind.has(key), data: ` data-letter="${name}"` });
  }
  if (!aligned) sheet.text(scaleText(denominator), width, height - 2, { anchor: "end", color: "#565b61", weight: 560 });
  return sheet.done(width, height, scale, t.explode.drawing.exploded(boards.length));

  /** Ends of a round bar as rings on paper: the far one, then the near one. */
  function rings({ min, max }: Solid): [Point[], Point[]] {
    const c = [0, 1, 2].map((i) => (min[i]! + max[i]!) / 2);
    const long = [0, 1, 2].reduce((best, i) => (max[i]! - min[i]! > max[best]! - min[best]! ? i : best), 0);
    const [u, v] = [0, 1, 2].filter((i) => i !== long) as [number, number];
    const ring = (end: number) =>
      Array.from({ length: 12 }, (_, k) => {
        const p = [...c];
        p[long] = end;
        p[u] = c[u]! + ((max[u]! - min[u]!) / 2) * Math.cos((k * Math.PI) / 6);
        p[v] = c[v]! + ((max[v]! - min[v]!) / 2) * Math.sin((k * Math.PI) / 6);
        return view.project(p as unknown as Vec3);
      });
    return [ring(min[long]!), ring(max[long]!)];
  }
  function rodOutline(solid: Solid) {
    return hull(rings(solid).flat());
  }
  function rod(solid: Solid, color: string) {
    return `<path d="${path(rodOutline(solid))}" fill="${color}"/><path d="${path(rings(solid)[1])}" fill="${shade(color, 0.75)}"/>`;
  }

  function along(place: HardwarePlace, o: Vec3, mm: number) {
    return view.project(add(place.at, add(o, [place.axis[0] * mm, place.axis[1] * mm, place.axis[2] * mm])));
  }
  function thickness(item: HardwareItem) {
    return Math.max(0.28, item.diameter * scale);
  }
  function needle(item: HardwareItem, place: HardwarePlace, o: Vec3): Point[] {
    const [[x1, y1], [x2, y2]] = [along(place, o, 0), along(place, o, item.length)];
    const length = Math.hypot(x2 - x1, y2 - y1) || 1;
    const [nx, ny] = [(-(y2 - y1) / length) * thickness(item), ((x2 - x1) / length) * thickness(item)];
    return [[x1 + nx, y1 + ny], [x2 + nx, y2 + ny], [x2 - nx, y2 - ny], [x1 - nx, y1 - ny]];
  }

  /** At 1:25 a screw is a line two millimetres long with a thicker head. */
  function fastener(item: HardwareItem, place: HardwarePlace, o: Vec3) {
    const at = (mm: number) => along(place, o, mm);
    const thick = thickness(item);
    const head = item.type === "dowel" ? "" : `<path d="${path([at(0), at(Math.max(4, thick / scale / 2))], false)}" stroke-width="${n(thick * 2)}"/>`;
    return `<g stroke="${item.type === "dowel" ? "#a8763f" : "#4b5157"}"><path d="${path([at(0), at(item.length)], false)}" stroke-width="${n(thick)}"/>${head}</g>`;
  }

  function fitting(solid: Solid, color = "#aeb4b8", line: string = INK) {
    return facesOf(solid, view)
      .map(({ key, corners }) => `<path d="${path(corners.map((c) => view.project(c)))}" fill="${shade(color, SHADE[key as keyof typeof SHADE] ?? 0.9)}" stroke="${line}" stroke-width=".12"/>`)
      .join("");
  }
}
