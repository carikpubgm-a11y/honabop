import { MATERIALS, offsetAt, type Drawing, type Drawings, type HardwareItem, type HardwarePlace, type NumberedPart, type Part, type Vec3 } from "@/lib/contracts";
import { VIEW } from "@/lib/explode/parts";
import { onsite, openWays, waysAmong, waysOf } from "@/lib/explode/onsite";
import { boxesOf, isRound, letterOf } from "@/lib/explode/shapes";
import { formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";
import { placeAround, slotsAround } from "./around";
import { placeBubbles, type BubbleWish } from "./bubbles";
import { JOINTS, LENS, jointLens } from "./joint";
import { variantsOf } from "./part";
import { INK, LINE, MEASURE, PAPER, Sheet, n, path, scaleText, tagSize, textWidth } from "./svg";
import { cornersOf, covered, facesOf, hull, look, paintOrder, parallelView, solidOf, stamp, type Point, type Solid } from "./view";
import { zonesNote, zonesOf } from "./where";

const text = t.explode.drawing;

/** Around the furniture, for bubbles that stand beside it. */
const MARGIN = 9;
const HEIGHT = 158;
export const BUBBLE = 3.1;

/** Light on the faces that are seen, from the front or from behind. */
const SHADE = { "y+": 1, "z+": 0.95, "z-": 0.95, "x+": 0.84, "y-": 0.78 } as const;
export const shade = (hex: string, k: number) =>
  `#${[1, 3, 5].map((i) => Math.round(Math.min(255, parseInt(hex.slice(i, i + 2), 16) * k)).toString(16).padStart(2, "0")).join("")}`;

export const colorOf = (row: NumberedPart | undefined) => (row?.material ? MATERIALS[row.material].color : "#b4b8bb");

export const isGlass = (row: NumberedPart | undefined) => !!row?.material && MATERIALS[row.material].look === "glass";
/** Bought as a finished door, cut to size by its maker: its thickness is that of the whole panel. */
export const isPanel = (row: NumberedPart | undefined) => !!row?.material && ["glass", "mirror"].includes(MATERIALS[row.material].look);
/** Glass on a drawing is a tint: what stands behind it is seen. */
export const GLASS = ' fill-opacity=".3"';

const add = (p: readonly number[], o: readonly number[]): Vec3 => [p[0]! + o[0]!, p[1]! + o[1]!, p[2]! + o[2]!];

type Input = Parameters<Drawings["exploded"]>[0];

export const exploded: Drawings["exploded"] = (input, options = {}) => draw(input, options);

/**
 * For print: only the numbers of the parts, in straight rows around the picture. Letters are for the steps.
 * `only` leaves the pieces that belong on this picture, as one row of a kitchen.
 */
export function explodedSheet(input: Input, { only, height, note = true }: { only?: (id: string) => boolean; height?: number; /** What the dark squares are, in words under the picture. */ note?: boolean } = {}): Drawing {
  const own = !only
    ? input
    : {
        ...input,
        build: { ...input.build, hardwareItems: input.build.hardwareItems.map((item) => ({ ...item, places: item.places.filter((p) => only(p.id)) })) },
        parts: input.parts.map((row) => ({ ...row, partIds: row.partIds.filter(only) })).filter((row) => row.partIds.length > 0),
      };
  const words = note ? zonesNote(input.build) : "";
  const drawing = draw(own, { aligned: true }, { width: PAPER.width, height: height ? height - (words ? 6 : 0) : HEIGHT });
  return words ? compose(PAPER.width, [{ drawing, x: 0, y: 0 }], [{ words, x: 0, y: drawing.height + 3 }], 6) : drawing;
}

/** Air around small fittings when the picture shows nothing else that is new, mm. */
const NEAR = 170;
/** How far the wall is drawn past the furniture, mm. */
const WALL = 220;

/**
 * One step of the assembly for a page with several of them: what stands
 * already is pale, the pieces of this step wait beside it with their numbers.
 */
export function stepDrawing(input: Input, no: number, page: { width: number; height: number }): Drawing {
  const ids = new Set(input.plan.steps[no - 1]?.partIds);
  const own = input.build.parts.filter((p) => ids.has(p.id));
  const nameOf = new Map(input.parts.flatMap((row) => variantsOf(input, row)).flatMap(({ name, partIds }) => partIds.map((id) => [id, name] as const)));
  const doors = own.length > 0 && own.every((p) => p.name === "door");
  const fronts = own.length > 0 && own.every((p) => p.name === "drawer-front");
  if (!doors && !fronts && !own.some((p) => p.name === "drawer-side")) return withLenses(input, no, page);

  // Four boxes in a wardrobe are a smudge: one of each kind is drawn large, where they go stands small beside it.
  const things = new Map<string, Part[]>();
  for (const p of own) {
    const key = doors ? p.id : [p.unit, p.section, p.drawer].join("/");
    things.set(key, [...(things.get(key) ?? []), p]);
  }
  const full = (thing: Part[]) => thing.map((p) => nameOf.get(p.id) ?? p.id).sort().join();
  const kinds = new Map<string, Part[]>();
  for (const thing of things.values()) {
    // Doors open to the left or to the right. For a box its numbers are enough.
    const key = doors ? full(thing) : thing.map((p) => parseInt(nameOf.get(p.id) ?? "0")).sort().join();
    if (!kinds.has(key)) kinds.set(key, thing);
  }
  const alike = new Set([...things.values()].map(full)).size === 1;
  // Hinges are on the side nobody sees from the front.
  const turned = doors;
  const names = new Map(turned ? own.flatMap((p) => (/\d$/.test(nameOf.get(p.id) ?? "0") ? [] : [[p.id, nameOf.get(p.id)!] as const])) : []);
  const lenses = lensesOf(input, no).slice(0, 1).map((own) => lensDrawing([own], false));
  const say = (count: number) => [turned ? text.behind : "", count > 1 ? text.alike(count) : ""].filter(Boolean).join(", ");

  if (doors && kinds.size > 3) {
    // Many doors: all of them with their numbers, and one from behind for what is screwed on.
    const reach = [...things.values()].map((thing) => heldBy(input, no, thing)).reduce((best, one) => (keysOf(input, one).size > keysOf(input, best).size ? one : best));
    const mine = new Set(input.parts.map((row) => String(row.no)));
    const words = `${text.behind}: ${text.everyAlike}`;
    if (page.width > PAPER.width / 2) {
      // All the page wide: beside each other.
      const right = 58;
      const whole = drawStep(input, no, { width: page.width - right - 4, height: page.height }, { mute: keysOf(input, reach) });
      const one = drawStep(input, no, { width: right, height: Math.max(40, whole.height - HEAD - LENS * 2 - 6) }, { only: reach, turned, mute: mine });
      const x = page.width - right;
      const [first, second] = [`${text.behind}: ${text.everyAlike.split(", ")[0]},`, text.everyAlike.split(", ")[1]!];
      return compose(page.width, [{ drawing: whole, x: 0, y: 0 }, { drawing: one, x, y: HEAD + 4 }, ...lenses.map((drawing) => ({ drawing, x, y: HEAD + 4 + one.height }))], [{ words: first, x, y: 3 }, { words: second, x, y: 7.8 }]);
    }
    const whole = drawStep(input, no, page, { mute: keysOf(input, reach) });
    const one = drawStep(input, no, { width: page.width, height: 46 }, { only: reach, turned, mute: mine });
    return compose(page.width, [{ drawing: whole, x: 0, y: 0 }, { drawing: one, x: 0, y: whole.height + HEAD }], [{ words, y: whole.height + 3 }]);
  }
  const main = drawStep(input, no, { width: page.width - INSET - 2, height: page.height - HEAD }, { only: heldBy(input, no, [...kinds.values()].flat()), turned, names });
  const small = drawStep(input, no, { width: INSET, height: page.height - HEAD }, { bare: true });
  const words = !alike && !doors && things.size > kinds.size ? text.oneEach(things.size) : say(alike ? things.size : 1);
  const top = words ? HEAD : 0;
  const height = Math.max(main.height, small.height + (lenses[0]?.height ?? 0) - (lenses[0] ? top : 0));
  return compose(page.width, [{ drawing: main, x: 0, y: top }, ...lenses.map((drawing) => ({ drawing, x: page.width - LENS * 2, y: 0 })), { drawing: small, x: page.width - INSET, y: top + height - small.height, quiet: true }], words ? [{ words, y: 3 }] : []);
}

/** The first time a kind of joint comes up it is drawn large as well, cut open. */
function lensesOf({ build, plan }: Input, no: number) {
  const before = new Set(plan.steps.slice(0, no - 1).flatMap((step) => step.hardware.map((line) => line.type)));
  const lines = plan.steps[no - 1]?.hardware ?? [];
  return JOINTS.filter((type) => !before.has(type)).flatMap((type) => {
    const line = lines.find((own) => own.type === type);
    const at = build.hardwareItems.findIndex((item) => item.key === line?.key);
    const lens = line && jointLens(build, build.hardwareItems[at]!, new Set(line.placeIds));
    return lens ? [{ ...lens, letter: letterOf(at) }] : [];
  });
}

/** Circles in a column with their scale below, or in a row with the scale beside. */
function lensDrawing(own: ReturnType<typeof lensesOf>, row: boolean): Drawing {
  const sheet = new Sheet();
  const [across, down] = [LENS * 2 + 18, LENS * 2 + 7];
  own.forEach(({ svg, denominator, letter }, i) => {
    const [x, y] = row ? [i * across, 0] : [0, i * down];
    sheet.add(svg.replace('x="0" y="0"', `x="${n(x)}" y="${n(y)}"`));
    sheet.bubble(letter, x + 3.4, y + 3.4, BUBBLE * 0.9, { tone: "hardware", label: {}, data: ` data-lens-letter="${letter}"` });
    if (row) sheet.text(scaleText(denominator), x + LENS * 2 + 1.5, y + LENS * 2 - 2, { anchor: "start", color: "#565b61", weight: 560 });
    else sheet.text(scaleText(denominator), LENS * 2 - 1, y + LENS * 2 + 2.6, { anchor: "end", color: "#565b61", weight: 560 });
  });
  return sheet.done(row ? own.length * across : LENS * 2, row ? LENS * 2 : own.length * down, 1, "");
}

function withLenses(input: Input, no: number, page: { width: number; height: number }): Drawing {
  const own = lensesOf(input, no).slice(0, page.height >= 2 * (LENS * 2 + 8) ? 2 : 1);
  if (own.length === 0) return drawStep(input, no, page);
  // Beside the picture or under it: wherever that leaves the picture larger.
  const row = LENS * 2 + 4;
  const beside = drawStep(input, no, { ...page, width: page.width - LENS * 2 - 3 });
  const over = drawStep(input, no, { ...page, height: page.height - row });
  if (over.scale > beside.scale) return compose(page.width, [{ drawing: over, x: 0, y: 0 }, { drawing: lensDrawing(own, true), x: 0, y: over.height + 1 }], []);
  const column = lensDrawing(own, false);
  return compose(page.width, [{ drawing: beside, x: 0, y: Math.max(0, column.height - beside.height) }, { drawing: column, x: page.width - LENS * 2, y: 0 }], []);
}

/** Width of the small picture beside the large one, and height of the words over them, mm. */
const INSET = 27;
const HEAD = 6;

/** These boards with everything that is screwed to them in this step. */
function heldBy({ build, plan }: Input, no: number, boards: Part[]): Set<string> {
  const shown = new Set(boards.map((p) => p.id));
  const places = build.hardwareItems.flatMap((item) => item.places);
  const now = new Set(plan.steps[no - 1]!.hardware.flatMap((line) => line.placeIds));
  // A runner is on the box, its screws are on the runner.
  for (let grown = true; grown; ) {
    grown = false;
    for (const place of places) {
      if (!now.has(place.id) || shown.has(place.id) || !place.joins.some((a) => (a.kind === "part" || a.kind === "place") && shown.has(a.id))) continue;
      shown.add(place.id);
      grown = true;
    }
  }
  return shown;
}
const keysOf = ({ build }: Input, ids: ReadonlySet<string>) => new Set(build.hardwareItems.filter((item) => item.places.some((p) => ids.has(p.id))).map((item) => item.key));

/** Several drawings as one, each at its own scale. `quiet`: only a picture, nothing in it is counted. */
function compose(width: number, pieces: { drawing: Drawing; x: number; y: number; quiet?: boolean }[], lines: { words: string; x?: number; y: number }[], below = 0): Drawing {
  const height = Math.max(...pieces.map(({ drawing, y }) => y + drawing.height)) + below;
  const sheet = new Sheet();
  for (const { drawing, x, y, quiet } of pieces) {
    sheet.add(nested(drawing, x, y, quiet));
    for (const label of drawing.labels) sheet.labels.push({ ...label, x: label.x + x, y: label.y + y, ...(label.target && { target: { x: label.target.x + x, y: label.target.y + y } }) });
  }
  for (const { words, x = 1, y } of lines) sheet.text(words, x, y, { anchor: "start", weight: 720 });
  const [first] = pieces;
  return { ...sheet.done(width, height, first!.drawing.scale, first!.drawing.svg.match(/aria-label="([^"]*)"/)?.[1] ?? ""), minText: Math.min(...pieces.map(({ drawing }) => drawing.minText)) };
}

/** A drawing inside another one. */
export const nested = ({ svg, width, height }: Drawing, x: number, y: number, quiet = false) =>
  svg.replace("<svg ", `<svg x="${n(x)}" y="${n(y)}" width="${n(width)}" height="${n(height)}" `).replace(quiet ? / role="img" aria-label="[^"]*"| data-(part|place|no|key)="[^"]*"/g : / role="img" aria-label="[^"]*"/g, "");

/** Only a picture, without numbers: how it stands, for a free corner of the general sheet. */
export const plainView = (input: Input, page: { width: number; height: number }): Drawing => draw(input, { t: 0, bare: true }, page);

function drawStep(input: Input, no: number, page: { width: number; height: number }, { only, ...how }: How & { only?: ReadonlySet<string> } = {}): Drawing {
  const { build, plan, parts } = input;
  const together = onsite(build, plan);
  const { at, stepOf } = together;
  // While one carcass is built the others would only make it small.
  const own = plan.steps[no - 1]?.unit === undefined ? undefined : new Set(unitsIn(input, no));
  const unitOf = new Map([...build.parts, ...build.hardwareItems.flatMap((item) => item.places)].map((piece) => [piece.id, piece.unit]));
  const here = (id: string) => (!only || only.has(id)) && at(id, no, 1) !== null && (!own || own.has(unitOf.get(id)));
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
    { now, eye: together.view(no), ways: how.bare || (only && how.turned) || plan.steps[no - 1]?.hardware.some((line) => line.type === "unit-bolt") ? [] : only ? waysAmong(build, together, no, only) : waysOf(build, plan, together, no, 1), ...how },
    page,
  );
}

const unitsIn = ({ build, plan }: Input, no: number) => {
  const ids = new Set([...plan.steps[no - 1]!.partIds, ...plan.steps[no - 1]!.hardware.flatMap((line) => line.placeIds)]);
  return [...build.parts, ...build.hardwareItems.flatMap((item) => item.places)].filter((piece) => ids.has(piece.id)).map((piece) => piece.unit);
};

interface How {
  /** From where it is seen, if not as always. */
  eye?: { yaw: number; pitch: number };
  /** From where the pieces wait to where they go. */
  ways?: [Vec3, Vec3][];
  /** Without numbers. */
  bare?: boolean;
  /** Seen from behind. */
  turned?: boolean;
  /** Numbers and keys that are left out here. */
  mute?: ReadonlySet<string>;
  /** Words over some boards. */
  names?: ReadonlyMap<string, string>;
}

function draw({ build, parts, plan }: Input, options: How & { t?: number; highlight?: number; now?: Set<string>; aligned?: boolean }, page: { width: number; height: number } = { width: PAPER.width, height: HEIGHT }): Drawing {
  const { t: share = 1, highlight, now, aligned = false, bare = false, turned = false, mute, names, eye = VIEW, ways = [] } = options;
  const { pitch } = eye;
  const yaw = turned ? Math.PI - eye.yaw : eye.yaw;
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
  const flat = parallelView(yaw, pitch, 1);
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
  const base = parallelView(yaw, pitch, scale);
  const view = {
    ...base,
    project: (p: Vec3): Point => {
      const [x, y] = base.project(p);
      return [x + dx, y + dy];
    },
  };

  const sheet = new Sheet();
  if (wall.length > 0) sheet.add(`<path data-wall="" d="${path(wall.map((c) => view.project(c)))}" fill="#eceae4" stroke="#a9aba9" stroke-width=".25"/>`);
  if (onWall) {
    // How high the screws are, on the wall itself, so the line meets them and not only the number does.
    const { place } = small.map((s) => places.get(s.id)!).reduce((a, b) => (b.place.at[1] > a.place.at[1] ? b : a));
    const [x, y] = [right! + WALL * 0.8, place.at[1] + offset(place.id)[1]];
    const line = (points: Vec3[], more = "") => sheet.add(`<path d="${path(points.map((c) => view.project(c)), false)}" fill="none" stroke="${MEASURE}" stroke-width=".25"${more}/>`);
    line([[left, y, 0], [x + 40, y, 0]], ' stroke-dasharray="1.2 .9"');
    line([[x, 0, 0], [x, y, 0]]);
    for (const end of [0, y]) line([[x - 30, end - 30, 0], [x + 30, end + 30, 0]]);
    const [tx, ty] = view.project([x, y / 2, 0]);
    sheet.text(formatNumber(place.at[1]), tx - 2.3, ty, { color: MEASURE, weight: 700, turn: true });
  }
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
    if ((done && !item.type.startsWith("leg") && !(onWall && item.type === "wall-bracket")) || (bare && !now && isRound(item.type))) continue;
    sheet.add(`<g data-place="${solid.id}" data-key="${item.key}">${isRound(item.type) ? fastener(item, place, offset(solid.id)) : item.type.startsWith("leg") ? `<g stroke="${done ? "#a9aba9" : INK}" stroke-width=".16">${rod(solid, done ? "#d9dbd8" : "#8d9296")}</g>` : fitting(solid, done ? "#d9dbd8" : undefined, done ? "#a9aba9" : INK)}</g>`);
  }

  // Where the pieces go. Drawn over what stands already, and only where nothing is in front.
  if (ways.length > 0) {
    const far = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)] as const;
    const open = ways.flatMap((way) => openWays(way, (p) => covered(p, far, solids))).filter(([a, b]) => Math.hypot(...[0, 1, 2].map((i) => a[i]! - b[i]!)) * scale > 1.5);
    if (open.length > 0) sheet.add(`<path data-ways="" d="${open.map((way) => path(way.map((c) => view.project(c)), false)).join("")}" fill="none" stroke="${MEASURE}" stroke-width=".22" stroke-dasharray="1 .8"/>`);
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
  // Names stand over their boards, and no bubble on them.
  const titles = solids.flatMap((solid) => {
    const name = names?.get(solid.id);
    if (!name) return [];
    const [x] = view.project([(solid.min[0] + solid.max[0]) / 2, solid.max[1], solid.max[2]]);
    return [{ id: solid.id, name, x, y: Math.min(...cornersOf(solid).map((c) => view.project(c)[1])) - 1.8 }];
  });
  for (const { name, x, y } of titles)
    for (let i = 0; i < seen.room.length; i++) {
      const [cx, cy] = [seen.x0 + (i % seen.columns) * seen.cell, seen.y0 + Math.floor(i / seen.columns) * seen.cell];
      if (Math.abs(cx - x) < textWidth(name) / 2 + BUBBLE + 0.5 && Math.abs(cy - y) < BUBBLE + 2) seen.room[i] = 0;
    }
  const fresh = (ids: string[]) => (now ? ids.filter((id) => now.has(id)) : ids);
  const numbers: BubbleWish[] = parts.map((row) => ({ key: `n${row.no}`, ids: fresh(row.partIds), radius: BUBBLE })).filter((wish) => wish.ids.length > 0 && !mute?.has(wish.key.slice(1)));
  const letters: BubbleWish[] = build.hardwareItems
    .map((item, i) => ({ item, i }))
    .filter(({ item }) => !mute?.has(item.key))
    .map(({ item, i }) => ({ key: `h${letterOf(i)}`, ids: fresh(item.places.map((p) => p.id)), radius: BUBBLE * 0.9 }))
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
  for (const { id, name, x, y } of titles) sheet.text(name, x, y, { color: MEASURE, weight: 760, label: { partId: id } });
  for (const { key, id, x, y, radius, target } of bubbles) {
    const name = key.slice(1);
    const no = Number(name);
    if (key[0] === "n") sheet.bubble(name, x, y, radius, { target, label: { no, partId: id }, data: ` data-no="${no}"` });
    else sheet.bubble(name, x, y, radius, { target, label: { partId: id }, tone: "hardware", behind: behind.has(key), data: ` data-letter="${name}"` });
  }
  // What a board hides shines through: a ring around nothing would only puzzle.
  for (const { key, id } of bubbles) {
    const spot = behind.has(key) ? places.get(id) : undefined;
    if (!spot) continue;
    if (!isRound(spot.item.type)) {
      for (const solid of solids) if (solid.id === id) sheet.add(fitting(solid, "#6f90f2", MEASURE));
      continue;
    }
    const [[x1, y1], [x2, y2]] = [0, spot.item.length].map((mm) => along(spot.place, offset(id), mm)) as [Point, Point];
    const long = Math.max(0.1, Math.hypot(x2 - x1, y2 - y1));
    const k = Math.max(1, 1.9 / long) / 2;
    const [cx, cy, ex, ey] = [(x1 + x2) / 2, (y1 + y2) / 2, (x2 - x1) * k, (y2 - y1) * k];
    const bar = path([[cx - ex, cy - ey], [cx + ex, cy + ey]], false);
    sheet.add(`<path d="${bar}" stroke="#fff" stroke-width="1.3"/><path d="${bar}" stroke="${MEASURE}" stroke-width=".7"/>`);
  }
  if (aligned)
    for (const { no, parts: own, inner } of zonesOf(build)) {
      const ids = new Set(own.filter((p) => partIds.has(p.id)).map((p) => p.id));
      const spot = ids.size > 0 ? tagSpot(no, ids) : undefined;
      if (spot) sheet.tag(no, ...spot, inner);
    }
  if (!aligned) sheet.text(scaleText(denominator), width, height - 2, { anchor: "end", color: "#565b61", weight: 560 });
  return sheet.done(width, height, scale, t.explode.drawing.exploded(boards.length));

  /** For the number of a cabinet or a section: well inside of something that is only its own, off the lines and dots. */
  function tagSpot(no: number, ids: ReadonlySet<string>): Point | undefined {
    const [w, h] = tagSize(no);
    const mine = seen.ids.map((id) => ids.has(id));
    // Near the middle of all that belongs to it: among the drawers of a cabinet with drawers, not on its back.
    const own = solids.filter((solid) => ids.has(solid.id)).map(({ min, max }) => view.project([0, 1, 2].map((i) => (min[i]! + max[i]!) / 2) as unknown as Vec3));
    const [mx, my] = [0, 1].map((i) => own.reduce((sum, p) => sum + p[i]!, 0) / own.length) as [number, number];
    let [best, most] = [undefined as Point | undefined, -Infinity];
    for (let i = 0; i < seen.id.length; i++) {
      if (!seen.id[i] || !mine[seen.id[i]! - 1]) continue;
      const [x, y] = [seen.x0 + ((i % seen.columns) + 0.5) * seen.cell, seen.y0 + (Math.floor(i / seen.columns) + 0.5) * seen.cell];
      const good = Math.min(seen.room[i]!, 2.4) * 4 - Math.hypot(x - mx, y - my) * 0.35;
      if (good <= most) continue;
      const near = (px: number, py: number, more: number) => Math.abs(px - x) < w / 2 + more && Math.abs(py - y) < h / 2 + more;
      if (sheet.labels.some((l) => Math.abs(l.x - x) < (l.w + w) / 2 + 0.4 && Math.abs(l.y - y) < (l.h + h) / 2 + 0.4)) continue;
      if (bubbles.some(({ x: bx, y: by, target }) => target && Array.from({ length: 41 }, (_, k) => k / 40).some((k) => near(bx + (target.x - bx) * k, by + (target.y - by) * k, 0.9)))) continue;
      [best, most] = [[x, y], good];
    }
    return best;
  }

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
