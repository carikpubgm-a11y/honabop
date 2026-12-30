import { MATERIALS, type Drawing, type Drawings } from "@/lib/contracts";
import { t } from "@/lib/i18n";
import { colorOf } from "./exploded";
import { FONT, HAIR, INK, LINE, PAPER, Sheet, mm, n, path, scaleFor, scaleText, textWidth } from "./svg";

/** One sheet with everything that is sawn from it. Numbers are those of the parts list. */
export const sheet: Drawings["sheet"] = ({ parts, plan }, no): Drawing => {
  const { nest, material } = plan;
  const { length, width, trim } = nest.sheet;
  const s = 1 / scaleFor([length, width], [PAPER.width - 14, 140]);
  const [ox, oy] = [12, 10];
  const paper = new Sheet();
  const rowOf = new Map(parts.flatMap((row) => row.partIds.map((id) => [id, row] as const)));
  paper.add(`<defs><pattern id="rest" width="1.6" height="1.6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V1.6" stroke="#9a9a94" stroke-width=".25"/></pattern></defs>`);
  paper.add(`<rect x="${ox}" y="${oy}" width="${n(length * s)}" height="${n(width * s)}" fill="url(#rest)" stroke="${INK}" stroke-width="${LINE}"/>`);
  paper.add(
    `<rect x="${n(ox + trim * s)}" y="${n(oy + trim * s)}" width="${n((length - 2 * trim) * s)}" height="${n((width - 2 * trim) * s)}" stroke="${INK}" stroke-width="${HAIR}" stroke-dasharray="1.2 .8"/>`,
  );
  /** Too small for words of their own size: said under the sheet. */
  const small = new Map<string, string>();
  for (const piece of nest.sheets[no - 1]?.placements ?? []) {
    // Ids of a batch carry the order in front: "2/side-1".
    const id = piece.id.slice(piece.id.indexOf("/") + 1);
    const row = rowOf.get(id);
    const [x, y, w, h] = [ox + piece.x * s, oy + piece.y * s, piece.w * s, piece.h * s];
    paper.add(`<g data-part="${id}" data-no="${row?.no ?? ""}"><rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="#fff"/><rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${colorOf(row)}" fill-opacity=".35" stroke="${INK}" stroke-width="${LINE * 0.8}"/></g>`);
    const upright = h > w;
    const [along, across] = upright ? [h, w] : [w, h];
    const [cx, cy] = [x + w / 2, y + h / 2];
    const number = String(row?.no ?? piece.label);
    const size = `${mm(piece.a)} × ${mm(piece.b)}`;
    const label = { no: row?.no, partId: id };
    const at = (d: number, e: number) => (upright ? ([cx + e, cy - d] as const) : ([cx + d, cy + e] as const));
    if (across >= 11 && along >= textWidth(size) + 1.5) {
      paper.text(number, ...at(0, -2.4), { size: FONT * 1.45, weight: 780, turn: upright, label });
      paper.text(size, ...at(0, 2.8), { turn: upright });
    } else if (along >= textWidth(number) + textWidth(size) + 5 && across >= FONT * 0.7) {
      const total = textWidth(number) + 2.5 + textWidth(size);
      paper.text(number, ...at(-total / 2 + textWidth(number) / 2, 0), { weight: 780, turn: upright, label });
      paper.text(size, ...at(total / 2 - textWidth(size) / 2, 0), { turn: upright });
    } else {
      paper.text(number, cx, cy, { weight: 780, turn: upright, label });
      small.set(number, size);
    }
  }
  paper.dimension(ox, ox + length * s, oy - 3, length);
  paper.dimension(oy, oy + width * s, ox - 3.5, width, { upright: true });
  const end = oy + width * s + 5;
  if (MATERIALS[material].grain) {
    paper.text(t.maker.plan.grain, ox, end, { anchor: "start", weight: 560 });
    const from = ox + textWidth(t.maker.plan.grain) + 3;
    paper.add(`<path d="${path([[from, end], [from + 16, end]], false)}M${n(from + 1.5)} ${n(end - 1)}l-1.5 1l1.5 1M${n(from + 14.5)} ${n(end - 1)}l1.5 1l-1.5 1" stroke="${INK}" stroke-width="${HAIR}"/>`);
  }
  // What the saw takes, and what is cut off all around: without it nobody can check the sheet.
  paper.text(t.explode.drawing.saw(mm(nest.sheet.kerf), mm(trim)), ox + (MATERIALS[material].grain ? textWidth(t.maker.plan.grain) + 24 : 0), end, { anchor: "start", color: "#565b61", weight: 520 });
  paper.text(scaleText(1 / s), PAPER.width, end, { anchor: "end", color: "#565b61", weight: 560 });
  let bottom = end;
  if (small.size > 0) {
    bottom += 5;
    let x = ox;
    for (const [number, size] of [...small].sort((a, b) => Number(a[0]) - Number(b[0]))) {
      const wide = textWidth(number) + 1.8 + textWidth(size) + 6;
      if (x > ox && x + wide > PAPER.width) [x, bottom] = [ox, bottom + 4.8];
      paper.text(number, x, bottom, { anchor: "start", weight: 780 });
      paper.text(size, x + textWidth(number) + 1.8, bottom, { anchor: "start", weight: 560 });
      x += wide;
    }
  }
  return paper.done(PAPER.width, bottom + 3, s, t.explode.drawing.sheet(t.engine.materials[material], no));
};
