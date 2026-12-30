"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { KIND_SLUGS } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";
import { Front, heightOf } from "./Front";
import { KINDS, sizeOf, startOf, type Piece } from "./logic";
import { useScreenWidth } from "./useScreenWidth";

const text = t.hisobim;

/** A plain wall with the floor in front of it, and paper under both for the words. `--m` is one metre, `--words` the height of the paper. */
const SCENE = "relative isolate";
const PAINT = "absolute inset-x-0 bottom-(--words) top-0 -z-10 bg-[#cfcabd] bg-[linear-gradient(104deg,transparent_18%,rgb(255_250_235/0.34)_18.2%,rgb(255_250_235/0.26)_34%,transparent_34.2%,transparent_36%,rgb(255_250_235/0.26)_36.2%,rgb(255_250_235/0.16)_52%,transparent_52.2%)]";
/** The floor begins a little above the feet of the furniture and ends below them. */
const FLOOR = "absolute inset-x-0 bottom-(--words) -z-10 h-14 border-t-[6px] border-[#f4f2ea] lg:h-18";
const FEET = "pt-13 lg:pt-17";
const ROW = "page-x flex min-w-max items-end gap-5.5 pt-16 lg:gap-12 lg:pt-18";
/** On the wall behind, away from the window, and a dark line where the piece meets the floor. */
const SHADOW = "relative drop-shadow-[5px_1px_6px_rgb(35_30_20/0.28)]";
const STAND = "relative block before:absolute before:-bottom-2 before:left-0 before:-right-3 before:h-2 before:bg-[linear-gradient(rgb(29_21_12/0.6),rgb(29_21_12/0.05))] before:blur-[1px] before:[clip-path:polygon(0_0,calc(100%-0.75rem)_0,100%_100%,0.5rem_100%)]";

/** A line on the floor under the piece that the words below are about. */
const MARK = "after:absolute after:-inset-x-1 after:-bottom-4 after:h-1 after:rounded-full after:bg-graphite";

/** The words of a piece that the edge of the screen cuts would look like a mistake, so they wait until it is whole. */
const WORDS_SEEN = "transition-opacity duration-200 group-data-cut/one:opacity-0";
const smooth = () => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? ("auto" as const) : ("smooth" as const));

/** Boards that lie along the wall; the nearer to us, the wider they look. */
function Floor() {
  const rows = [[0, 9, 210, 690], [9, 14, 640, 130], [23, 22, 60, 560], [45, 33, 480, 860], [78, 50, 300, 770], [128, 80, 700, 180]] as const;
  const id = useId();
  return (
    <div aria-hidden className={FLOOR}>
      <svg className="h-full w-full">
        <defs>
          <pattern id={id} width="900" height="208" patternUnits="userSpaceOnUse">
            <rect width="900" height="208" fill="#cbb192" />
            {rows.map(([y, h, cut, end], i) => (
              <g key={y}>
                <rect x={Math.min(cut, end)} y={y} width={Math.abs(end - cut)} height={h} fill={i % 3 ? "#5b3b1e" : "#fff3dc"} opacity={i % 3 ? 0.03 : 0.08} />
                <path d={`M0 ${y}H900`} stroke="#87694c" strokeOpacity={0.22 + i * 0.05} />
                <path d={`M${cut} ${y}v${h}M${end} ${y}v${h}`} stroke="#87694c" strokeOpacity="0.16" />
              </g>
            ))}
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${id})`} />
      </svg>
    </div>
  );
}

/** The same wall and floor behind one piece on its own. `children` stand on the floor. */
export const Corner = ({ className, children }: { className?: string; children: ReactNode }) => (
  <div aria-hidden className={cx(SCENE, "flex flex-col justify-end overflow-hidden rounded-md pb-11 [--words:0px] lg:pb-13", className)}>
    <div className={PAINT} />
    <Floor />
    {children}
  </div>
);
/** A piece that stands on that floor. */
export const Standing = ({ children }: { children: ReactNode }) => <span className={STAND}>{children}</span>;
export { SHADOW };

/** Width of the longest size under a piece, px: `min-w-42`. */
const WORDS = 168;
/**
 * One metre on the wall, px. The largest usual scale at which the whole row fits, or else one at which
 * the screen cuts a piece near its middle: that is plainly "there is more", and an even end is not.
 */
export function metreFor(widths: number[], screen: number): number {
  const [most, least, gap] = screen >= 1024 ? [116, 92, 48] : [74, 54, 22];
  // `page-x`: its padding on both sides, and never wider than 96rem.
  const margin = Math.min(64, Math.max(20, screen * 0.04)) + Math.max(0, (screen - 1536) / 2);
  const scales = Array.from({ length: most - least + 1 }, (_, i) => most - i);
  /** Left and right edge of every drawing. A narrow piece takes as much as its words and stands in the middle of them. */
  const edges = (metre: number) => {
    let at = margin;
    return widths.map((width) => {
      const [w, cell] = [(width / 1000) * metre, Math.max(screen >= 1024 ? WORDS : 0, (width / 1000) * metre)];
      const from = at + (cell - w) / 2;
      at += cell + gap;
      return { from, to: from + w, end: at - gap };
    });
  };
  const whole = scales.find((metre) => edges(metre).at(-1)!.end <= screen - margin);
  const cut = scales.find((metre) =>
    edges(metre).some(({ from, to }) => {
      const seen = (screen - from) / (to - from);
      return seen > 0.3 && seen < 0.72;
    }),
  );
  return whole ?? cut ?? most;
}

interface WallProps {
  pieces: Piece[];
  selected: string | null;
  onSelect: (id: string) => void;
  marked: string[];
  onMark: (id: string) => void;
  /** What can be done with the selected piece: it belongs to it, so it grows out of its words. */
  panel: ReactNode;
  /** Its name as a field, for a phone: there it stands in the list itself. */
  field: ReactNode;
  priceOf: (piece: Piece) => number | null;
}

/** Everything the customer has made, side by side at one scale, as it would stand in a room. */
export function Wall({ pieces, selected, onSelect, marked, onMark, panel, field, priceOf }: WallProps) {
  const narrow = useScreenWidth() < 1024;
  const price = (piece: Piece) => {
    const total = priceOf(piece);
    return total === null ? "..." : `${formatNumber(total)} ${t.common.som}`;
  };
  const compare = ({ id, name }: Piece) => (
    <label className="flex min-h-11 shrink-0 cursor-pointer items-center gap-2 text-sm font-medium">
      <input type="checkbox" checked={marked.includes(id)} onChange={() => onMark(id)} aria-label={`${name}: ${text.compare.add}`} className="size-5 accent-graphite" />
      {text.compare.mark}
    </label>
  );
  return (
    <>
    <Row className="[--words:0rem] lg:[--words:10.25rem]" metre={metreFor(pieces.map(({ design }) => design.spec.width), useScreenWidth())} selected={selected} onRest={onSelect}>
      {pieces.map((piece) => {
        const on = piece.id === selected;
        return (
          <li key={piece.id} data-piece={piece.id} onFocus={(event) => event.target.matches(":focus-visible") && event.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" })} className="group/one grid justify-items-center">
            <button
              type="button"
              aria-pressed={on}
              aria-label={text.pick(piece.name)}
              onClick={() => onSelect(piece.id)}
              className={cx("rounded-sm focus-visible:outline-paper", !on && "hover:outline-3 hover:outline-offset-8 hover:outline-paper")}
            >
              <span className={cx(STAND, on && MARK)}>
                <Front design={piece.design} scale="var(--m)" className={SHADOW} />
              </span>
            </button>
            <div className={cx("w-full text-center lg:min-w-42", WORDS_SEEN, FEET)} style={{ height: `calc(var(--words) + 2.5rem)` }}>
              {narrow ? null : (
              <div className={cx("grid h-full w-full content-start justify-items-center rounded-t-lg pt-2", on && "bg-paper-deep")}>
              {/* The picture above is the button; its name does the same. */}
              <p onClick={() => onSelect(piece.id)} className={cx("max-w-42 cursor-pointer truncate px-2.5 pb-1 font-semibold", !on && "underline decoration-line decoration-2 underline-offset-4 hover:decoration-graphite")}>{piece.name}</p>
              <p className="mt-0.5 whitespace-nowrap text-sm text-graphite-soft">{piece.project ? `${sizeOf(piece.design)} mm` : text.unfinished}</p>
              <p className="mt-0.5 text-sm font-medium">{price(piece)}</p>
              {compare(piece)}
              </div>
              )}
            </div>
          </li>
        );
      })}
    </Row>
    {/* A phone shows one or two of them at a time, so their names stand in a list. */}
    {narrow ? (
      <ul aria-label={text.list} className="page-x">
        {pieces.map((piece) => {
          const on = piece.id === selected;
          return (
            <li key={piece.id} className={cx("border-b border-line", on && "-mx-5 bg-paper-deep px-5")}>
              <div className="flex items-center gap-3">
                {/* The selected one stands on the wall right above. */}
                {on ? (
                  <div className="min-w-0 grow pt-3">{field}</div>
                ) : (
                  <button
                    type="button"
                    onClick={({ currentTarget }) => {
                      const row = currentTarget.closest("li");
                      onSelect(piece.id);
                      // The panel above it closes, and the row moves up with it.
                      requestAnimationFrame(() => row?.scrollIntoView({ block: "nearest" }));
                    }}
                    className="flex min-h-22 min-w-0 grow items-center gap-3.5 text-left"
                  >
                    <span className="grid size-14 shrink-0 place-items-center">
                      <Front design={piece.design} scale={`${3500 / Math.max(piece.design.spec.width, heightOf(piece.design))}rem`} />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-semibold underline decoration-line decoration-2 underline-offset-4">{piece.name}</span>
                      <span className="mt-0.5 block whitespace-nowrap text-sm text-graphite-soft">{piece.project ? `${sizeOf(piece.design)} mm` : text.unfinished}</span>
                      <span className="block text-sm font-medium">{price(piece)}</span>
                    </span>
                  </button>
                )}
              {compare(piece)}
              </div>
              {on ? panel : null}
            </li>
          );
        })}
      </ul>
    ) : (
      <div className="bg-paper-deep">
        <div className="page-x">{panel}</div>
      </div>
    )}
    </>
  );
}

/** Nothing is saved yet: what could stand here, each a way into the constructor. */
export function EmptyWall() {
  const narrow = useScreenWidth() < 1024;
  return (
    <>
    <Row className="[--words:0rem] lg:[--words:8rem]" metre={metreFor(KINDS.map((kind) => startOf(kind).spec.width), useScreenWidth())}>
      {KINDS.map((kind) => (
        <li key={kind} className="group/one">
          <Link href={`/konstruktor/${KIND_SLUGS[kind]}`} aria-hidden={narrow} tabIndex={narrow ? -1 : undefined} className="group grid justify-items-center rounded-sm focus-visible:outline-paper">
            <span className={STAND}>
              <Front design={startOf(kind)} scale="var(--m)" className={SHADOW} />
            </span>
            <span className={cx("grid content-start text-center lg:min-w-42 font-semibold lg:text-lg", WORDS_SEEN, FEET)} style={{ height: `calc(var(--words) + 2.5rem)` }}>
              {narrow ? null : (
                <>
                  {t.konstruktor.kinds[kind]}
                  <span className="whitespace-nowrap text-sm font-normal text-graphite-soft">{sizeOf(startOf(kind))} mm</span>
                  <span className="mt-1 text-base underline decoration-line decoration-2 underline-offset-4 group-hover:decoration-graphite">{text.choose}</span>
                </>
              )}
            </span>
          </Link>
        </li>
      ))}
    </Row>
    {narrow ? (
      <ul aria-label={text.kinds} className="page-x mt-1 grid grid-cols-2 gap-x-5">
        {KINDS.map((kind) => (
          <li key={kind} className="border-b border-line last:odd:col-span-2">
            <Link href={`/konstruktor/${KIND_SLUGS[kind]}`} className="flex min-h-13 items-center justify-between gap-2 font-semibold">
              {t.konstruktor.kinds[kind]}
              <svg aria-hidden viewBox="0 0 24 24" className="size-5 shrink-0 text-graphite-soft" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="m9 5 7 7-7 7" />
              </svg>
            </Link>
          </li>
        ))}
      </ul>
    ) : null}
    </>
  );
}

/** Things along the wall. What does not fit on the screen is reached by a swipe or by the arrows. */
interface RowProps {
  className: string;
  metre: number;
  /** This one is brought into sight when it changes. */
  selected?: string | null;
  /** The row was moved until the selected piece was out of sight: this one stands in the middle now. */
  onRest?: (id: string) => void;
  children: ReactNode;
}
function Row({ className, metre, selected = null, onRest, children }: RowProps) {
  const strip = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState({ left: false, right: false });
  const look = () => {
    const { scrollLeft = 0, clientWidth = 0, scrollWidth = 0 } = strip.current ?? {};
    // The margin at both ends is not worth an arrow.
    const margin = 72;
    const next = { left: scrollLeft > margin, right: scrollLeft + clientWidth < scrollWidth - margin };
    for (const one of strip.current?.querySelectorAll<HTMLElement>("li") ?? []) one.toggleAttribute("data-cut", one.offsetLeft < scrollLeft - 4 || one.offsetLeft + one.offsetWidth > scrollLeft + clientWidth + 4);
    setMore((old) => (old.left === next.left && old.right === next.right ? old : next));
  };
  useEffect(() => {
    const watch = new ResizeObserver(look);
    if (strip.current) watch.observe(strip.current);
    if (strip.current?.firstElementChild) watch.observe(strip.current.firstElementChild);
    return () => watch.disconnect();
  }, []);
  // What is said under the wall is about a piece that can be seen on it.
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const rest = () => {
    const [row, all] = [strip.current, [...(strip.current?.querySelectorAll<HTMLElement>("li[data-piece]") ?? [])]];
    if (!row || !onRest || !all.some((one) => one.dataset.piece === selected && one.hasAttribute("data-cut"))) return;
    // The one in the middle; at either end of the row, the first or the last, which never get there.
    const part = row.scrollLeft / Math.max(1, row.scrollWidth - row.clientWidth);
    const aim = part < 0.02 ? 0 : part > 0.98 ? row.scrollWidth : row.scrollLeft + row.clientWidth / 2;
    const away = (one: HTMLElement) => Math.abs(one.offsetLeft + one.offsetWidth / 2 - aim);
    const whole = all.filter((one) => !one.hasAttribute("data-cut"));
    const next = (whole.length > 0 ? whole : all).reduce((a, b) => (away(b) < away(a) ? b : a));
    if (next.dataset.piece !== selected) onRest(next.dataset.piece!);
  };
  const moved = () => {
    look();
    clearTimeout(timer.current);
    timer.current = setTimeout(rest, 160);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    const row = strip.current;
    const one = [...(row?.querySelectorAll<HTMLElement>("li[data-piece]") ?? [])].find(({ dataset }) => dataset.piece === selected);
    if (!row || !one || (one.offsetLeft >= row.scrollLeft && one.offsetLeft + one.offsetWidth <= row.scrollLeft + row.clientWidth)) return;
    row.scrollTo({ left: one.offsetLeft + one.offsetWidth / 2 - row.clientWidth / 2, behavior: smooth() });
  }, [selected]);
  const go = (way: 1 | -1) => strip.current?.scrollBy({ left: way * strip.current.clientWidth * 0.7, behavior: smooth() });
  return (
    <div className={cx(SCENE, className)} style={{ ["--m" as string]: `${metre}px` }}>
      <div aria-hidden className={PAINT} />
      <div ref={strip} onScroll={moved} className="overflow-x-auto overscroll-x-contain [scrollbar-width:none]">
        <div className="relative min-w-max">
          <Floor />
          <ul className={ROW}>{children}</ul>
        </div>
      </div>
      {(["left", "right"] as const).map((side) =>
        more[side] ? (
          <button
            key={side}
            type="button"
            aria-label={text.scroll[side]}
            onClick={() => go(side === "left" ? -1 : 1)}
            className={cx("absolute top-2.5 lg:top-[calc((100%-var(--words)-3rem)/2)] grid size-11 lg:size-12 place-items-center rounded-full bg-paper text-graphite shadow-[0_2px_10px_rgb(35_30_20/0.3)] hover:bg-white", side === "left" ? "left-2 lg:left-4" : "right-2 lg:right-4")}
          >
            <svg aria-hidden viewBox="0 0 24 24" className={cx("size-6", side === "left" && "-scale-x-100")} fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="m9 5 7 7-7 7" />
            </svg>
          </button>
        ) : null,
      )}
    </div>
  );
}
