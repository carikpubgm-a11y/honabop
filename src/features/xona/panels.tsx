"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Button, Segmented, TextField } from "@/components/ui";
import { Known, TopView, isKnown } from "./Drawing";
import { NumberInput, TextButton } from "@/features/konstruktor/controls";
import { readMm, readSize } from "@/features/konstruktor/logic/number";
import { Mini } from "@/features/konstruktor/panels";
import type { PublicQuote } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { formatMm, formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";
import { TAKEN_LIMITS, type Opening, type Plan, type PlanItem, type Swing, type Taken } from "@/lib/projects";
import { designPath } from "@/lib/share";
import type { Problem } from "./logic/issues";
import { OPENING_LIMITS, ROOM_LIMITS, copyOf, doorSides, gapsOf, remove, rename, resizeRoom, resizeTaken, setGap, setOpening, settle, turnRound, type Gaps } from "./logic/place";
import type { RoomState } from "./useRoom";

const text = t.xona;

export const sizeText = ({ spec }: Pick<PlanItem, "spec">) => `${sizeIn(spec)} mm`;
/** Without the unit: the head of the list has it. */
const sizeIn = ({ width, height, depth }: { width: number; height: number; depth: number }) => [width, height, depth].map(formatNumber).join(" × ");

export const Badge = ({ n, className }: { n: number; className?: string }) => (
  <span aria-hidden className={cx("grid size-7 shrink-0 place-items-center rounded-full bg-measure text-[15px] font-bold tabular-nums text-white", className)}>
    {n}
  </span>
);

/* Size of the room. */

export function RoomSize({ room }: { room: RoomState }) {
  const { plan, edit } = room;
  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">{text.size.legend}</legend>
      <div className="flex items-end gap-1.5 lg:gap-2">
        {(["width", "length", "height"] as const).map((axis, i) => (
          <div key={axis} className="flex items-end gap-1.5 lg:gap-2">
            {i > 0 ? (
              <span aria-hidden className="pb-2 text-xl leading-none text-graphite-soft lg:pb-4">
                ×
              </span>
            ) : null}
            <span className="block">
              <span aria-hidden className="block text-sm text-graphite-soft">
                {text.size[axis]}
              </span>
              <NumberInput
                label={`${text.size[axis]}, mm`}
                value={plan[axis]}
                read={(raw) => readSize(raw, ROOM_LIMITS[axis])}
                onChange={(value) => edit((old) => resizeRoom(old, axis, value))}
                onStep={(value) => edit((old) => resizeRoom(old, axis, value), `size:${axis}`)}
                onSettle={room.settle}
                className="w-[4.4ch] text-4xl lg:w-[4.2ch] lg:text-[3.375rem]"
              />
            </span>
          </div>
        ))}
        <span aria-hidden className="pb-2 text-sm leading-none text-graphite-soft lg:pb-3.5">
          mm
        </span>
      </div>
    </fieldset>
  );
}

/* What is wrong, in words. */

export function wordsOf({ code, bodies, has = 0, needs = 0, text: own, shift }: Problem, nameOf: (id: string) => string): { title: string; more: string } {
  const words = text.problems;
  const name = nameOf(bodies[0] ?? "");
  switch (code) {
    case "overlap":
      return { title: words.overlap(name, nameOf(bodies[1]!), formatMm(has)), more: "" };
    case "outside":
      return { title: words.outside(name, formatMm(has)), more: "" };
    case "door":
      return { title: words.door(name), more: shift ? words.doorShift(formatMm(shift.by), words.ways[shift.side]) : words.doorNeeds(formatMm(needs)) };
    case "too-high":
      return { title: words.tooHigh(name), more: own ?? words.tooHighText(formatMm(needs), formatMm(has)) };
    case "window":
      return { title: words.window(name, formatMm(has)), more: "" };
    case "front":
      return { title: words.front(name), more: words.frontHas(formatMm(has), formatMm(needs)) };
    case "passage": {
      const names = bodies.map(nameOf).join(", ");
      return has === 0 ? { title: words.passageNone(names), more: "" } : { title: words.passage(names, formatMm(has)), more: words.passageHas(formatMm(needs)) };
    }
    case "openings":
      return { title: words.openings, more: "" };
  }
}

/** A warning is hatched in the colour of its place in the plan. */
const HATCH = "border-clay bg-[repeating-linear-gradient(-45deg,var(--color-clay)_0_2px,transparent_2px_5px)]";

interface ProblemListProps {
  room: RoomState;
  problems: Problem[];
  nameOf: (id: string) => string;
  onSelect?: (id: string) => void;
}
/** Each with the same red hatching as its place in the plan, and a way out. */
export function ProblemList({ room, problems, nameOf, onSelect }: ProblemListProps) {
  const [stuck, setStuck] = useState<string | null>(null);
  const place = (id: string) => {
    const next = settle(room.plan, id);
    const same = JSON.stringify(next) === JSON.stringify(room.plan);
    setStuck(same ? id : null);
    if (!same) room.edit(() => next);
  };
  const all = [...room.plan.items, ...room.plan.taken].map(({ id }) => id);
  // The way out of the first mistake is the next thing to do.
  const first = problems.findIndex(({ level, code }) => level === "error" && code !== "too-high");
  return (
    <ul className="divide-y divide-line border-y border-line">
      {problems.map((problem, i) => {
        const { title, more } = wordsOf(problem, nameOf);
        const id = problem.mover ?? problem.bodies[0];
        return (
          <li key={i} className="flex items-start gap-3 py-3">
            <span aria-hidden className={cx("mt-1 size-4 shrink-0 border-2", problem.level === "error" ? "border-danger bg-danger" : HATCH)} />
            <div className="min-w-0 grow">
              <span aria-hidden className="float-left mr-1.5 flex gap-1">
                {problem.bodies.slice(0, problem.code === "overlap" ? 2 : 1).map((one) => (
                  <Badge key={one} n={all.indexOf(one) + 1} className="size-5! text-xs!" />
                ))}
              </span>
              {onSelect && id ? (
                <button type="button" onClick={() => onSelect(id)} className="block text-left font-semibold leading-snug hover:underline">
                  {title}
                </button>
              ) : (
                <p className="font-semibold leading-snug">{title}</p>
              )}
              {more ? <p className="mt-0.5 text-sm text-graphite-soft">{more}</p> : null}
              {stuck !== null && stuck === id ? (
                <p role="status" className="mt-1 text-sm font-medium text-danger">
                  {text.problems.noFix}
                </p>
              ) : null}
            </div>
            {id && problem.code !== "too-high" ? (
              <button type="button" aria-label={text.problems.fixFor(nameOf(id))} onClick={() => place(id)} className={cx("-my-1.5 min-h-11 shrink-0 rounded-md px-3.5 text-sm font-semibold", i === first ? "bg-measure text-white hover:bg-measure-deep" : "border border-graphite hover:bg-paper-deep")}>
                {text.problems.fix}
              </button>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

export function Verdict({ room, nameOf, onSelect }: Omit<ProblemListProps, "problems">) {
  const { problems, plan } = room;
  const errors = problems.filter(({ level }) => level === "error").length;
  const door = plan.openings.some(({ kind }) => kind === "door");
  // The tightest place in front of a piece, measured to the next thing, the wall or the door.
  const fronts = problems.length > 0 ? [] : plan.items.map(({ id, turn }) => gapsOf(plan, id)[(["down", "left", "up", "right"] as const)[turn / 90]!]);
  const free = fronts.length > 0 ? Math.min(...fronts) : null;
  return (
    <section aria-live="polite">
      <h2 className={cx("flex items-center gap-3 text-head", errors > 0 && "text-danger")}>
        {problems.length > 0 && errors === 0 ? <span aria-hidden className={cx("size-6 shrink-0 border-2", HATCH)} /> : null}
        {problems.length === 0 ? (
          <svg aria-hidden viewBox="0 0 28 28" className="size-7 shrink-0" fill="none">
            <circle cx="14" cy="14" r="14" fill="var(--color-graphite)" />
            <path d="m8 14.5 4.2 4.2L20.2 10" stroke="var(--color-paper)" strokeWidth="2.8" />
          </svg>
        ) : null}
        {problems.length === 0 ? text.problems.good : text.problems.count(errors, problems.length - errors)}
      </h2>
      {problems.length === 0 ? (
        <p className="mt-1 text-graphite-soft max-lg:text-sm">{!door ? text.problems.goodNoDoor : free === null ? text.problems.goodDoor : text.problems.goodText(formatNumber(free))}</p>
      ) : (
        <div className="mt-2 lg:mt-3">
          <ProblemList room={room} problems={problems} nameOf={nameOf} onSelect={onSelect} />
        </div>
      )}
    </section>
  );
}

/* What stands in the room. */

interface ListProps {
  room: RoomState;
  priceOf: (item: PlanItem) => PublicQuote | null;
  onSelect: (id: string) => void;
}
export function BodyList({ room, priceOf, onSelect }: ListProps) {
  const { plan, problems } = room;
  const wrong = new Map<string, Problem["level"]>();
  for (const { code, bodies, level } of problems) for (const id of code === "overlap" ? bodies : bodies.slice(0, 1)) if (wrong.get(id) !== "error") wrong.set(id, level);
  const row = (id: string, n: number, picture: ReactNode, name: string, size: string, price: ReactNode) => (
    <li key={id}>
      <button type="button" onClick={() => onSelect(id)} className={cx("flex w-full items-center gap-3 text-left hover:bg-paper-deep", problems.length > 0 ? "py-1" : "py-2.5")}>
        <Badge n={n} />
        <span className="grid h-14 w-16 shrink-0 place-items-center">{picture}</span>
        <span className="min-w-0 grow">
          <span className="flex items-center gap-2 font-semibold leading-snug">
            <span className="truncate">{name}</span>
            {wrong.has(id) ? <span aria-hidden className={cx("size-3.5 shrink-0 border-2", wrong.get(id) === "error" ? "border-danger bg-danger" : HATCH)} /> : null}
          </span>
          <span className="block text-sm text-graphite-soft">{size}</span>
        </span>
        <span className="shrink-0 text-right font-semibold tabular-nums">{price}</span>
      </button>
    </li>
  );
  return (
    <div>
      <p aria-hidden className="flex justify-between gap-4 pb-1.5 text-sm text-graphite-soft">
        <span className="whitespace-nowrap pl-[7.25rem]">{text.list.sizes}</span>
        <span className="whitespace-nowrap">
          {text.list.price}
        </span>
      </p>
      <ul aria-label={text.list.title} className="divide-y divide-line border-b border-line lg:border-t">
      {plan.items.map((item, i) => {
        const quote = priceOf(item);
        return row(item.id, i + 1, <Mini spec={item.spec} selection={item.selection} className="h-14 w-16" />, item.name, sizeIn(item.spec), quote ? formatNumber(quote.total) : <span className="opacity-45">...</span>);
      })}
      {plan.taken.map((taken, i) => row(taken.id, plan.items.length + i + 1, <Own taken={taken} />, taken.name, sizeIn(taken), <span className="text-sm font-normal text-graphite-soft">{text.taken.own}</span>))}
    </ul>
    </div>
  );
}
/** The place it takes. Of most things nobody has told us what they look like. */
function Own({ taken }: { taken: Taken }) {
  const most = Math.max(taken.width, taken.depth);
  const rect = { x: 0, y: 0, w: taken.width, h: taken.depth };
  const alone = { width: taken.width, length: taken.depth } as Plan;
  const body = { item: null, name: taken.name, high: taken.height, rect };
  if (isKnown(alone, body))
    return (
      <svg aria-hidden viewBox={`-20 -20 ${rect.w + 40} ${rect.h + 40}`} style={{ width: `${(rect.w / most) * 52}px`, height: `${(rect.h / most) * 52}px` }}>
        <Known plan={alone} body={body} u={most / 60} />
      </svg>
    );
  return (
    <span
      aria-hidden
      className="block border border-dashed border-graphite-soft bg-[repeating-linear-gradient(-45deg,var(--color-line)_0_1.5px,#fff_1.5px_7px)]"
      style={{ width: `${(taken.width / most) * 44}px`, height: `${(taken.depth / most) * 44}px` }}
    />
  );
}

export function OpeningList({ room, onSelect }: { room: RoomState; onSelect: (id: string) => void }) {
  return (
    <ul aria-label={text.list.openings} className="grid gap-x-6 min-[360px]:grid-cols-2">
      {room.plan.openings.map((one) => (
        <li key={one.id}>
          <button type="button" onClick={() => onSelect(one.id)} className="w-full py-2 text-left hover:bg-paper-deep">
            <span className="block font-semibold underline decoration-line decoration-2 underline-offset-4">{text.opening.of(text.opening[one.kind], text.walls[one.wall]!)}</span>
            <span className="block text-sm text-graphite-soft">
              {formatNumber(one.width)} × {formatNumber(one.height)} mm
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/* The chosen piece. */

interface EditorProps {
  room: RoomState;
  id: string;
  n: number;
  nameOf: (id: string) => string;
  price: PublicQuote | null;
  onSelect: (id: string | null) => void;
}

export function BodyEditor({ room, id, n, nameOf, price, onSelect }: EditorProps) {
  const { plan, edit } = room;
  const item = plan.items.find((one) => one.id === id);
  const taken = plan.taken.find((one) => one.id === id);
  const body = item ?? taken;
  if (!body) return null;
  const gaps = gapsOf(plan, id);
  const toDoor = doorSides(plan, id);
  const mine = room.problems.filter(({ bodies }) => bodies.includes(id));
  const gap = (side: keyof Gaps, className: string) => (
    <span className={cx("grid justify-items-center self-end lg:self-center", className)}>
      {/* Both numbers beside the piece stand at one height, also when one of them says more. */}
      <span aria-hidden className={cx("text-center text-[13px] leading-tight text-graphite-soft", (side === "left" || side === "right") && toDoor.some((one) => one === "left" || one === "right") && "lg:grid lg:min-h-[2.5em] lg:content-end")}>
        <span className={cx(toDoor.includes(side) && "max-lg:hidden")}>{text.edit.sides[side]}</span>
        {toDoor.includes(side) ? <span className="block font-medium text-graphite max-lg:first-letter:uppercase">{text.edit.toDoor}</span> : null}
      </span>
      <NumberInput
        label={`${text.edit.sides[side]}, mm`}
        value={gaps[side]}
        read={readMm}
        onChange={(value) => edit((old) => setGap(old, id, side, value))}
        onStep={(value) => edit((old) => setGap(old, id, side, Math.max(0, value)), `gap:${id}`)}
        onSettle={room.settle}
        className="w-full max-w-20 text-center text-[1.75rem] lg:w-20"
      />
    </span>
  );
  return (
    <section aria-label={body.name} className="grid gap-2.5 lg:gap-5">
      <div className="flex items-center gap-3">
        <Badge n={n} />
        <input
          key={body.name}
          aria-label={text.taken.name}
          defaultValue={body.name}
          maxLength={80}
          onBlur={(event) => {
            const name = event.target.value;
            if (name.trim() === "") event.target.value = body.name;
            else if (name !== body.name) edit((old) => rename(old, id, name));
          }}
          onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
          className="display min-h-11 w-0 grow border-b-2 border-transparent bg-transparent text-head hover:border-line focus:border-graphite focus:bg-white"
        />
        <Button tone="secondary" onClick={() => onSelect(null)} className="px-4">
          {text.edit.done}
        </Button>
      </div>
      {item ? (
        <p className="-mt-1 flex flex-wrap items-baseline justify-between gap-x-4 lg:-mt-3">
          <span>{sizeText(item)}</span>
          <span className="font-semibold">{price ? `${formatNumber(price.total)} ${t.common.som}` : null}</span>
        </p>
      ) : null}
      {mine.length > 0 ? <ProblemList room={room} problems={mine} nameOf={nameOf} /> : null}

      <fieldset className="min-w-0">
        <legend className="text-sm text-graphite-soft">{text.edit.gaps}</legend>
        {/* A cross around the piece. A phone has no height for it: there they stand in one row. */}
        <div className="mt-2 grid grid-cols-4 items-center gap-x-3 gap-y-1 lg:mt-3 lg:grid-cols-[auto_1fr_auto]">
          {gap("up", "lg:col-start-2")}
          {gap("left", "lg:col-start-1 lg:row-start-2")}
          <span className="col-start-2 row-start-2 grid place-items-center rounded-md bg-paper-deep p-2 max-lg:hidden">
            {item ? <TopView item={item} className="h-28 w-full" /> : taken ? <Own taken={taken} /> : null}
          </span>
          {gap("right", "lg:col-start-3 lg:row-start-2")}
          {gap("down", "lg:col-start-2 lg:row-start-3")}
        </div>
      </fieldset>

      {taken ? (
        <fieldset className="flex gap-4">
          <legend className="sr-only">{text.edit.size}</legend>
          {(["width", "depth", "height"] as const).map((axis) => (
            <span key={axis} className="block">
              <span aria-hidden className="block text-sm text-graphite-soft">
                {text.taken[axis]}
              </span>
              <NumberInput
                label={`${text.taken[axis]}, mm`}
                value={taken[axis]}
                read={(raw) => readSize(raw, TAKEN_LIMITS[axis])}
                onChange={(value) => edit((old) => resizeTaken(old, id, axis, value))}
                onStep={(value) => edit((old) => resizeTaken(old, id, axis, value), `own:${axis}`)}
                onSettle={room.settle}
                className="w-20 text-[1.75rem]"
              />
            </span>
          ))}
        </fieldset>
      ) : null}
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 lg:gap-y-3">
        {item ? (
          <Link href={`${designPath(item)}&xona=1`} onClick={() => room.leave(id)} className="min-h-11 grow content-center rounded-md bg-graphite px-4 text-center font-semibold text-paper hover:bg-graphite-deep">
            {text.edit.constructor}
          </Link>
        ) : null}
        <Button tone="secondary" onClick={() => edit((old) => turnRound(old, id))} className="px-5">
          {text.edit.turn}
        </Button>
        <span className="basis-full" />
        <TextButton
          onClick={() => {
            const next = copyOf(plan, id);
            if (!next) return;
            edit(() => next.plan);
            onSelect(next.id);
          }}
        >
          {text.edit.copy}
        </TextButton>
        <span className="ml-auto text-graphite-soft">
        <TextButton
          onClick={() => {
            onSelect(null);
            edit((old) => remove(old, id));
          }}
        >
          {text.edit.remove}
        </TextButton>
        </span>
      </div>
      <p className="text-sm text-graphite-soft max-lg:hidden">{text.stage.keys}</p>
    </section>
  );
}

const SWINGS: Swing[] = ["left", "right", "out"];

export function OpeningEditor({ room, opening, onSelect }: { room: RoomState; opening: Opening; onSelect: (id: string | null) => void }) {
  const { edit } = room;
  const { id, kind } = opening;
  const fields = [
    { key: "offset", label: text.opening.offset, limits: { min: 0, max: 12_000 } },
    { key: "width", label: text.opening.width, limits: OPENING_LIMITS.width },
    { key: "height", label: text.opening.height, limits: OPENING_LIMITS.height },
    ...(kind === "window" ? [{ key: "sill" as const, label: text.opening.sill, limits: OPENING_LIMITS.sill }] : []),
  ] as const;
  const put = (key: (typeof fields)[number]["key"], value: number, { min, max }: { min: number; max: number }, tag?: string) => edit((old) => setOpening(old, id, { [key]: Math.max(min, Math.min(max, value)) }), tag);
  return (
    <section aria-label={text.opening[kind]} className="grid gap-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-head">{text.opening.of(text.opening[kind], text.walls[opening.wall]!)}</h2>
        <Button tone="secondary" onClick={() => onSelect(null)} className="px-4">
          {text.edit.done}
        </Button>
      </div>
      <Segmented label={text.opening.wall} options={text.walls.map((label, value) => ({ value, label }))} value={opening.wall} onChange={(wall) => edit((old) => setOpening(old, id, { wall }))} />
      <div className="flex flex-wrap gap-x-6 gap-y-3">
        {fields.map(({ key, label, limits }) => (
          <span key={key} className="block">
            <span aria-hidden className="block text-sm text-graphite-soft">
              {label}
            </span>
            <NumberInput
              label={`${label}, mm`}
              value={opening[key]}
              read={key === "offset" ? readMm : (raw) => readSize(raw, limits)}
              onChange={(value) => put(key, value, limits)}
              onStep={(value) => put(key, value, limits, `opening:${key}`)}
              onSettle={room.settle}
              className="w-20 text-[1.75rem]"
            />
          </span>
        ))}
      </div>
      {kind === "door" ? (
        <Segmented label={text.opening.swing} options={SWINGS.map((value) => ({ value, label: text.opening.swings[value] }))} value={opening.swing ?? "left"} onChange={(swing) => edit((old) => setOpening(old, id, { swing }))} />
      ) : null}
      <div>
        <TextButton
          onClick={() => {
            onSelect(null);
            edit((old) => remove(old, id));
          }}
        >
          {text.edit.remove}
        </TextButton>
      </div>
    </section>
  );
}

const OWN_KINDS = ["bed", "sofa", "table", "other"] as const;
const OWN_SIZE = {
  bed: { width: 1600, depth: 2000, height: 500 },
  sofa: { width: 2200, depth: 900, height: 850 },
  table: { width: 1200, depth: 800, height: 750 },
  other: { width: 600, depth: 600, height: 800 },
} as const;

/** The customer's own bed or sofa: a measured rectangle, nothing more. */
export function OwnForm({ onAdd }: { onAdd: (name: string, size: Pick<Taken, "width" | "depth" | "height">) => void }) {
  const words = text.taken;
  const [kind, setKind] = useState<(typeof OWN_KINDS)[number]>("bed");
  const [typed, setTyped] = useState<Record<"width" | "depth" | "height", string>>({ width: "1600", depth: "2000", height: "500" });
  const [tried, setTried] = useState(false);
  const read = (axis: "width" | "depth" | "height") => {
    const value = readSize(typed[axis], TAKEN_LIMITS[axis]);
    const { min, max } = TAKEN_LIMITS[axis];
    return value !== null && value >= min && value <= max ? value : null;
  };
  return (
    <form
      noValidate
      className="grid gap-5 px-5 pb-8"
      onSubmit={(event) => {
        event.preventDefault();
        setTried(true);
        const [width, depth, height] = [read("width"), read("depth"), read("height")];
        if (width !== null && depth !== null && height !== null) onAdd(words.kinds[kind], { width, depth, height });
      }}
    >
      <p className="text-graphite-soft">{words.text}</p>
      <Segmented
        label={words.name}
        hideLabel
        options={OWN_KINDS.map((value) => ({ value, label: words.kinds[value] }))}
        value={kind}
        onChange={(next) => {
          setKind(next);
          const { width, depth, height } = OWN_SIZE[next];
          setTyped({ width: `${width}`, depth: `${depth}`, height: `${height}` });
        }}
      />
      {(["width", "depth", "height"] as const).map((axis) => (
        <TextField
          key={axis}
          label={words[axis]}
          suffix="mm"
          inputMode="numeric"
          value={typed[axis]}
          onChange={(event) => setTyped({ ...typed, [axis]: event.target.value })}
          error={tried && read(axis) === null ? words.range(TAKEN_LIMITS[axis].min, TAKEN_LIMITS[axis].max) : null}
        />
      ))}
      <Button type="submit">{words.add}</Button>
    </form>
  );
}
