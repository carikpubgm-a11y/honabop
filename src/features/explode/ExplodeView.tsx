"use client";

import Link from "next/link";
import { Fragment, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { Button, Segmented, Slider } from "@/components/ui";
import { kindOf, type DrawingInput, type ExplodePlan, type FurnitureBuild, type MaterialCutPlan, type TierSelection } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { drawings, mm, partCard, variantsOf, whereabouts, type DocumentInfo } from "@/lib/drawing";
import { planCutting } from "@/lib/engine";
import { explode } from "@/lib/explode";
import { formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";
import { downloadCsv } from "@/features/maker/csv";
import { ExplodeStage, MANY, ViewButton } from "./ExplodeStage";
import { downloadDrawing } from "./files";
import { HardwareIcon } from "./HardwareIcon";
import { Paper } from "./Paper";
import { Letter, Num, PartCard } from "./PartCard";
import { rowsOf, type KitchenRow } from "./rows";
import { bandText, explodeCsv, tableOf, type Row, type Table } from "./table";

const text = t.explode;

export interface ExplodeViewProps {
  build: FurnitureBuild;
  selection: TierSelection;
  /** The cutting plan of the order. Without it this furniture is cut on its own sheets. */
  plans?: MaterialCutPlan[];
  /** Number of the order, printed on every page. */
  orderRef?: string;
  /** What the printed title block says beside the number: workshop, revision, measured room. The unknown stays empty. */
  about?: DocumentInfo;
  /** The way out of this screen. */
  back?: { href: string; label?: string };
}

type Tab = "parts" | "hardware" | "steps";

const WIDE = "(min-width: 1024px)";
const watch = (rule: string) => (change: () => void) => {
  const query = matchMedia(rule);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
};
const watchWide = watch(WIDE);
const useWide = () => useSyncExternalStore(watchWide, () => matchMedia(WIDE).matches, () => false);
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Plays `t` from here to there. Any touch of the slider stops it. */
function usePlay(start: number) {
  const [value, setValue] = useState(start);
  const frame = useRef(0);
  const now = useRef(start);
  const later = useRef<ReturnType<typeof setTimeout>>(undefined);
  const set = useCallback((next: number) => {
    cancelAnimationFrame(frame.current);
    clearTimeout(later.current);
    now.current = next;
    setValue(next);
  }, []);
  const play = useCallback(
    (to: number, ms: number, from?: number, wait = 0) => {
      if (from !== undefined) set(from);
      if (still()) return set(to);
      const begin = now.current;
      const time = Math.max(1, ms * Math.abs(to - begin));
      let first = 0;
      const tick = (at: number) => {
        first ||= at;
        const share = Math.min(1, Math.max(0, at - first - wait) / time);
        now.current = begin + (to - begin) * share;
        setValue(now.current);
        if (share < 1) frame.current = requestAnimationFrame(tick);
      };
      cancelAnimationFrame(frame.current);
      clearTimeout(later.current);
      frame.current = requestAnimationFrame(tick);
    },
    [set],
  );
  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      clearTimeout(later.current);
    },
    [],
  );
  /** There, a moment to look at it, and back again. */
  const visit = useCallback(
    (to: number, ms: number, from: number) => {
      if (still()) return set(from);
      play(to, ms, from, 350);
      later.current = setTimeout(() => play(from, ms * 0.6), ms + 1500);
    },
    [play, set],
  );
  return { value, set, play, visit };
}

/** The whole furniture apart: the picture, every board, every fastener and the way together. */
export function ExplodeView({ build, selection, plans, orderRef, about, back }: ExplodeViewProps) {
  const { tier, variant } = selection;
  const own = useMemo(() => ({ tier, variant }), [tier, variant]);
  const plan = useMemo(() => explode(build), [build]);
  const cutting = useMemo(() => plans ?? planCutting([{ cutList: build.cutList, selection: own, spec: build.spec }]), [plans, build, own]);
  const table = useMemo(() => tableOf(build, own, cutting), [build, own, cutting]);
  const input = useMemo(() => ({ build, selection: own, parts: table.rows.map((row) => row.item) }), [build, own, table]);
  const wide = useWide();
  const lists = useRef<HTMLDivElement>(null);

  const [tab, setTab] = useState<Tab>("parts");
  const [selected, setSelected] = useState<number | null>(null);
  const [hardware, setHardware] = useState<string | null>(null);
  const [step, setStep] = useState(1);
  const share = usePlay(0);
  const inStep = usePlay(1);
  /** On a phone the picture may take nearly the whole screen. */
  const [big, setBig] = useState(false);
  const [paper, setPaper] = useState(false);
  /** One row of a kitchen at a time, where both together would be tiny. */
  const rows = useMemo(() => rowsOf(build), [build]);
  const [row, setRow] = useState<KitchenRow>("lower");
  const byRow = rows !== null && !wide && !big && tab !== "steps";
  const chosenIds = useMemo(
    () => (tab === "hardware" ? build.hardwareItems.find((item) => item.key === hardware)?.places.map((place) => place.id) : table.rows.find((own) => own.no === selected)?.item.partIds) ?? [],
    [tab, build, hardware, table, selected],
  );
  /** What is chosen in the list may be in the other row. */
  const follow = useCallback((ids: readonly string[]) => rows && ids.length > 0 && setRow((own) => (ids.some((id) => rows.get(id) === own) ? own : rows.get(ids[0]!)!)), [rows]);

  const begun = useRef(false);
  const onReady = useCallback(() => {
    if (begun.current) return;
    begun.current = true;
    share.play(1, 2600);
  }, [share]);

  const pickPart = useCallback((no: number | null) => {
    setTab((tab) => (tab === "steps" ? tab : "parts"));
    setSelected(no);
    follow(table.rows.find((own) => own.no === no)?.item.partIds ?? []);
  }, [follow, table]);
  const pickHardware = useCallback((key: string | null) => {
    setTab("hardware");
    setHardware(key);
    follow(build.hardwareItems.find((item) => item.key === key)?.places.map((place) => place.id) ?? []);
  }, [follow, build]);
  const goTo = useCallback(
    (no: number) => {
      setStep(no);
      // It rests open, as on paper: closed, nobody sees what went where.
      inStep.visit(0, 1900, 1);
    },
    [inStep],
  );
  const change = (next: Tab) => {
    setTab(next);
    // Another list starts from its top, under the picture.
    if (!wide) lists.current?.scrollIntoView({ block: "start" });
    if (next === "steps") {
      setSelected(null);
      goTo(step);
    } else if (share.value < 0.35) share.play(1, 1800);
  };

  // Ctrl+P works like the button: the pages are drawn only when they are needed.
  useEffect(() => {
    const before = () => flushSync(() => setPaper(true));
    const after = () => setPaper(false);
    addEventListener("beforeprint", before);
    addEventListener("afterprint", after);
    return () => {
      removeEventListener("beforeprint", before);
      removeEventListener("afterprint", after);
    };
  }, []);

  const { spec } = build;
  const kind = t.engine.kinds[kindOf(spec)];
  const size = [spec.width, spec.height, spec.depth].map(mm).join(" × ");
  const file = orderRef ?? kind.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-");
  const apart = share.value > 0.5;
  const drawCard = useCallback((no: number) => ({ drawing: partCard(input, no).svg, edge: bandText(input, table.rows[no - 1]!) }), [input, table]);

  return (
    <>
      <section data-explode={tab} style={{ "--stage": big ? "calc(100svh - 4.5rem)" : rows && !wide ? "calc(max(50svh, 19rem) + 2.75rem)" : "max(50svh, 19rem)" } as CSSProperties} className="relative bg-paper text-graphite lg:grid lg:h-dvh lg:min-h-[40rem] lg:grid-cols-[minmax(0,1fr)_29rem] print:hidden">
        <div className="sticky top-0 z-10 h-(--stage) lg:relative lg:h-full">
          <ExplodeStage
            build={build}
            selection={own}
            t={tab === "steps" ? inStep.value : share.value}
            step={tab === "steps" ? step : null}
            selected={tab === "hardware" ? null : selected}
            onSelect={pickPart}
            hardware={tab === "hardware" ? hardware : null}
            onHardware={pickHardware}
            labels={tab === "hardware" ? "hardware" : tab === "steps" || share.value > 0.6}
            onReady={onReady}
            inset={wide ? { top: tab === "steps" ? 168 : 152, right: 72, bottom: 104, left: 32 } : { top: byRow ? 108 : 74, right: 14, bottom: 58, left: 14 }}
            row={byRow ? row : null}
            zoomButtons={wide || big}
            className="h-full"
          />
          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-4 p-4 max-[23.7rem]:gap-2 bg-linear-to-b from-ember-night/95 from-65% to-transparent pt-3 pb-5 text-paper lg:from-ember-night/45 lg:from-0% lg:via-ember-night/20 lg:p-8">
            <div className="flex items-start gap-3 max-[23.7rem]:gap-2">
              {back ? (
                <Link href={back.href} aria-label={back.label ?? text.back} className={cx(onStage, HEAD, "lg:hidden")}>
                  <svg viewBox="0 0 18 18" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                    <path d="M15 9H3M8 4 3 9l5 5" />
                  </svg>
                </Link>
              ) : null}
              <div className="max-[22rem]:flex max-[22rem]:flex-wrap max-[22rem]:items-baseline">
                <h1 className="whitespace-nowrap text-[1.5rem] lg:text-title">{kind}</h1>
                <p className="display mt-1 whitespace-nowrap text-[1.125rem] max-lg:inline max-[22rem]:order-1 max-[22rem]:mt-0 max-[22rem]:basis-full lg:mt-2 lg:text-[1.75rem]">{size}</p>
                <p className="mt-1.5 whitespace-nowrap max-lg:ml-2 max-lg:inline max-lg:text-sm max-[23.7rem]:ml-1.5">{wide ? `${text.partCount(table.parts)}, ${text.live}` : text.live}</p>
              </div>
            </div>
            <div className="pointer-events-auto flex gap-2 max-[23.7rem]:gap-1.5">
              {back ? (
                <Link href={back.href} className={cx(onStage, "max-lg:hidden")}>
                  {back.label ?? text.back}
                </Link>
              ) : null}
              <button
                type="button"
                aria-label={text.print}
                className={cx(onStage, HEAD)}
                onClick={() => {
                  flushSync(() => setPaper(true));
                  window.print();
                }}
              >
                <svg viewBox="0 0 18 18" className="size-5 lg:hidden" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                  <path d="M5 7V2.5h8V7M5 13H2.5V7h13v6H13M5 10.5h8v5H5z" />
                </svg>
                <span className="max-lg:hidden">{text.print}</span>
              </button>
              {/* Up here it lies over nothing: at the bottom it covered legs and plinth. */}
              {wide ? null : <ViewButton light name={big ? text.smaller : text.bigger} path={big ? "M7 2v5H2M11 16v-5h5" : "M10 3h5v5M8 15H3v-5M15 3l-5 5M3 15l5-5"} onClick={() => setBig(!big)} />}
            </div>
          </div>
          {byRow ? (
            <div role="group" aria-label={text.rows.label} className="absolute right-4 top-[3.75rem] flex rounded-md bg-ember-night/75 text-paper">
              {(["lower", "upper"] as const).map((own) => (
                <button
                  key={own}
                  type="button"
                  aria-pressed={own === row}
                  onClick={() => setRow(own)}
                  className={cx("min-h-11 rounded-md px-3 text-[0.9375rem] font-semibold whitespace-nowrap focus-visible:outline-paper", own === row && "bg-paper text-graphite")}
                >
                  {text.rows[own]}
                  {new Set(chosenIds.map((id) => rows.get(id))).size > 1 ? <span className={cx("display ml-1.5", own === row && "text-measure")}>{chosenIds.filter((id) => rows.get(id) === own).length}</span> : null}
                </button>
              ))}
            </div>
          ) : null}
          <div className="absolute inset-x-0 bottom-0 flex items-center gap-4 px-4 pb-2 text-paper max-lg:bg-linear-to-t max-lg:from-ember-night/85 max-lg:from-45% max-lg:to-transparent lg:px-8 lg:pb-7">
            {tab === "steps" ? (
              <StepButtons step={step} all={plan.steps.length} goTo={goTo} />
            ) : (
              <>
                <Slider
                  tone="ember"
                  label={text.slider}
                  value={Math.round(share.value * 100)}
                  onChange={(value) => share.set(value / 100)}
                  from={text.assembled}
                  to={text.apart}
                  valueText={text.percent(Math.round(share.value * 100))}
                  className="grow max-lg:gap-3 max-lg:text-[0.9375rem]"
                />
                <Button tone="light" className="max-lg:hidden" onClick={() => share.play(apart ? 0 : 1, 2200)}>
                  {apart ? text.playBack : text.play}
                </Button>
              </>
            )}
          </div>
        </div>

        <div ref={lists} className="flex flex-col max-lg:scroll-mt-[calc(var(--stage)-4.5rem)] lg:h-full lg:min-h-0">
          <Segmented<Tab>
            label={text.tabs.label}
            hideLabel
            value={tab}
            onChange={change}
            options={[
              { value: "parts", label: text.tabs.parts },
              { value: "hardware", label: text.tabs.hardware },
              { value: "steps", label: text.tabs.steps },
            ]}
            className="shrink-0 px-4 pb-3 pt-4 lg:px-6 lg:pt-6 max-lg:[&>div]:flex-nowrap [&_label]:px-3.5 max-lg:[&_label]:grow max-lg:[&_label]:whitespace-nowrap max-lg:[&_label]:px-2 max-lg:[&_label]:text-[0.9375rem]"
          />
          {tab === "parts" ? <Parts rows={table.rows} selected={selected} onSelect={pickPart} onHardware={pickHardware} drawCard={drawCard} wide={wide} /> : null}
          {tab === "hardware" ? <Hardware table={table} chosen={hardware} onChoose={pickHardware} wide={wide} /> : null}
          {tab === "steps" ? <Steps build={build} plan={plan} table={table} step={step} goTo={goTo} wide={wide} /> : null}
          <div className="flex shrink-0 flex-wrap gap-x-5 border-t border-line px-4 py-2 lg:px-6">
            <button type="button" className={FILE} onClick={() => downloadCsv(text.files.csvName(file), explodeCsv(table, orderRef))}>
              {text.files.csv}
            </button>
            <button type="button" className={FILE} onClick={() => void downloadDrawing(text.files.svgName(file), drawings.exploded({ ...input, plan }))}>
              {text.files.svg}
            </button>
          </div>
        </div>
      </section>
      {paper ? <Paper input={input} plan={plan} cutting={cutting} table={table} title={kind} size={size} about={{ ...(orderRef !== undefined && { number: orderRef }), ...about }} /> : null}
    </>
  );
}

const onStage = "flex min-h-11 whitespace-nowrap items-center rounded-md bg-ember-night/75 px-4 font-semibold text-paper hover:bg-ember-night focus-visible:outline-paper";

/** The same in the dark strip over the picture of a phone: there a dark square is no button at all. */
const HEAD = "pointer-events-auto max-lg:w-11 max-lg:shrink-0 max-lg:justify-center max-lg:bg-paper/18 max-lg:px-0 max-lg:hover:bg-paper/28";

const FILE = "min-h-11 font-semibold underline decoration-line decoration-2 underline-offset-4 hover:decoration-graphite";

/** Brings the chosen line into view: inside its own list on a desktop, right under the picture on a phone. */
function useFollow(key: string | number | null, wide: boolean) {
  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const row = key === null ? null : list.current?.querySelector<HTMLElement>("[data-on]");
    if (!row || !list.current) return;
    const smooth = still() ? "auto" : "smooth";
    if (wide) {
      const [box, own] = [list.current.getBoundingClientRect(), row.getBoundingClientRect()];
      // The line before it stays in sight, whole.
      const room = list.current.clientHeight - own.height * 2.5;
      const above = room < 80 ? 0 : (row.previousElementSibling?.getBoundingClientRect().height ?? 0);
      const head = list.current.querySelector<HTMLElement>("[data-head]")?.offsetHeight ?? 0;
      if (own.top < box.top + head || own.bottom > box.bottom - 32) {
        // Always from the top of a line, near the end of the list too.
        const { scrollTop, scrollHeight, clientHeight } = list.current;
        const last = scrollHeight - parseFloat(getComputedStyle(list.current).paddingBottom) - clientHeight;
        const tops = [...row.parentElement!.children].map((one) => one.getBoundingClientRect().top - box.top - head + scrollTop);
        const wish = own.top - box.top - head - above + scrollTop;
        list.current.scrollTo({ top: wish <= last ? wish : (tops.find((top) => top >= last) ?? wish), behavior: smooth });
      }
    } else row.scrollIntoView({ block: "start", behavior: smooth });
  }, [key, wide]);
  return list;
}

/** Arrow keys walk through a list and choose, like in a table of a desktop program. */
function walk(event: KeyboardEvent<HTMLElement>) {
  const by = { ArrowDown: 1, ArrowUp: -1 }[event.key];
  if (!by && event.key !== "Home" && event.key !== "End") return;
  const all = [...event.currentTarget.querySelectorAll<HTMLButtonElement>("button[data-row]")];
  const at = all.indexOf(document.activeElement as HTMLButtonElement);
  if (at < 0) return;
  event.preventDefault();
  const next = all[event.key === "Home" ? 0 : event.key === "End" ? all.length - 1 : Math.min(all.length - 1, Math.max(0, at + by!))]!;
  next.focus({ preventScroll: true });
  if (next.getAttribute("aria-expanded") !== "true") next.click();
}

/** Rows stop right under the picture, which stays at the top of a phone. The page itself keeps 4.5rem free for the menu, and there is none here. */
const UNDER_STAGE = "max-lg:scroll-mt-[calc(var(--stage)-4.5rem)]";
const SCROLL = "lg:min-h-0 lg:grow lg:overflow-y-auto lg:overscroll-contain lg:border-t lg:border-line lg:pb-20 lg:[mask-image:linear-gradient(to_bottom,#000_calc(100%-2rem),transparent)]";

interface PartsProps {
  rows: Row[];
  selected: number | null;
  onSelect: (no: number | null) => void;
  onHardware: (key: string) => void;
  drawCard: (no: number) => { drawing: string; edge: string };
  wide: boolean;
}

const Parts = memo(function Parts({ rows, selected, onSelect, onHardware, drawCard, wide }: PartsProps) {
  const list = useFollow(selected, wide);
  const card = useMemo(() => (selected === null ? null : drawCard(selected)), [selected, drawCard]);
  const row = rows.find((own) => own.no === selected);
  return (
    <>
      {row && card && wide ? <PartCard row={row} {...card} onHardware={onHardware} className="mb-3.5 min-h-0 px-6 lg:overflow-y-auto" /> : null}
      {row ? null : <p className="px-4 pb-3 text-graphite-soft lg:px-6">{rows.length > (wide ? MANY : 12) ? `${text.list.hint} ${text.closer}` : text.list.hint}</p>}
      <div ref={list} className={cx(SCROLL, row && "lg:min-h-[7.75rem]! lg:shrink-0 lg:basis-[7.75rem]")} onKeyDown={walk}>
        <div aria-hidden hidden={row !== undefined && wide} data-head="" className={cx(LINE, "sticky top-0 z-[1] bg-paper py-1.5 text-sm text-graphite-soft max-lg:static")}>
          <span>{text.list.no}</span>
          <span>{text.list.name}</span>
          <span className="text-right">{text.list.cut}</span>
          <span className="text-right">{text.list.qty}</span>
        </div>
        <ul>
          {rows.map(({ no, name, place, cut, item }) => {
            const on = no === selected;
            return (
              <li key={no} data-on={on ? "" : undefined} className={cx("border-t border-line", UNDER_STAGE)}>
                <button
                  type="button"
                  data-row={no}
                  aria-expanded={on}
                  onClick={() => onSelect(on ? null : no)}
                  className={cx(LINE, "min-h-11 w-full items-center py-1.5 text-left focus-visible:-outline-offset-3", on ? "bg-measure text-white focus-visible:outline-white" : "hover:bg-paper-deep")}
                >
                  <span className={cx("display text-[1.5rem]", !on && "text-measure")}>{no}</span>
                  <span className="min-w-0 leading-tight">
                    {name}
                    {place ? <span className={cx("block text-sm", on ? "text-white" : "text-graphite-soft")}>{place}</span> : null}
                  </span>
                  <span className="display whitespace-nowrap text-right text-[1.25rem]">{cut}</span>
                  <span className="text-right font-semibold tabular-nums">{text.pieces(item.qty)}</span>
                </button>
                {on && !wide && card ? <PartCard bare row={row!} {...card} onHardware={onHardware} className="px-4 pb-6 pt-4" /> : null}
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
});
const LINE = "grid grid-cols-[2.25rem_minmax(0,1fr)_auto_3.25rem] gap-x-3 px-4 lg:px-6";

const Hardware = memo(function Hardware({ table, chosen, onChoose, wide }: { table: Table; chosen: string | null; onChoose: (key: string | null) => void; wide: boolean }) {
  const list = useFollow(chosen, wide);
  return (
    <>
      <div className="px-4 pb-4 lg:px-6 lg:pt-3">
        <p className="display text-head">{text.hardwareList.total(formatNumber(table.fasteners))}</p>
        <p className="mt-2 text-graphite-soft">{wide ? text.hardwareList.hint : `${text.hardwareList.hint} ${text.closerLetters}`}</p>
        <p className="mt-3 rounded-md bg-oak-pale px-3 py-2 text-[0.9375rem]">{text.hardwareList.unconfirmed}</p>
      </div>
      <div ref={list} className={SCROLL} onKeyDown={walk}>
        <ul>
          {table.lines.map(({ letter, item, name, size, pairs }) => {
            const on = item.key === chosen;
            return (
              <li key={item.key} data-on={on ? "" : undefined} className={cx("border-t border-line first:lg:border-t-0", UNDER_STAGE)}>
                <button
                  type="button"
                  data-row={item.key}
                  aria-expanded={on}
                  onClick={() => onChoose(on ? null : item.key)}
                  className={cx("grid min-h-14 w-full grid-cols-[1.5rem_4rem_minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-2 text-left focus-visible:-outline-offset-3 lg:px-6", on ? "bg-measure text-white focus-visible:outline-white" : "hover:bg-paper-deep")}
                >
                  <Letter>{letter}</Letter>
                  <span className={cx("rounded-sm", on && "bg-white")}>
                    <HardwareIcon item={item} />
                  </span>
                  <span className="min-w-0 leading-tight">
                    {name}
                    <span className={cx("block text-sm", on ? "text-white" : "text-graphite-soft")}>{size}</span>
                  </span>
                  <span className="display text-[1.5rem]">{text.pieces(item.qty)}</span>
                </button>
                {on ? (
                  <ul className="bg-paper-deep px-4 py-2 text-[0.9375rem] lg:px-6">
                    {pairs.map(({ a, b, nos, qty }) => (
                      <li key={`${a}/${b}`} className="flex items-baseline justify-between gap-4 py-1">
                        <span>
                          {a === b ? a : `${a} + ${b.toLowerCase()}`}
                          {nos.length > 0 ? <span className="text-graphite-soft">{` (${nos.join(", ")})`}</span> : null}
                        </span>
                        <span className="shrink-0 font-semibold tabular-nums">{text.pieces(qty)}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
});

function StepButtons({ step, all, goTo }: { step: number; all: number; goTo: (no: number) => void }) {
  return (
    <div className="flex w-full items-center justify-between gap-2 lg:gap-4">
      <Button tone="light" className="max-lg:px-4" disabled={step === 1} onClick={() => goTo(step - 1)}>
        {text.assembly.previous}
      </Button>
      <button type="button" className={cx(onStage, "max-lg:px-3 max-lg:text-[0.9375rem]")} onClick={() => goTo(step)}>
        {text.assembly.again}
      </button>
      <Button tone="light" className="max-lg:px-4" disabled={step === all} onClick={() => goTo(step + 1)}>
        {text.assembly.next}
      </Button>
    </div>
  );
}

const Steps = memo(function Steps({ build, plan, table, step, goTo, wide }: { build: FurnitureBuild; plan: ExplodePlan; table: Table; step: number; goTo: (no: number) => void; wide: boolean }) {
  const list = useFollow(wide ? step : null, wide);
  // On a phone the words of the next step come back under the picture.
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!wide) card.current?.scrollIntoView({ block: "start", behavior: still() ? "auto" : "smooth" });
  }, [step, wide]);
  // There only the steps around this one: forty lines that begin with the first say nothing about where one is.
  const [all, setAll] = useState(false);
  const now = plan.steps[step - 1];
  if (!now) return null;
  const close = (no: number) => all || (no >= step - 1 && no <= step + 3);
  return (
    <>
      <div ref={card} className="scroll-mt-[calc(var(--stage)+0.25rem)] px-4 pb-5 lg:px-6 lg:pt-4" aria-live="polite">
        <p className="flex items-end gap-3">
          <span className="display text-[5rem] leading-[0.8] text-measure">{step}</span>
          <span className="text-graphite-soft">{[text.assembly.of(plan.steps.length), now.unit].filter(Boolean).join(". ")}</span>
        </p>
        <p className="mt-4 text-xl font-semibold leading-snug">{now.title}</p>
        <Needed step={now} table={table} input={{ build }} />
        <p className="mt-3 text-sm text-graphite-soft">{text.assembly.larger}</p>
      </div>
      <div ref={list} className={SCROLL} onKeyDown={walk}>
        <ol>
          {plan.steps.map(({ no, title, unit }, i) => (
            <Fragment key={no}>
            {unit !== plan.steps[i - 1]?.unit ? <li className={cx("border-t border-line bg-paper-deep px-4 py-1.5 font-semibold first:lg:border-t-0 lg:px-6", !plan.steps.some((own) => own.unit === unit && own.no !== step && close(own.no)) && "max-lg:hidden")}>{unit ?? text.assembly.whole}</li> : null}
            <li data-on={no === step ? "" : undefined} className={cx("border-t border-line first:lg:border-t-0", (no === step || !close(no)) && "max-lg:hidden")}>
              <button
                type="button"
                data-row={no}
                aria-current={no === step ? "step" : undefined}
                onClick={() => goTo(no)}
                className={cx("grid min-h-12 w-full grid-cols-[2.25rem_minmax(0,1fr)] items-baseline gap-x-3 px-4 py-2 text-left leading-snug focus-visible:-outline-offset-3 lg:px-6", no === step ? "bg-measure text-white focus-visible:outline-white" : "hover:bg-paper-deep")}
              >
                <span className={cx("display text-[1.5rem]", no !== step && "text-measure")}>{no}</span>
                <span>{title}</span>
              </button>
            </li>
            </Fragment>
          ))}
        </ol>
        {all || plan.steps.length < 7 ? null : (
          <button type="button" onClick={() => setAll(true)} className="min-h-12 w-full border-t border-line px-4 py-2 text-left font-semibold text-measure lg:hidden">
            {`${text.assembly.all}, ${plan.steps.length}`}
          </button>
        )}
      </div>
    </>
  );
});

/** What a step needs, in words: its boards, then its fittings. */
export function neededWords({ step, table, input }: { step: ExplodePlan["steps"][number]; table: Table; input: Pick<DrawingInput, "build"> }) {
  const ids = new Set(step.partIds);
  const rows = table.rows.flatMap((row) => {
    const count = row.item.partIds.filter((id) => ids.has(id)).length;
    return count > 0 ? [{ row, count }] : [];
  });
  /** Which of the boards of one number: "2a chap, 2b oʻng". */
  const named = (row: Row, count: number) => {
    const all = variantsOf(input, row.item);
    if (all.length < 2) return "";
    const here = all.map((own) => ({ name: own.name, ids: own.partIds.filter((id) => ids.has(id)) })).filter((own) => own.ids.length > 0);
    // More names than hands: the drawings of the boards say which goes where.
    if (here.length > 4 && here.length < count) return "";
    const where = here.length > 1 ? whereabouts(input.build, here.map((own) => own.ids), { unit: false }) : [];
    return here.map((own, i) => [own.name, where[i]].filter(Boolean).join(" ")).join(", ");
  };
  return {
    boards: rows.map(({ row, count }) => ({ no: row.no, words: [row.name, named(row, count) || (step.unit ? "" : row.place), text.pieces(count)].filter(Boolean).join(", ") })),
    fittings: step.hardware.flatMap(({ key, qty }) => {
      const line = table.lines.find((own) => own.item.key === key);
      return line ? [{ key, line, words: `${line.name} ${line.size}, ${text.pieces(qty)}` }] : [];
    }),
  };
}

/** Boards and fasteners to take in hand for one step. The same on screen and on paper. */
export function Needed({ step, table, input, children }: { step: ExplodePlan["steps"][number]; table: Table; input: Pick<DrawingInput, "build">; children?: ReactNode }) {
  const { boards, fittings } = neededWords({ step, table, input });
  return (
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-[0.9375rem] print:mt-1 print:gap-x-2.5 print:gap-y-0.5 print:text-[8pt]">
      {boards.map(({ no, words }) => (
        <li key={no} className="flex items-center gap-1.5">
          <Num>{no}</Num>
          {words}
        </li>
      ))}
      {fittings.map(({ key, line, words }) => (
        <li key={key} className="flex items-center gap-1.5">
          <Letter>{line.letter}</Letter>
          <span className="[&_svg]:h-5 [&_svg]:w-11 print:[&_svg]:h-3 print:[&_svg]:w-7">
            <HardwareIcon item={line.item} />
          </span>
          {words}
        </li>
      ))}
      {children}
    </ul>
  );
}
