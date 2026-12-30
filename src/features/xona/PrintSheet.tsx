"use client";

import { SamplePriceTag } from "@/components/ui";
import type { PublicQuote } from "@/lib/contracts";
import { formatDate, formatNumber, todayIso } from "@/lib/format";
import { t } from "@/lib/i18n";
import type { Opening, Plan, PlanItem } from "@/lib/projects";
import { Dimension, Drawing, Fronts, RoomLines } from "./Drawing";
import { bodiesOf, roomRect, toFront, turnOf, wallLength, type Body } from "./logic/geometry";
import type { Problem } from "./logic/issues";
import { wordsOf } from "./panels";
import "./print.css";

const text = t.xona;
const words = text.print;
/** The width of an A4 page between its margins, mm, and what is left of its height without a table. */
const PAPER = { w: 186, h: 214 };
const ROW = 7;
/** A longer table goes on to a second page rather than make the plan smaller than this. */
const LEAST = 120;
const SCALES = [20, 25, 30, 40, 50, 75, 100, 125, 150];
const PX = 25.4 / 96;
/** Lines around the plan, px: openings first, then the whole room. */
const LINES = { openings: 40, room: 62, all: 84 };

/** The largest usual scale that leaves room on the page for this many lines of text under the plan. */
export function scaleFor({ width, length }: Pick<Plan, "width" | "length">, lines: number): number {
  const room = { w: PAPER.w - 2 * LINES.all * PX, h: Math.max(LEAST, PAPER.h - lines * ROW) - 2 * LINES.all * PX };
  return SCALES.find((scale) => width / scale <= room.w && length / scale <= room.h) ?? SCALES.at(-1)!;
}

/** The wall a thing is measured from: the one behind it, or the nearest for a thing without a back. */
export function placeOf(plan: Plan, { item, rect }: Body): { wall: number; corner: number; away: number } {
  const from = (wall: number) => {
    const { x, y } = toFront(roomRect(plan), turnOf(wall), rect);
    return { wall, corner: x, away: y };
  };
  if (item) return from(item.turn / 90);
  return [0, 1, 2, 3].map(from).sort((a, b) => a.away - b.away)[0]!;
}

interface PrintSheetProps {
  plan: Plan;
  problems: Problem[];
  priceOf: (item: PlanItem) => PublicQuote | null;
  total: number | null;
}

/** One A4 for the maker: the plan at a round scale, every distance as a number, and what is still wrong. */
export function PrintSheet({ plan, problems, priceOf, total }: PrintSheetProps) {
  const bodies = bodiesOf(plan);
  const scale = scaleFor(plan, bodies.length + plan.openings.length + 2 * problems.length);
  const u = PX * scale;
  const edge = LINES.all * u;
  const [w, h] = [plan.width + 2 * edge, plan.length + 2 * edge];
  const nameOf = (id: string) => bodies.find((body) => body.id === id)?.name ?? "";
  const cell = "border-b border-line py-1.5 pr-4 text-left align-baseline";
  return (
    <div className="room-sheet" aria-hidden>
      <div className="flex items-baseline justify-between gap-6">
        <p className="display text-[26pt]">{plan.name}</p>
        <p className="display text-[18pt]">{t.common.brand}</p>
      </div>
      <p className="mt-1.5">
        {words.room(`${formatNumber(plan.width)} × ${formatNumber(plan.length)}`)}, {words.ceiling(formatNumber(plan.height))}. <strong>{words.scale(scale)}</strong>. {words.date(formatDate(todayIso()), todayIso().slice(0, 4))}.
      </p>
      <svg viewBox={`${-edge} ${-edge} ${w} ${h}`} style={{ width: `${w / scale}mm`, height: `${h / scale}mm` }} className="mx-auto mb-5 mt-1 block">
        <Drawing plan={plan} u={u} mode="print" problems={problems} />
        <Fronts plan={plan} u={u} />
        <OpeningChains plan={plan} u={u} />
        <RoomLines plan={plan} u={u} near={LINES.room} letter={100 / u + 13} dark />
      </svg>

      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b-2 border-graphite">
            {[words.no, words.name, words.size, words.wall, words.corner, words.away, words.price].map((name) => (
              <th key={name} scope="col" className="pb-1.5 pr-3 text-left align-bottom font-semibold last:pr-0! last:text-right">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {bodies.map((body, i) => {
            const { wall, corner, away } = placeOf(plan, body);
            const taken = plan.taken.find(({ id }) => id === body.id);
            const size = body.item ? [body.item.spec.width, body.item.spec.height, body.item.spec.depth] : [taken!.width, taken!.height, taken!.depth];
            const price = body.item ? priceOf(body.item) : null;
            return (
              <tr key={body.id}>
                <td className={`${cell} font-bold`}>{i + 1}</td>
                <td className={`${cell} font-semibold`}>{body.name}</td>
                <td className={cell}>{size.map(formatNumber).join(" × ")}</td>
                <td className={cell}>{text.walls[wall]}</td>
                <td className={cell}>{formatNumber(corner)}</td>
                <td className={cell}>{formatNumber(away)}</td>
                <td className={`${cell} pr-0! text-right`}>{body.item ? (price ? formatNumber(price.total) : "") : words.own}</td>
              </tr>
            );
          })}
          {plan.openings.map((one) => (
            <tr key={one.id}>
              <td className={cell} />
              <td className={`${cell} font-semibold`}>{words[one.kind]}</td>
              <td className={cell}>
                {formatNumber(one.width)} × {formatNumber(one.height)} <span className="text-graphite-soft">({words.openingSize})</span>
              </td>
              <td className={cell}>{text.walls[one.wall]}</td>
              <td className={cell}>{formatNumber(one.offset)}</td>
              <td className={cell} colSpan={2}>
                {one.kind === "window" ? words.sill(formatNumber(one.sill)) : text.opening.swings[one.swing ?? "left"]}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-3 flex items-start justify-between gap-8">
        <div>
          <p className="display text-[18pt]">{problems.length === 0 ? text.problems.good : text.problems.count(problems.filter(({ level }) => level === "error").length, problems.filter(({ level }) => level === "warning").length)}</p>
          {problems.map((problem, i) => {
            const { title, more } = wordsOf(problem, nameOf);
            return (
              <p key={i}>
                {title}. {more}
              </p>
            );
          })}
        </div>
        {total !== null && plan.items.length > 0 ? (
          <p className="shrink-0 text-right">
            {words.total} <span className="display ml-1 text-[18pt]">{formatNumber(total)}</span> {t.common.som} <SamplePriceTag />
          </p>
        ) : null}
      </div>
      <p className="mt-3 text-graphite-soft">
        {words.note} {words.paper}
      </p>
    </div>
  );
}

/** From corner to corner along every wall that has a door, a window or a piece at it. */
function OpeningChains({ plan, u }: { plan: Plan; u: number }) {
  const away = LINES.openings * u;
  return [0, 1, 2, 3].flatMap((wall) => {
    const here = plan.openings.filter((one: Opening) => one.wall === wall);
    // Along a wall without any, the pieces that stand at it.
    const list = here.length > 0 ? here : bodiesOf(plan).flatMap(({ rect }) => {
      const off = [rect.y, plan.width - rect.x - rect.w, plan.length - rect.y - rect.h, rect.x][wall]!;
      if (off > 20) return [];
      const [from, width] = wall % 2 === 0 ? [rect.x, rect.w] : [rect.y, rect.h];
      return [{ offset: wall > 1 ? wallLength(plan, wall) - from - width : from, width }];
    });
    if (list.length === 0) return [];
    const length = wallLength(plan, wall);
    const turned = wall === 2 || wall === 3;
    const marks = [...new Set([0, length, ...list.flatMap(({ offset, width }) => [offset, offset + width])])].map((v) => (turned ? length - v : v)).sort((a, b) => a - b);
    const at = [-away, plan.width + away, plan.length + away, -away][wall]!;
    /** A number that does not fit between its ticks stands behind the end of the chain. */
    const aside = (i: number) => {
      const wide = 24;
      const room = (marks[i + 1]! - marks[i]!) / u;
      if (room > wide + 6 || (i > 0 && i < marks.length - 2)) return 0;
      return ((room + wide) / 2 + 5) * (i === 0 ? -1 : 1);
    };
    return marks.slice(1).map((to, i) => (
      <Dimension key={`${wall}${i}`} small aside={aside(i)} axis={wall % 2 === 0 ? "x" : "y"} at={at} from={marks[i]!} to={to} u={u} value={to - marks[i]!} side={wall === 1 ? 1 : wall === 3 ? 1 : -1} />
    ));
  });
}
