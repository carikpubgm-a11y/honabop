import type { Drawing, DrawingInput, HardwareItem, HardwarePlace, NumberedPart, Part } from "@/lib/contracts";
import { appliancesOf } from "@/lib/engine";
import { t } from "@/lib/i18n";
import { colorOf, GLASS, isGlass, isPanel, nested, plainView } from "./exploded";
import { FONT, HAIR, INK, LINE, MEASURE, PAPER, Sheet, mm, n, scaleText, tagSize, textWidth } from "./svg";
import { BLOCK, drawBlock, type DocumentInfo } from "./title-block";
import { zonesNote, zonesOf } from "./where";

const text = t.explode.general;

/** A4 lying on its side, inside the same margins as the other pages. */
export const LYING = { width: PAPER.height, height: PAPER.width } as const;
const SCALES = [4, 5, 7.5, 10, 12.5, 15, 20, 25, 30, 35, 40, 45, 50, 60, 75, 100];

/** Frame to drawing. */
const PAD = 5;
/** Letters are this far over their dimension line. */
const OVER = 2.1;
/** Distance between two rows of dimensions. */
const STEP = 6;
const HATCH = 2.6;
const NOTE = 4.7;
const HANG = 3;

const UPRIGHT = new Set<Part["name"]>(["side", "divider"]);
const LEVEL = new Set<Part["name"]>(["shelf", "top", "bottom", "rail", "worktop", "stretcher"]);

type Span = readonly [number, number];
const overlap = (a: Span, b: Span) => Math.min(a[1], b[1]) - Math.max(a[0], b[0]);
const xOf = (p: Part): Span => [p.x, p.x + p.w];
const yOf = (p: Part): Span => [p.y, p.y + p.h];
const zOf = (p: Part): Span => [p.z, p.z + p.d];
const around = (spans: readonly Span[]): Span => [Math.min(...spans.map((s) => s[0])), Math.max(...spans.map((s) => s[1]))];

/** White with a breath of the material: ink and numbers stay the darkest things on the paper. */
const tint = (hex: string) => `#${[1, 3, 5].map((i) => Math.round(255 - (255 - parseInt(hex.slice(i, i + 2), 16)) * 0.22).toString(16).padStart(2, "0")).join("")}`;

/** Boards that stand on one height: a kitchen has two such rows, a wardrobe one. */
interface Tier {
  uprights: Part[];
  height: Span;
  /** Clear widths between neighbours. */
  openings: Span[];
}

function tiersOf(parts: readonly Part[]): Tier[] {
  const tiers: { uprights: Part[]; height: Span }[] = [];
  for (const part of parts.filter((p) => UPRIGHT.has(p.name)).sort((a, b) => a.y - b.y)) {
    const own = tiers.find(({ height }) => overlap(height, yOf(part)) > 0);
    if (own) {
      own.uprights.push(part);
      own.height = around([own.height, yOf(part)]);
    } else tiers.push({ uprights: [part], height: yOf(part) });
  }
  return tiers.map((tier) => {
    const walls = tier.uprights.map(xOf).sort((a, b) => a[0] - b[0]);
    const openings: Span[] = [];
    let end = walls[0]![1];
    for (const [from, to] of walls) {
      if (from - end > 30) openings.push([end, from]);
      end = Math.max(end, to);
    }
    return { ...tier, openings };
  });
}

/** Free heights in an opening, from the boards that cross its middle. Drawers fill theirs. */
function heightsIn(parts: readonly Part[], [from, to]: Span, height: Span): { span: Span; drawers: boolean }[] {
  const middle = (from + to) / 2;
  const here = parts.filter((p) => p.x < middle && p.x + p.w > middle && p.y + p.h > height[0] - 30 && p.y < height[1] + 60);
  const levels = here.filter((p) => LEVEL.has(p.name)).map(yOf).sort((a, b) => a[0] - b[0]);
  const drawers = here.filter((p) => p.name === "drawer-front").map(yOf);
  const out: { span: Span; drawers: boolean }[] = [];
  // No board under it, as at a desk: free from the floor on.
  let top = levels[0] && levels[0][0] - height[0] > 300 && height[0] < 30 ? 0 : levels[0]?.[1];
  for (const [low, high] of levels) {
    if (top !== undefined && low - top > 1) out.push({ span: [top, low], drawers: drawers.some((d) => overlap(d, [top!, low]) > 0) });
    top = Math.max(top ?? high, high);
  }
  return out;
}

/** Fronts that stand beside each other in one row. */
function rowsOfFronts(fronts: readonly Part[]) {
  const [first, last] = around(fronts.map(yOf));
  const row = (at: number) => fronts.filter((p) => p.y < at && p.y + p.h > at).sort((a, b) => a.x - b.x);
  return { top: row(last - 5), bottom: row(first + 5) };
}

interface Dim {
  /** Which way it is measured. */
  axis: "x" | "y" | "z";
  span: Span;
}

/**
 * The whole furniture on one page: the front, the inside, a cut and the view from above
 * at one scale and in line with each other, with notes and the title block.
 */
export function generalSheet(input: DrawingInput, info: DocumentInfo = {}): Drawing {
  const { build, parts: rows } = input;
  const rowOf = new Map(rows.flatMap((row) => row.partIds.map((id) => [id, row] as const)));
  const all = build.parts.filter((p) => rowOf.has(p.id));
  const doors = all.filter((p) => p.name === "door");
  const fronts = all.filter((p) => p.name === "door" || p.name === "drawer-front");
  const drawers = all.filter((p) => p.name === "drawer-front" && !doors.some((d) => overlap(xOf(d), xOf(p)) > 5 && overlap(yOf(d), yOf(p)) > 5));
  const tiers = tiersOf(all);
  const [lower, upper] = [tiers[0], tiers.length > 1 ? tiers.at(-1) : undefined];
  const [X, Y, Z] = [around(all.map(xOf)), [0, around(all.map(yOf))[1]] as Span, around(all.map(zOf))];
  const [W, H, D] = [X[1] - X[0], Y[1], Z[1] - Z[0]];
  const both = doors.length > 0;

  /* What opens, seen from above. */
  const swinging = lower ? doors.filter((d) => upper === undefined || d.y < upper.height[0] - 5) : doors;
  const long = Math.max(0, ...all.filter((p) => p.name === "drawer-side").map((p) => p.d));
  const reach = Math.max(0, ...swinging.map((d) => d.w), drawers.length > 0 ? long : 0);

  const notes = notesOf(input, info, doors);
  /** Heights of the rows of a kitchen, over the floor. */
  const levels = levelsOf(all, lower, upper);
  const foot = lower ? Math.min(...all.filter((p) => p.name === "bottom").map((p) => p.y), Infinity) : Infinity;
  const plinth: Span | null = foot > 20 && foot < 400 ? [0, foot] : null;
  const right = (plinth ? STEP : 0) + (levels.length > 0 ? STEP : 0);

  /* The largest scale at which everything has its place. */
  const left = PAD + 2 * STEP + 3;
  const top = PAD + (both ? 15 : 21);
  const plan = (s: number) => {
    const wide = left + W * s * (both ? 2 : 1) + (both ? 11 : 0) + right + 15 + D * s + HATCH + PAD;
    const under = (tiers.length > 1 ? STEP + 2 : 0) + 13;
    const floor = top + H * s;
    const plan = floor + under + 2;
    const view = HATCH + (D + reach) * s + 6.5;
    // Notes and block stand beside the view from above, or under it.
    const x = left + W * s + 9;
    const beside = LYING.width - x >= BLOCK.least + 1;
    const width = beside ? Math.min(186, LYING.width - x) : Math.min(174, LYING.width * 0.62);
    const lines = wrap(notes, beside ? LYING.width - x - PAD : LYING.width - width - PAD - 6);
    const noted = 6 + lines.length * NOTE;
    const high = beside ? plan + Math.max(view + 1, noted + BLOCK.height + 2) : plan + view + Math.max(noted + 2, BLOCK.height + 2);
    return { s, wide, high, floor, plan, view, x, beside, width, lines, under };
  };
  const layout = SCALES.map((d) => plan(1 / d)).find(({ wide, high }) => wide <= LYING.width && high <= LYING.height) ?? plan(1 / Math.ceil(Math.max((W * (both ? 2 : 1) + D) / 170, H / 70) / 10) / 10);
  const { s, floor } = layout;

  const sheet = new Sheet();
  sheet.add(`<rect x=".25" y=".25" width="${n(LYING.width - 0.5)}" height="${n(LYING.height - 0.5)}" fill="#fff" stroke="${INK}" stroke-width=".5"/>`);
  const hatch = (x: number, y: number, w: number, h: number) => {
    const marks: string[] = [];
    // Strokes of 45 degrees, cut at the ends of the strip.
    for (let c = 1.6; c < w + h; c += 1.6) {
      const [a, b] = [Math.max(0, c - h), Math.min(w, c)];
      marks.push(`M${n(x + a)} ${n(y + c - a)}L${n(x + b)} ${n(y + c - b)}`);
    }
    sheet.add(`<path data-wall="" d="${marks.join("")}" stroke="${INK}" stroke-width=".14"/>`);
  };

  /** A measured distance: a thin line, slanted ticks, the number over it. `edge` is where the furniture ends. */
  const dim = ({ axis, span }: Dim, from: number, to: number, at: number, options: { upright?: boolean; edge?: number; after?: boolean; plain?: boolean } = {}) => {
    const { upright = false, edge, after = false, plain = false } = options;
    const [a, b] = from < to ? [from, to] : [to, from];
    const p = (along: number, across: number) => (upright ? `${n(across)} ${n(along)}` : `${n(along)} ${n(across)}`);
    const words = mm(span[1] - span[0]);
    const long = textWidth(words);
    const inside = b - a >= long + (upright ? 0.8 : 1.6);
    // Too short for its number: the line goes on, and the number stands there.
    const lying = !inside && upright && !after && b - a >= 3;
    // A short width has its number upright, past the line.
    const turned = !inside && !upright && !after && !plain && edge !== undefined && b - a >= 3;
    if (!inside && !lying && !turned && !after) return;
    const end = inside || lying || turned ? b : b + long + 1.6;
    const tick = (v: number) => (upright ? `M${n(at - 0.8)} ${n(v + 0.8)}L${n(at + 0.8)} ${n(v - 0.8)}` : `M${n(v - 0.8)} ${n(at + 0.8)}L${n(v + 0.8)} ${n(at - 0.8)}`);
    const away = edge === undefined ? "" : [a, b].map((v) => `M${p(v, edge + Math.sign(at - edge) * 0.8)}L${p(v, at + Math.sign(at - edge) * 0.8)}`).join("");
    sheet.add(
      `<g data-dim="${axis}" data-from="${span[0]}" data-to="${span[1]}" data-paper="${n(b - a)}" stroke="${MEASURE}"><path d="M${p(a, at)}L${p(end, at)}${away}" stroke-width="${HAIR}"/><path d="${tick(a)}${tick(b)}" stroke-width=".35"/></g>`,
    );
    const middle = inside || lying || turned ? (a + b) / 2 : b + 1 + long / 2;
    const [x, y] = upright ? [at - (lying ? long / 2 + 1 : OVER), middle] : [middle, turned ? at + Math.sign(at - edge!) * (long / 2 + 1.3) : at - OVER];
    if (plain) sheet.add(`<rect x="${n(x - (lying ? long : 2.6) / 2 - 0.3)}" y="${n(y - (lying ? 2.6 : long) / 2 - 0.3)}" width="${n((lying ? long : 2.6) + 0.6)}" height="${n((lying ? 2.6 : long) + 0.6)}" fill="#fff"/>`);
    sheet.text(words, x, y, { color: MEASURE, turn: (upright && !lying) || turned });
  };

  const handles = new Map<string, { item: HardwareItem; place: HardwarePlace }[]>();
  for (const item of build.hardwareItems)
    if (item.type === "handle")
      for (const place of item.places) {
        const on = place.joins.find((a) => a.kind === "part")?.id;
        if (on) handles.set(on, [...(handles.get(on) ?? []), { item, place }]);
      }
  const box = (x: number, y: number, w: number, h: number, extra: string) => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" ${extra}/>`;
  const fill = (p: Part) => (p.name === "door" || p.name === "drawer-front" || p.role === "worktop" ? tint(colorOf(rowOf.get(p.id))) : "#fff");
  const caption = (words: string, x: number, y: number) => sheet.text(words, x, y, { size: FONT * 1.15, weight: 720 });

  /** From the front, with or without its doors. */
  const elevation = (ox: number, closed: boolean, view: string) => {
    const x = (v: number) => ox + (v - X[0]) * s;
    const y = (v: number) => floor - v * s;
    sheet.add(`<g data-view="${view}">`);
    for (const p of all.filter((p) => closed || p.name !== "door").sort((a, b) => a.z + a.d - (b.z + b.d))) {
      sheet.add(box(x(p.x), y(p.y + p.h), p.w * s, p.h * s, `data-part="${p.id}" fill="${fill(p)}"${isGlass(rowOf.get(p.id)) ? GLASS : ""} stroke="${INK}" stroke-width="${LINE * 0.75}"`));
      for (const { item, place } of handles.get(p.id) ?? []) {
        const b = place.box;
        sheet.add(box(x(b.x), y(b.y + b.h), b.w * s, b.h * s, `data-place="${place.id}" data-key="${item.key}" fill="${INK}"`));
      }
      // The point of the dashed corner is at the hinges.
      if (p.name === "door" && p.hinge) {
        const [hinge, free] = p.hinge === "left" ? [p.x, p.x + p.w] : [p.x + p.w, p.x];
        sheet.add(`<path data-hinge="${p.id}" d="M${n(x(free))} ${n(y(p.y + p.h))}L${n(x(hinge))} ${n(y(p.y + p.h / 2))}L${n(x(free))} ${n(y(p.y))}" stroke="${INK}" stroke-width=".14" stroke-dasharray="2.2 1.2"/>`);
      }
    }
    sheet.add(`</g><path d="M${n(ox - 3)} ${n(floor)}H${n(ox + W * s + 3)}" stroke="${INK}" stroke-width=".5"/>`);
    return { x, y };
  };

  /* 1. The front. */
  const first = elevation(left, true, both ? "front" : "inside");
  dim({ axis: "x", span: X }, first.x(X[0]), first.x(X[1]), top - (both ? STEP + 3 : STEP + 3), { edge: top });
  dim({ axis: "y", span: Y }, floor, first.y(H), left - STEP - 4, { upright: true, edge: left });
  const widths = (openings: readonly { from: number; to: number }[], ox: (v: number) => number, at: number, edge: number) => {
    for (const { from, to } of openings) dim({ axis: "x", span: [from, to] }, ox(from), ox(to), at, { edge });
  };
  if (both) {
    const { top: high, bottom: low } = rowsOfFronts(fronts);
    const spans = (row: Part[]) => row.map((p) => ({ from: p.x, to: p.x + p.w }));
    widths(spans(high), first.x, top - 3.2, top);
    if (tiers.length > 1 && low.some((p) => !high.includes(p))) widths(spans(low), first.x, floor + 5.2, floor);
    caption(text.front, left + (W * s) / 2, floor + layout.under - 4.5);
  }

  // One column of fronts, the one beside the numbers.
  for (const p of fronts.filter((p) => p.x < X[0] + 25)) dim({ axis: "y", span: yOf(p) }, first.y(p.y), first.y(p.y + p.h), left - 3.4, { upright: true, edge: left });

  /* 2. The inside: free widths and heights. */
  const ox = both ? left + W * s + 11 : left;
  const inside = both ? elevation(ox, false, "inside") : first;
  const over = upper ?? lower;
  const spansOf = (tier: Tier | undefined) => (tier?.openings ?? []).map(([from, to]) => ({ from, to }));
  widths(spansOf(over), inside.x, top - 3.2, top);
  if (upper && lower) widths(spansOf(lower), inside.x, floor + 5.2, floor);
  for (const tier of tiers)
    for (const opening of tier.openings) {
      const [from, to] = [inside.x(opening[0]), inside.x(opening[1])];
      if (to - from < 6.5) continue;
      const own = heightsIn(all, opening, tier.height);
      for (const { span, drawers } of own) {
        // Beside the handles of the drawers.
        const at = drawers ? from + Math.min(4.6, (to - from) / 2 + 1) : Math.min(to - 1.6, (from + to) / 2 + 2.4);
        const [low, high] = [inside.y(span[0]), inside.y(span[1])];
        if (low - high >= textWidth(mm(span[1] - span[0])) + 0.8 || at - from > textWidth(mm(span[1] - span[0])) + 2) dim({ axis: "y", span }, low, high, at, { upright: true, plain: true });
      }
    }
  const edge = ox + W * s;
  if (plinth) dim({ axis: "y", span: plinth }, floor, inside.y(plinth[1]), edge + 4.4, { upright: true, edge, after: true });
  for (const span of levels) dim({ axis: "y", span }, inside.y(span[0]), inside.y(span[1]), edge + right - 1, { upright: true, edge });
  caption(both ? text.inside : text.front, ox + (W * s) / 2, floor + layout.under - 4.5);

  /* 3. The cut, seen towards the left: the front is on the left. */
  const { cut, from: behind } = cutAt(all, tiers);
  const sx = edge + right + 15;
  const z = (v: number) => sx + (Z[1] - v) * s;
  const wall = z(Z[0]);
  hatch(wall, floor - H * s - 3, HATCH, H * s + 3);
  sheet.add(`<path d="M${n(wall)} ${n(floor - H * s - 3)}V${n(floor)}" stroke="${INK}" stroke-width=".35"/><g data-view="cut">`);
  const touches = (p: Part) => p.x < cut && p.x + p.w > cut;
  for (const p of all.filter((p) => touches(p) || (p.x + p.w <= cut && p.x + p.w > behind - 20)).sort((a, b) => Number(touches(a)) - Number(touches(b)) || a.x + a.w - (b.x + b.w)))
    sheet.add(box(z(p.z + p.d), floor - (p.y + p.h) * s, p.d * s, p.h * s, touches(p) ? `data-cut="${p.id}" fill="${INK}" stroke="${INK}" stroke-width=".1"` : `data-part="${p.id}" fill="${fill(p)}" stroke="${INK}" stroke-width="${HAIR}"`));
  sheet.add(`</g><path d="M${n(sx - 3)} ${n(floor)}H${n(wall + HATCH)}" stroke="${INK}" stroke-width=".5"/>`);
  dim({ axis: "z", span: Z }, sx, wall, top - STEP - 3, { edge: top, after: true });
  const deep = (name: Part["name"][]) => all.filter((p) => touches(p) && name.includes(p.name)).sort((a, b) => b.y - a.y || b.d - a.d)[0];
  // The carcass itself, without its doors: a kitchen has two of them.
  const [depth, base] = [deep(["top", "bottom", "shelf"]), upper && all.filter((p) => touches(p) && p.name === "bottom").sort((a, b) => a.y - b.y)[0]];
  if (depth && depth.d !== D) dim({ axis: "z", span: zOf(depth) }, z(depth.z + depth.d), z(depth.z), top - 3.2, { edge: top, after: true });
  if (base && base !== depth) dim({ axis: "z", span: zOf(base) }, z(base.z + base.d), z(base.z), floor + 5.2, { edge: floor, after: true });
  // Doors and all: this is how far the upper cabinets come out of the wall. In the free space under them.
  if (upper) {
    const own = all.filter((p) => p.y >= upper.height[0] - 5);
    const [span, low] = [around(own.map(zOf)), floor - Math.min(...own.map((p) => p.y)) * s];
    if (!depth || span[1] !== depth.z + depth.d || span[0] !== depth.z) dim({ axis: "z", span }, z(span[1]), z(span[0]), low + 5.2, { edge: low, after: true });
  }
  caption(text.cut, sx + (D * s) / 2, floor + layout.under - 4.5);
  // Where it was cut, and which way one looks.
  const mark = inside.x(cut);
  for (const [y, tall] of [[top - (both ? 14.5 : 20.5), 1], [floor + layout.under - (tiers.length > 1 ? 12.4 : 11.5), 0]] as const) {
    const bar = tall ? y + 3.4 : y + 0.2;
    sheet.add(`<path data-mark="" d="M${n(mark)} ${n(y)}V${n(y + 3.6)}" stroke="${INK}" stroke-width=".6"/><path d="M${n(mark)} ${n(bar)}h-3.4m1.2 -.8l-1.2 .8l1.2 .8" stroke="${INK}" stroke-width=".25"/>`);
    sheet.text("A", mark + 2.4, y + 1.8, { weight: 760 });
  }

  // The lists speak of "7-korpus" and "2-boʻlim": here is which one that is.
  for (const { by, no, parts, inner } of zonesOf(build)) {
    const ids = new Set(parts.map((p) => p.id));
    const mine = all.filter((p) => ids.has(p.id));
    // A section with a door and nothing behind it is as wide as its door.
    const own = by === "unit" ? mine.filter((p) => UPRIGHT.has(p.name) || LEVEL.has(p.name)) : mine.some((p) => p.name !== "door") ? mine.filter((p) => p.name !== "door") : mine;
    if (own.length === 0) continue;
    const [[x1, x2], [y1, y2]] = [around(own.map(xOf)), by === "section" ? [plinth?.[1] ?? 0, H] : around(own.map(yOf))];
    const [cx, over, under] = [inside.x((x1 + x2) / 2), inside.y(y2), inside.y(y1)];
    const [w, h] = tagSize(no);
    const free = ([x, y]: readonly [number, number]) => !sheet.labels.some((l) => Math.abs(l.x - x) < (l.w + w) / 2 + 0.3 && Math.abs(l.y - y) < (l.h + h) / 2 + 0.3);
    // In the lower left corner, or as near to it as no number stands.
    const wide = Math.max(0, (inside.x(x2) - inside.x(x1) - w) / 2 - 1);
    const spots = Array.from({ length: Math.max(1, Math.ceil(under - over - h - 1.4)) }, (_, k) => under - h / 2 - 1.2 - k).flatMap((y) => [-1, -0.5, 0, 0.5, 1].map((k) => [cx + k * wide, y] as const));
    // One too narrow for both has it under itself.
    const [x, y] = spots.find(free) ?? [0, 1, 2, 3, 4, 5, 6].map((k) => [cx, under + h / 2 + 1 + k * 3] as const).find(free) ?? spots[0]!;
    sheet.tag(no, x, y, inner);
  }

  /* 4. From above, under the front: the wall is at the top. */
  const wallAt = layout.plan + HATCH;
  const d = (v: number) => wallAt + (v - Z[0]) * s;
  hatch(left - 3, layout.plan, W * s + 6, HATCH);
  sheet.add(`<path d="M${n(left - 3)} ${n(wallAt)}h${n(W * s + 6)}" stroke="${INK}" stroke-width=".35"/><g data-view="above">`);
  const cover = all.filter((p) => p.name === "worktop" && p.y < (lower?.height[1] ?? 0) + 60);
  const low = lower ? lower.uprights : [];
  const flat = (p: Part, extra: string) => box(first.x(p.x), d(p.z), p.w * s, p.d * s, extra);
  sheet.add(box(first.x(X[0]), d(Z[0]), W * s, D * s, `fill="#fff" stroke="${INK}" stroke-width="${LINE * 0.75}"`));
  for (const p of cover) sheet.add(flat(p, `fill="${fill(p)}" stroke="${INK}" stroke-width="${LINE * 0.75}"`));
  for (const p of low) sheet.add(flat(p, cover.length > 0 ? `stroke="${INK}" stroke-width=".14" stroke-dasharray="1.2 .8"` : `fill="${INK}"`));
  for (const p of swinging.length > 0 ? swinging : []) sheet.add(flat(p, `fill="${INK}"`));
  if (upper) {
    const own = all.filter((p) => p.y >= upper.height[0] - 5);
    const [ux, uz] = [around(own.map(xOf)), around(own.map(zOf))];
    if (uz[1] < Z[1] - 5) sheet.add(box(first.x(ux[0]), d(uz[0]), (ux[1] - ux[0]) * s, (uz[1] - uz[0]) * s, `stroke="${INK}" stroke-width=".2" stroke-dasharray="3 .8 .6 .8"`));
  }
  for (const p of swinging) {
    if (!p.hinge) continue;
    const [hinge, free] = p.hinge === "left" ? [p.x, p.x + p.w] : [p.x + p.w, p.x];
    const r = p.w * s;
    const face = d(p.z + p.d);
    sheet.add(
      `<path data-swing="${p.id}" d="M${n(first.x(hinge))} ${n(face)}V${n(face + r)}" stroke="${INK}" stroke-width=".3"/>` +
        `<path d="M${n(first.x(hinge))} ${n(face + r)}A${n(r)} ${n(r)} 0 0 ${p.hinge === "left" ? 0 : 1} ${n(first.x(free))} ${n(face)}" stroke="${INK}" stroke-width=".16" stroke-dasharray="1.8 1"/>`,
    );
  }
  for (const p of new Map(drawers.map((p) => [`${p.x} ${p.w}`, p])).values())
    sheet.add(`<path data-pull="${p.id}" d="M${n(first.x(p.x))} ${n(d(p.z + p.d))}v${n(long * s)}h${n(p.w * s)}v${n(-long * s)}" stroke="${INK}" stroke-width=".16" stroke-dasharray="1.8 1"/>`);
  sheet.add("</g>");
  if (reach > 0) {
    // The depth has its number in the cut already: here is how far things come out.
    const front = Math.max(...[...swinging, ...drawers].map((p) => p.z + p.d));
    dim({ axis: "z", span: [front, front + reach] }, d(front), d(front + reach), left - 3.4, { upright: true, edge: left });
  }
  caption(text.above, left + (W * s) / 2, layout.plan + layout.view - 3);

  // What is bought elsewhere: its place would look like a forgotten hole.
  const taken = (x: number, y: number, w: number, h: number) => sheet.labels.some((l) => Math.abs(l.x - x) < (l.w + w) / 2 + 0.5 && Math.abs(l.y - y) < (l.h + h) / 2 + 0.5);
  const inscribe = (words: string, x: number, y: number, w: number, h: number, back?: string) => {
    for (const lines of [[words], words.split(" ")]) {
      const [wide, tall] = [Math.max(...lines.map((own) => textWidth(own))), lines.length * 4.4 - 1.8];
      // In it, or under it where it is too low for words.
      const spots = tall > h - 1 ? [y + h + tall / 2 + 1.2] : [y + h / 2, y + h / 4, y + (h * 3) / 4];
      const cx = x + w / 2;
      for (const cy of spots) {
        if (wide > w + (tall > h - 1 ? 6 : -1) || taken(cx, cy, wide, tall)) continue;
        if (back) sheet.add(box(cx - wide / 2, cy - tall / 2 - 0.5, wide, tall + 1, `fill="${back}"`));
        lines.forEach((own, i) => sheet.text(own, cx, cy + (i - (lines.length - 1) / 2) * 4.4, { color: "#565b61", weight: 560 }));
        return;
      }
    }
  };
  for (const { type, cutout, ...a } of appliancesOf(build)) {
    // A screen over low furniture would need a taller drawing than the furniture itself.
    if (a.y + a.h > H) continue;
    const words = type === "screen" ? text.screen : text.place(t.engine.kitchen.modules[type]);
    const own = cutout ? { x: first.x(a.x), y: d(a.z), w: a.w * s, h: a.d * s } : { x: first.x(a.x), y: first.y(a.y + a.h), w: a.w * s, h: a.h * s };
    sheet.add(box(own.x, own.y, own.w, own.h, `data-appliance="${type}" stroke="#565b61" stroke-width=".16" stroke-dasharray="1.6 1"`));
    inscribe(words, own.x, own.y, own.w, own.h, cutout && cover[0] ? fill(cover[0]) : undefined);
  }

  /* How it stands, where the paper is free: nobody has to put three views together in their head. */
  const places = [
    { x: wall + HATCH + 9, y: PAD + 6, width: LYING.width - PAD - (wall + HATCH + 9), height: layout.floor - PAD - 6, under: layout.under - 4.5, least: 46 },
    // Under the view from above, beside the block.
    { x: PAD, y: layout.plan + layout.view + 1, width: LYING.width - layout.width - 2 * PAD - 2, height: LYING.height - PAD - 6 - (layout.plan + layout.view + 1), under: 5, least: layout.beside ? 60 : Infinity },
  ];
  const free = places.find((own) => own.width >= own.least && own.height >= 22);
  if (free) {
    const view = plainView({ ...input, plan: { moves: {}, bounds: { min: [X[0], 0, Z[0]], max: [X[1], H, Z[1]] }, steps: [] } }, free);
    const ground = free === places[0] ? floor : free.y + free.height;
    sheet.add(`<g data-view="space">${nested(view, free.x + (free.width - view.width) / 2, ground - view.height, true)}</g>`);
    caption(text.space, free.x + free.width / 2, ground + free.under);
  }

  /* 5. Notes and the block in the lower right corner. */
  const bx = LYING.width - layout.width - 0.25;
  const by = LYING.height - BLOCK.height - 0.25;
  const [nx, ny] = layout.beside ? [layout.x, layout.plan + 1.5] : [PAD, layout.plan + layout.view + 3];
  sheet.text(text.notes, nx, ny, { anchor: "start", size: FONT * 1.15, weight: 720 });
  layout.lines.forEach((words, i) => sheet.text(words.trimStart(), nx + (words.startsWith(" ") ? HANG : 0), ny + 5.4 + i * NOTE, { anchor: "start", weight: 500 }));
  drawBlock(sheet, { type: text.name, ...info, scale: scaleText(Math.round(100 / s) / 100) }, bx, by, layout.width);
  return sheet.done(LYING.width, LYING.height, s, [text.name, info.title].filter(Boolean).join(", "));
}

/** Through the middle of the opening that says most: one with drawers, else with a rail, else the widest. */
function cutAt(parts: readonly Part[], tiers: readonly Tier[]): { cut: number; from: number } {
  const openings = tiers[0]?.openings ?? [];
  const holds = (name: Part["name"], [from, to]: Span) => parts.some((p) => p.name === name && p.x < (from + to) / 2 && p.x + p.w > (from + to) / 2);
  const widest = [...openings].sort((a, b) => b[1] - b[0] - (a[1] - a[0]));
  const best = widest.find((o) => holds("drawer-front", o)) ?? widest.find((o) => holds("rail", o)) ?? widest[0];
  const [x0, x1] = around(parts.map(xOf));
  const [from, to] = best ?? [x0, x1];
  // Beside the middle, where two doors meet, and never along a board that stands.
  const free = (x: number) => parts.every((p) => p.w > 40 || x < p.x - 1 || x > p.x + p.w + 1);
  const middle = (from + to) / 2 + 7;
  for (let step = 0; step < (to - from) / 2 - 8; step += 4) for (const x of [middle + step, middle - step]) if (free(x)) return { cut: x, from };
  return { cut: middle, from };
}

/** For furniture in two rows: the height of the worktop, the space over it, the upper cabinets. */
function levelsOf(parts: readonly Part[], lower: Tier | undefined, upper: Tier | undefined): Span[] {
  if (!lower || !upper) return [];
  const table = Math.max(lower.height[1], ...parts.filter((p) => p.name === "worktop" && p.y < upper.height[0]).map((p) => p.y + p.h));
  const start = Math.min(...parts.filter((p) => p.y >= table - 1 && (UPRIGHT.has(p.name) || p.name === "bottom")).map((p) => p.y));
  const end = Math.max(...parts.map((p) => p.y + p.h));
  return ([[0, table], [table, start], [start, end]] as Span[]).filter(([a, b]) => b - a > 1);
}

/** Only what is known about this very furniture. */
function notesOf({ build, parts }: DrawingInput, { room, confirmed }: DocumentInfo, doors: Part[]): string[] {
  const notes: string[] = [text.units];
  if (doors.some((d) => d.hinge)) notes.push(text.hinge);
  const gaps = doors.flatMap((a) => doors.filter((b) => b !== a && b.x >= a.x + a.w && overlap(yOf(a), yOf(b)) > 0).map((b) => b.x - a.x - a.w)).filter((gap) => gap < 10);
  if (gaps.length > 0) notes.push(text.gap(mm(Math.min(...gaps))));
  const materials = new Map<string, string[]>();
  for (const row of parts) {
    const own = materialOf(row);
    if (!own) continue;
    const role = text.roles[row.role];
    const list = materials.get(own) ?? [];
    if (!list.includes(role)) materials.set(own, [...list, role]);
  }
  notes.push(`${[...materials].map(([material, roles]) => `${roles.join(", ")}: ${material}`).join(". ")}.`.replace(/(^|\. )(\p{Ll})/gu, (_, a: string, b: string) => a + b.toUpperCase()));
  const check = room && (room.width || room.height) ? text.room([room.width && text.roomWidth(mm(room.width)), room.height && text.roomHeight(mm(room.height))].filter(Boolean).join(", ")) : text.check;
  // The size of a cut-out is on the paper that comes with the sink, not here.
  const cut = [...new Set(appliancesOf(build).flatMap((own) => (own.cutout ? [t.engine.kitchen.modules[own.type as "sink"]] : [])))];
  notes.push(cut.length > 0 ? `${check} ${text.cutout(cut.join(", "))}` : check);
  // The same height as in the assembly step: where the wall is drilled.
  const screws = build.hardwareItems.filter((item) => item.type === "wall-bracket-screw").flatMap((item) => item.places.filter((place) => place.joins.some((a) => a.kind === "wall")));
  const at = [...new Set(screws.map((place) => place.at[1]))].sort((a, b) => a - b);
  if (at.length > 0) notes.push(text.wall(screws.length, at.map(mm).join(", ")));
  if (zonesNote(build)) notes[0] += ` ${zonesNote(build)}`;
  if (confirmed !== true) notes.push(t.explode.hardwareList.unconfirmed);
  return notes.map((words, i) => `${i + 1}. ${words}`);
}

const materialOf = (row: NumberedPart) => (row.material ? (isPanel(row) ? text.panel : (name: string, thick: string) => `${name} ${thick} mm`)(t.engine.materials[row.material], mm(row.thickness)) : null);

function wrap(notes: readonly string[], width: number): string[] {
  const out: string[] = [];
  for (const note of notes) {
    let line = "";
    // The next lines stand under the words, not under the number: a space at the start says so.
    // A number stays with its unit.
    for (const word of note.replace(/ (?=(mm|ta)(?!\p{L}))/gu, "\u00a0").split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (line && textWidth(next) > width - HANG) {
        out.push(line);
        line = ` ${word}`;
      } else line = next;
    }
    out.push(line);
  }
  return out;
}
