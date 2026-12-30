import { formatNumber } from "@/lib/format";
import type { Drawing, DrawingLabel } from "@/lib/contracts";

/**
 * One unit of every drawing is one millimetre of paper, so "letters of 2.5 mm"
 * and "scale 1:20" can be read straight from the numbers.
 */
export const PAPER = { width: 186, height: 273 } as const;

/** Letters are 0.655 of the font size high: 3.9 gives 2.55 mm. */
export const FONT = 3.9;
const LETTER = 0.655;
export const INK = "#23262a";
export const MEASURE = "#2b59e0";
export const HAIR = 0.18;
export const LINE = 0.3;

const FONT_STACK = "var(--font-xonabop-display,'Xonabop Display'),'Arial Narrow',sans-serif";

const WIDE: Record<string, number> = { " ": 0.13, "\u00A0": 0.13, ".": 0.21, ",": 0.22, ":": 0.2, "1": 0.34, i: 0.18, l: 0.18, j: 0.17, I: 0.19, f: 0.27, r: 0.27, t: 0.29, "ʻ": 0.21, "ʼ": 0.16, "(": 0.2, ")": 0.2, "/": 0.29, "·": 0.22, m: 0.55, w: 0.51, M: 0.54, W: 0.59, "%": 0.63, "×": 0.42, "+": 0.42 };
/** Width of a line in the display face, a little generous. */
export const textWidth = (text: string, size = FONT) => [...text].reduce((sum, c) => sum + (WIDE[c] ?? (c >= "A" && c <= "Z" ? 0.44 : 0.39)), 0) * size * 1.03;

export const n = (value: number) => String(Math.round(value * 100) / 100);
export const escape = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const path = (points: readonly (readonly [number, number])[], close = true) => `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}${close ? "Z" : ""}`;
/** "2 300", as on every other page: lists, cards and drawings write a size the same way. */
export const mm = formatNumber;

/** Collects shapes and every word on the paper. */
export class Sheet {
  readonly out: string[] = [];
  readonly labels: DrawingLabel[] = [];
  minText = Infinity;

  add(svg: string) {
    this.out.push(svg);
  }

  text(text: string, x: number, y: number, options: { size?: number; color?: string; anchor?: "start" | "middle" | "end"; turn?: boolean; weight?: number; label?: Partial<DrawingLabel> } = {}) {
    const { size = FONT, color = INK, anchor = "middle", turn = false, weight = 640, label } = options;
    const w = textWidth(text, size);
    const h = size * LETTER;
    const shift = anchor === "middle" ? 0 : anchor === "start" ? w / 2 : -w / 2;
    // x, y is the middle of the letters, not the base line.
    const place = turn ? `transform="translate(${n(x + h / 2)} ${n(y)}) rotate(-90)"` : `x="${n(x)}" y="${n(y + h / 2)}"`;
    this.out.push(
      `<text ${place} font-size="${n(size)}" font-weight="${weight}" fill="${color}"${anchor === "start" ? "" : ` text-anchor="${anchor}"`}>${escape(text)}</text>`,
    );
    this.labels.push({ text, x: turn ? x : x + shift, y: turn ? y - shift : y, w: turn ? h : w, h: turn ? w : h, ...label });
    this.minText = Math.min(this.minText, h);
  }

  bubble(text: string, x: number, y: number, radius: number, options: { target?: { x: number; y: number }; label: Partial<DrawingLabel>; tone?: "part" | "hardware"; data?: string; behind?: boolean }) {
    const { target, label, tone = "part", data = "", behind = false } = options;
    const solid = tone === "part";
    if (target) {
      const length = Math.hypot(target.x - x, target.y - y);
      const from = [x + ((target.x - x) / length) * radius, y + ((target.y - y) / length) * radius] as const;
      this.out.push(
        `<path d="${path([from, [target.x, target.y]], false)}" stroke="#fff" stroke-width=".9" stroke-opacity=".75"/>` +
          `<path d="${path([from, [target.x, target.y]], false)}" stroke="${MEASURE}" stroke-width=".32"/>` +
          // Behind a board: an open dashed ring says "in there".
          (behind ? `<circle cx="${n(target.x)}" cy="${n(target.y)}" r="1.2" fill="#fff" stroke="${MEASURE}" stroke-width=".3" stroke-dasharray=".7 .45"/>` : `<circle cx="${n(target.x)}" cy="${n(target.y)}" r=".7" fill="${MEASURE}"/>`),
      );
    }
    this.out.push(
      `<g class="bubble"${data}><circle cx="${n(x)}" cy="${n(y)}" r="${n(radius)}" fill="${solid ? MEASURE : "#fff"}" stroke="${solid ? "#fff" : MEASURE}" stroke-width=".4"/>`,
    );
    const size = FONT;
    this.text(text, x, y, { size, color: solid ? "#fff" : MEASURE, weight: 760 });
    this.out.push("</g>");
    // The bubble is what must not be covered, not only its letters.
    Object.assign(this.labels.at(-1)!, { w: radius * 2, h: radius * 2, ...(target && { target }), ...label });
  }

  /** Dimension line with ticks across it and the size in its middle. */
  dimension(from: number, to: number, at: number, value: number, options: { upright?: boolean; side?: 1 | -1; reach?: number } = {}) {
    const { upright = false, side = -1, reach = 1.4 } = options;
    const p = (along: number, across: number) => (upright ? ([across, along] as const) : ([along, across] as const));
    this.out.push(
      `<path d="${path([p(from, at), p(to, at)], false)}${path([p(from, at - reach), p(from, at + reach)], false)}${path([p(to, at - reach), p(to, at + reach)], false)}" stroke="${MEASURE}" stroke-width="${HAIR + 0.04}"/>`,
    );
    const [x, y] = p((from + to) / 2, at + side * 2.6);
    this.text(mm(value), x, y, { color: MEASURE, turn: upright });
  }

  done(width: number, height: number, scale: number, title: string): Drawing {
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(width)} ${n(height)}" role="img" aria-label="${escape(title)}" fill="none" ` +
      `style="font-family:${FONT_STACK};--w:${n(width)}mm">${this.out.join("")}</svg>`;
    return { svg, width, height, scale, labels: this.labels, minText: this.minText === Infinity ? FONT * LETTER : this.minText };
  }
}

const SCALES = [1, 2, 2.5, 4, 5, 7.5, 10, 12.5, 15, 20, 25, 30, 40, 50, 75, 100];
/** The largest usual scale at which something of this size fits. */
export function scaleFor(size: readonly [number, number], room: readonly [number, number]): number {
  const need = Math.max(size[0] / room[0], size[1] / room[1]);
  return SCALES.find((s) => s >= need) ?? Math.ceil(need / 10) * 10;
}
export const scaleText = (denominator: number) => `M 1:${String(denominator).replace(".", ",")}`;

/** Moves values on a line apart until none is closer than `step`, keeping their order. */
export function spread(values: number[], step: number, from: number, to: number): number[] {
  const order = values.map((v, i) => [v, i] as const).sort((a, b) => a[0] - b[0]);
  // Pool neighbours that push each other, each pool sits around its own middle.
  const pools: { sum: number; items: number[] }[] = [];
  const start = (pool: { sum: number; items: number[] }) => Math.min(to - (pool.items.length - 1) * step, Math.max(from, pool.sum / pool.items.length - ((pool.items.length - 1) * step) / 2));
  for (const [value, i] of order) {
    pools.push({ sum: value, items: [i] });
    while (pools.length > 1) {
      const [a, b] = [pools.at(-2)!, pools.at(-1)!];
      if (start(a) + a.items.length * step <= start(b) + 1e-9) break;
      pools.splice(-2, 2, { sum: a.sum + b.sum, items: [...a.items, ...b.items] });
    }
  }
  const result = [...values];
  for (const pool of pools) pool.items.forEach((i, k) => (result[i] = start(pool) + k * step));
  return result;
}
