"use client";

import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Button, Segmented, Slider } from "@/components/ui";
import { ExplodeStage } from "@/features/explode/ExplodeStage";
import { HardwareIcon } from "@/features/explode/HardwareIcon";
import { Letter, PartCard } from "@/features/explode/PartCard";
import { bandText, tableOf } from "@/features/explode/table";
import type { FurnitureBuild, TierSelection } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { partCard } from "@/lib/drawing";
import { numberParts, planCutting } from "@/lib/engine";
import { formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";

const text = t.explode;
const own = t.konstruktor.explode;

/** Which list is open and what is lit in it: a board by one of its ids, because its number may change with the design, or a kind of fastener. */
export interface Lit {
  list: "parts" | "hardware";
  key: string | null;
}

interface Shared {
  build: FurnitureBuild;
  selection: TierSelection;
  lit: Lit;
  onLit: (lit: Lit) => void;
}

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** 0 together, 1 apart. A touch of the slider stops the film. */
function useShare() {
  const [value, setValue] = useState(0);
  const now = useRef(0);
  const frame = useRef(0);
  const set = useCallback((next: number) => {
    cancelAnimationFrame(frame.current);
    now.current = next;
    setValue(next);
  }, []);
  const play = useCallback(
    (to: number) => {
      if (still()) return set(to);
      cancelAnimationFrame(frame.current);
      const from = now.current;
      const time = Math.max(1, 2200 * Math.abs(to - from));
      let first = 0;
      const tick = (at: number) => {
        first ||= at;
        const done = Math.min(1, (at - first) / time);
        now.current = from + (to - from) * done;
        setValue(now.current);
        if (done < 1) frame.current = requestAnimationFrame(tick);
      };
      frame.current = requestAnimationFrame(tick);
    },
    [set],
  );
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  return { value, set, play };
}

/** The design of this moment in the air. It comes apart by itself once it can be seen. */
export function ExplodePane({ build, selection, lit, onLit, wide }: Shared & { wide: boolean }) {
  const { value, set, play } = useShare();
  const root = useRef<HTMLDivElement>(null);
  const [flat, setFlat] = useState(false);
  const parts = useMemo(() => numberParts(build, selection), [build, selection]);
  const { list, key } = lit;
  const no = list === "parts" && key !== null ? (parts.find((row) => row.partIds.includes(key))?.no ?? null) : null;

  const begun = useRef(false);
  const onReady = useCallback(() => {
    setFlat(root.current?.querySelector('[data-stage="flat"]') != null);
    if (begun.current) return;
    begun.current = true;
    play(1);
  }, [play]);

  // A board inside a closed cabinet can't be shown.
  const latest = useRef(0);
  useEffect(() => void (latest.current = value), [value]);
  useEffect(() => {
    if (key !== null && begun.current && latest.current < 0.35) play(1);
  }, [key, play]);

  const apart = value > 0.5;
  return (
    <div ref={root} className="absolute inset-0">
      <ExplodeStage
        build={build}
        selection={selection}
        t={value}
        selected={no}
        onSelect={(next) => onLit({ list: "parts", key: next === null ? null : parts[next - 1]!.partIds[0]! })}
        hardware={list === "hardware" ? key : null}
        onHardware={(next) => onLit({ list: "hardware", key: next })}
        labels={value > 0.6 && (list === "hardware" ? "hardware" : true)}
        onReady={onReady}
        inset={wide ? { top: 96, right: 72, bottom: 104, left: 32 } : { top: 56, right: 78, bottom: 50, left: 12 }}
        className="h-full"
      />
      <div className="absolute inset-x-0 bottom-0 flex items-center gap-4 px-3 pb-1.5 text-paper lg:px-8 lg:pb-6">
        <span className="shrink-0 rounded-sm bg-paper px-1.5 py-0.5 text-[13px] text-graphite max-lg:absolute max-lg:bottom-full max-lg:right-2">{flat ? t.konstruktor.stage.flat : t.konstruktor.stage.render}</span>
        <Slider
          tone="ember"
          label={text.slider}
          value={Math.round(value * 100)}
          onChange={(next) => set(next / 100)}
          from={text.assembled}
          to={text.apart}
          valueText={text.percent(Math.round(value * 100))}
          className="min-w-0 grow max-lg:gap-3 max-lg:text-[0.9375rem]"
        />
        <Button tone="light" className="shrink-0 max-lg:hidden" onClick={() => play(apart ? 0 : 1)}>
          {apart ? text.playBack : text.play}
        </Button>
      </div>
    </div>
  );
}

const LINE = "grid grid-cols-[2rem_minmax(0,1fr)_auto_3rem] gap-x-2.5 px-4 lg:px-7";
const ROW = "w-full items-center py-1.5 text-left focus-visible:-outline-offset-3";
const lamp = (on: boolean) => (on ? "bg-measure text-white focus-visible:outline-white" : "hover:bg-paper-deep");
const soft = (on: boolean) => cx("block text-sm", on ? "text-white" : "text-graphite-soft");

/** On a short phone the first lines matter more than words about them. */
const TALL = "max-lg:[@media(max-height:720px)]:hidden";

/** Every board of this design with its size to saw, or every fastener. */
export const ExplodePanel = memo(function ExplodePanel({ build, selection, lit, onLit }: Shared) {
  const table = useMemo(() => tableOf(build, selection, planCutting([{ cutList: build.cutList, selection, spec: build.spec }])), [build, selection]);
  const { list, key } = lit;
  const row = list === "parts" && key !== null ? table.rows.find((one) => one.item.partIds.includes(key)) : undefined;
  const card = useMemo(() => {
    if (!row) return null;
    const input = { build, selection, parts: table.rows.map((one) => one.item) };
    return { drawing: partCard(input, row.no).svg, edge: bandText(input, row) };
  }, [build, selection, table, row]);

  // The chosen line comes to the top of the panel, also when it was chosen on the picture.
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const chosen = key === null ? null : root.current?.querySelector<HTMLElement>("[data-on]");
    const panel = root.current?.closest<HTMLElement>('[role="tabpanel"]');
    if (!chosen || !panel) return;
    const choice = root.current!.querySelector<HTMLElement>("[data-choice]")!;
    const over = getComputedStyle(choice).position === "sticky" ? choice.offsetHeight : 0;
    const top = chosen.getBoundingClientRect().top - panel.getBoundingClientRect().top + panel.scrollTop - over;
    panel.scrollTo({ top, behavior: still() ? "auto" : "smooth" });
  }, [list, key]);

  return (
    <div ref={root} className="-mx-4 -mt-2 lg:-mx-7">
      {/* The choice stays in reach under a long list, except where the list itself has little room. Its top takes back the padding of the panel. */}
      <div data-choice="" className="z-[1] bg-paper px-4 py-2 lg:px-7 [@media(min-height:721px)]:sticky [@media(min-height:721px)]:-top-3.5 lg:[@media(min-height:721px)]:-top-7">
        <Segmented<Lit["list"]>
          label={text.tabs.label}
          hideLabel
          value={list}
          onChange={(next) => onLit({ list: next, key: null })}
          options={[
            { value: "parts", label: text.partCount(table.parts) },
            { value: "hardware", label: text.hardwareList.total(formatNumber(table.fasteners)) },
          ]}
          className="[&>div]:flex-nowrap [&_label]:grow [&_label]:whitespace-nowrap [&_label]:px-2"
        />
      </div>
      <div className="px-4 lg:px-7">
        {list === "parts" ? (
          <p className={cx("mt-1 text-graphite-soft max-lg:mt-0 max-lg:text-sm", TALL)}>
            {own.hint} <span className="max-lg:hidden">{own.live}</span>
          </p>
        ) : (
          <p className="mt-1 text-graphite-soft max-lg:mt-0 max-lg:text-sm">{text.hardwareList.unconfirmed}</p>
        )}
      </div>

      {list === "parts" ? (
        <>
          <div aria-hidden className={cx(LINE, "mt-2 py-1.5 text-sm text-graphite-soft max-lg:mt-0", TALL)}>
            <span>{text.list.no}</span>
            <span>{text.list.name}</span>
            <span className="text-right">{text.list.cut}</span>
            <span className="text-right">{text.list.qty}</span>
          </div>
          <ul>
            {table.rows.map(({ no, name, place, cut, item }) => {
              const on = no === row?.no;
              return (
                <li key={no} data-on={on ? "" : undefined} className="border-t border-line">
                  <button type="button" data-row={no} aria-expanded={on} onClick={() => onLit({ list, key: on ? null : item.partIds[0]! })} className={cx(LINE, ROW, "min-h-11", lamp(on))}>
                    <span className={cx("display text-[1.5rem]", !on && "text-measure")}>{no}</span>
                    <span className="min-w-0 leading-tight">
                      {name}
                      {place ? <span className={soft(on)}>{place}</span> : null}
                    </span>
                    <span className="display whitespace-nowrap text-right text-[1.25rem]">{cut}</span>
                    <span className="text-right font-semibold tabular-nums">{text.pieces(item.qty)}</span>
                  </button>
                  {on && card ? <PartCard bare row={row!} {...card} onHardware={(next) => onLit({ list: "hardware", key: next })} className="px-4 pb-6 pt-4 lg:px-7" /> : null}
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        <ul className="mt-3">
          {table.lines.map(({ letter, item, name, size }) => {
            const on = item.key === key;
            return (
              <li key={item.key} data-on={on ? "" : undefined} className="border-t border-line">
                <button
                  type="button"
                  data-row={item.key}
                  aria-pressed={on}
                  onClick={() => onLit({ list, key: on ? null : item.key })}
                  className={cx("grid min-h-14 grid-cols-[1.5rem_4rem_minmax(0,1fr)_auto] gap-x-3 px-4 lg:px-7", ROW, lamp(on))}
                >
                  <Letter>{letter}</Letter>
                  <span className={cx("rounded-sm", on && "bg-white")}>
                    <HardwareIcon item={item} />
                  </span>
                  <span className="min-w-0 leading-tight">
                    {name}
                    <span className={soft(on)}>{size}</span>
                  </span>
                  <span className="display text-[1.5rem]">{text.pieces(item.qty)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
});
