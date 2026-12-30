import type { Drawing, DrawingInput, Drawings, HardwareItem, HardwarePlace, NumberedPart, Part } from "@/lib/contracts";
import { t } from "@/lib/i18n";
import { colorOf, GLASS, isGlass, shade } from "./exploded";
import { FONT, HAIR, INK, LINE, PAPER, Sheet, n, scaleFor, scaleText, textWidth, mm } from "./svg";

/** Room for two rows of dimensions. */
const LEFT = 17;
const TOP = 17;
const BOTTOM = 9;
/** Heights are written inside an opening only where a number fits. */
const MIN_GAP = 6;

const rowsById = (parts: NumberedPart[]) => new Map(parts.flatMap((row) => row.partIds.map((id) => [id, row] as const)));

interface Flat {
  part: Part;
  /** Along the paper and up, mm of the furniture. */
  u: number;
  v: number;
  w: number;
  h: number;
  /** Larger is nearer to the eye. */
  near: number;
}

const rect = (x: number, y: number, w: number, h: number, extra: string) => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" ${extra}/>`;

/** Clear heights between the boards that lie one over another, as [from, to]. */
function clearHeights(flats: Pick<Flat, "v" | "h">[]): [number, number][] {
  const sorted = flats.map(({ v, h }) => [v, v + h] as const).sort((a, b) => a[0] - b[0]);
  const gaps: [number, number][] = [];
  let top: number | null = null;
  for (const [from, to] of sorted) {
    if (top !== null && from > top) gaps.push([top, from]);
    top = Math.max(top ?? to, to);
  }
  return gaps;
}

/** Two views with a heading fill one page. */
const ROOM = 127;

/** From the floor to the highest board: a desk may carry a shelf over its own height. */
const heightOf = (build: DrawingInput["build"]) => Math.max(build.spec.height, ...build.parts.map((p) => p.y + p.h));

export const front: Drawings["front"] = ({ build, parts }, options = {}): Drawing => {
  const doors = options.doors ?? false;
  const { width: W } = build.spec;
  const H = heightOf(build);
  const rows = rowsById(parts);
  const s = 1 / scaleFor([W, H], [PAPER.width - LEFT - 6, ROOM - TOP - BOTTOM]);
  const [ox, oy] = [LEFT, TOP + H * s];
  const width = LEFT + W * s + 6;
  const height = oy + BOTTOM;
  const sheet = new Sheet();

  const flats: Flat[] = build.parts
    .filter((p) => rows.has(p.id) && (doors || p.name !== "door"))
    .map((part) => ({ part, u: part.x, v: part.y, w: part.w, h: part.h, near: part.z + part.d }))
    .sort((a, b) => a.near - b.near);
  const handles = new Map<string, { item: HardwareItem; place: HardwarePlace }[]>();
  for (const item of build.hardwareItems)
    if (item.type === "handle")
      for (const place of item.places) {
        const on = place.joins.find((a) => a.kind === "part")?.id;
        if (on) handles.set(on, [...(handles.get(on) ?? []), { item, place }]);
      }
  for (const { part, u, v, w, h } of flats) {
    const color = part.role === "back" ? shade(colorOf(rows.get(part.id)), 0.93) : colorOf(rows.get(part.id));
    sheet.add(rect(ox + u * s, oy - (v + h) * s, w * s, h * s, `data-part="${part.id}" data-no="${rows.get(part.id)!.no}" fill="${color}"${isGlass(rows.get(part.id)) ? GLASS : ""} stroke="${INK}" stroke-width="${HAIR}"`));
    // In its true place and size, right on its front: a door before a drawer covers the handle too.
    for (const { item, place } of handles.get(part.id) ?? []) {
      const { x, y, w, h } = place.box;
      sheet.add(rect(ox + x * s, oy - (y + h) * s, w * s, h * s, `data-place="${place.id}" data-key="${item.key}" rx=".15" fill="${INK}"`));
    }
  }

  const covers = (f: Flat, x: number, y: number) => x > f.u && x < f.u + f.w && y > f.v && y < f.v + f.h;
  const shown = flats.flatMap((own) => (handles.get(own.part.id) ?? []).filter(({ place: { at } }) => !flats.some((f) => f.near > own.near + 1 && covers(f, at[0], at[1]))));
  const words = shown.length > 0 ? t.explode.drawing.handles([...new Set(shown.map(({ item }) => item.size))].join(", "), shown.length) : "";
  if (words && textWidth(words) + 12 < width - ox) sheet.text(words, ox, height - 2, { anchor: "start", color: "#565b61", weight: 560 });

  // Clear heights inside every opening, from the boards that are really there.
  if (!doors) {
    const uprights = [...new Set(flats.filter(({ part }) => part.name === "side" || part.name === "divider").map((f) => f.u))].sort((a, b) => a - b);
    for (let i = 0; i + 1 < uprights.length; i++) {
      const [from, to] = [uprights[i]! + 16, uprights[i + 1]!];
      const mid = (from + to) / 2;
      const across = flats.filter((f) => ["shelf", "top", "bottom", "drawer-front", "rail", "worktop"].includes(f.part.name) && f.u <= mid && f.u + f.w >= mid);
      if (across.length < 2 || (to - from) * s < 9) continue;
      for (const [low, high] of clearHeights(across)) {
        if ((high - low) * s < MIN_GAP) continue;
        const text = mm(high - low);
        const x = ox + mid * s;
        const [y1, y2] = [oy - high * s, oy - low * s];
        const half = 2.6;
        const cap = `M${n(x - 1)} ${n(y1)}h2M${n(x - 1)} ${n(y2)}h2`;
        const line = y2 - y1 > 2 * half + 1.5 ? `M${n(x)} ${n(y1)}V${n((y1 + y2) / 2 - half)}M${n(x)} ${n((y1 + y2) / 2 + half)}V${n(y2)}` : "";
        sheet.add(`<path d="${cap}${line}" stroke="#2b59e0" stroke-width="${HAIR}"/>`);
        if (textWidth(text) < (to - from) * s - 1) sheet.text(text, x, (y1 + y2) / 2, { color: "#2b59e0" });
      }
    }
    // Clear widths over the furniture.
    if (uprights.length > 2)
      for (let i = 0; i + 1 < uprights.length; i++) {
        const [from, to] = [uprights[i]! + 16, uprights[i + 1]!];
        if (textWidth(mm(to - from)) < (to - from) * s) sheet.dimension(ox + from * s, ox + to * s, TOP - 4, to - from);
      }
  }
  sheet.dimension(ox, ox + W * s, TOP - 10.5, W);
  sheet.dimension(oy - H * s, oy, LEFT - 5, H, { upright: true });
  sheet.add(`<path d="M${n(ox - 4)} ${n(oy)}H${n(width)}" stroke="${INK}" stroke-width="${LINE}"/>`);
  sheet.text(scaleText(1 / s), width, height - 2, { anchor: "end", color: "#565b61", weight: 560 });
  return sheet.done(width, height, s, doors ? t.explode.drawing.front : t.explode.drawing.frontOpen);
};

/** The cut runs through the middle of a section; the viewer looks to the left, the front is on the left. */
export const side: Drawings["side"] = ({ build, parts }, options = {}): Drawing => {
  const { depth: D } = build.spec;
  const H = heightOf(build);
  const rows = rowsById(parts);
  const uprights = [...new Set(build.parts.filter((p) => p.name === "side" || p.name === "divider").map((p) => p.x))].sort((a, b) => a - b);
  const section = Math.max(0, Math.min(options.section ?? 0, uprights.length - 2));
  const left = uprights[section] ?? 0;
  const right = uprights[section + 1] ?? build.spec.width;
  // Two doors meet exactly in the middle of a section, so the cut passes a little beside it.
  const cut = (left + 16 + right) / 2 + 7;
  const s = 1 / scaleFor([D, H], [80, ROOM - TOP - BOTTOM]);
  const heights = 11;
  const [ox, oy] = [LEFT, TOP + H * s];
  const width = Math.max(LEFT + D * s + heights + 6, 46);
  const height = oy + BOTTOM;
  const sheet = new Sheet();
  sheet.add(
    `<defs><pattern id="cut" width="1.1" height="1.1" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V1.1" stroke="${INK}" stroke-width=".3"/></pattern></defs>`,
  );
  const x = (z: number) => ox + (D - z) * s;

  const visible = build.parts.filter((p) => rows.has(p.id) && p.x < cut && p.x + p.w > left - 1);
  // Behind the cut first, nearer ones over them, the cut itself on top.
  const isCut = (p: Part) => p.x + p.w > cut;
  for (const p of [...visible].sort((a, b) => Number(isCut(a)) - Number(isCut(b)) || a.x + a.w - (b.x + b.w))) {
    const [px, py, w, h] = [x(p.z + p.d), oy - (p.y + p.h) * s, p.d * s, p.h * s];
    const data = `data-part="${p.id}" data-no="${rows.get(p.id)!.no}"`;
    if (!isCut(p)) sheet.add(rect(px, py, w, h, `${data} fill="${shade(colorOf(rows.get(p.id)), 0.97)}" stroke="${INK}" stroke-width="${HAIR * 0.7}"`));
    else if (Math.min(w, h) < 0.5) sheet.add(rect(px, py, w, h, `${data} fill="${INK}"`));
    else sheet.add(rect(px, py, w, h, `${data} fill="#fff"`) + rect(px, py, w, h, `fill="url(#cut)" stroke="${INK}" stroke-width="${LINE}"`));
  }

  // Heights of the shelves above the floor, on a line of their own behind the back.
  const boards = visible.filter((p) => isCut(p) && ["shelf", "top", "bottom", "drawer-front"].includes(p.name)).map((p) => ({ v: p.y, h: p.h }));
  for (const [low, high] of clearHeights(boards)) {
    if ((high - low) * s < MIN_GAP) continue;
    sheet.dimension(oy - high * s, oy - low * s, x(0) + 3, high - low, { upright: true, side: 1, reach: 1 });
  }
  sheet.dimension(ox, ox + D * s, TOP - 5, D);
  sheet.dimension(oy - H * s, oy, LEFT - 5, H, { upright: true });
  sheet.add(`<path d="M${n(ox - 4)} ${n(oy)}H${n(x(0) + 4)}" stroke="${INK}" stroke-width="${LINE}"/>`);
  // Shallow furniture: the words step aside rather than touch.
  const inset = Math.min(4, (D * s - 1.5) / 2);
  sheet.text(t.explode.drawing.ends.front, ox + inset, oy + 3, { anchor: "end", color: "#565b61", weight: 560 });
  sheet.text(t.explode.drawing.ends.back, x(0) - inset, oy + 3, { anchor: "start", color: "#565b61", weight: 560 });
  sheet.text(scaleText(1 / s), width, height - 2, { anchor: "end", color: "#565b61", weight: 560 });
  return sheet.done(width, height, s, t.explode.drawing.side(section + 1));
};
void FONT;
