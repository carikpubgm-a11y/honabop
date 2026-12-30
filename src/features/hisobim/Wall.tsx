"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { KIND_SLUGS } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { t } from "@/lib/i18n";
import { Front } from "./Front";
import { KINDS, sizeOf, startOf, type Piece } from "./logic";
import { useScreenWidth } from "./useScreenWidth";

const text = t.hisobim;

/** A plain wall with the floor in front of it, and paper under both for the words. `--m` is one metre, `--words` the height of the paper. */
const SCENE = "relative isolate [--m:4.75rem] lg:[--m:7.25rem]";
const PAINT = "absolute inset-x-0 bottom-(--words) top-0 -z-10 bg-[#cfcabd] bg-[linear-gradient(104deg,transparent_18%,rgb(255_250_235/0.34)_18.2%,rgb(255_250_235/0.26)_34%,transparent_34.2%,transparent_36%,rgb(255_250_235/0.26)_36.2%,rgb(255_250_235/0.16)_52%,transparent_52.2%)]";
/** The floor begins a little above the feet of the furniture and ends below them. */
const FLOOR = "absolute inset-x-0 bottom-(--words) -z-10 h-14 border-t-[6px] border-[#f4f2ea] lg:h-18";
const FEET = "pt-13 lg:pt-17";
const ROW = "page-x flex min-w-max items-end gap-9 pt-9 lg:gap-12 lg:pt-16";
const SHADOW = "drop-shadow-[10px_3px_9px_rgb(35_30_20/0.38)]";

/** Boards that lie along the wall; the nearer to us, the wider they look. */
function Floor() {
  const rows = [[0, 9, 210, 690], [9, 14, 640, 130], [23, 22, 60, 560], [45, 33, 480, 860], [78, 50, 300, 770], [128, 80, 700, 180]] as const;
  return (
    <div aria-hidden className={FLOOR}>
      <svg className="h-full w-full">
        <defs>
          <pattern id="account-floor" width="900" height="208" patternUnits="userSpaceOnUse">
            <rect width="900" height="208" fill="#cbb192" />
            {rows.map(([y, h, cut, end], i) => (
              <g key={y}>
                <rect x={Math.min(cut, end)} y={y} width={Math.abs(end - cut)} height={h} fill={i % 3 ? "#5b3b1e" : "#fff3dc"} opacity={i % 3 ? 0.06 : 0.16} />
                <path d={`M0 ${y}H900M${cut} ${y}v${h}M${end} ${y}v${h}`} stroke="#87694c" strokeOpacity={0.25 + i * 0.05} />
              </g>
            ))}
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#account-floor)" />
      </svg>
    </div>
  );
}

const METRE = 116;
const GAP = 48;
/** On a wide screen a row that is only a little too long is drawn a little smaller, so that it ends at the margin like everything else. */
function metreFor(pieces: Piece[], screen: number): number {
  const wide = pieces.map(({ design }) => design.spec.width / 1000);
  // `page-x`: its padding on both sides, and never wider than 96rem.
  const free = Math.min(screen, 1536) - 2 * Math.min(64, Math.max(20, screen * 0.04)) - GAP * (pieces.length - 1);
  // A narrow piece takes as much as its words.
  const fits = (metre: number) => wide.reduce((sum, w) => sum + Math.max(144, w * metre), 0) <= free;
  for (let metre = METRE; metre >= METRE * 0.84; metre -= 1) if (fits(metre)) return metre;
  return METRE;
}

interface WallProps {
  pieces: Piece[];
  selected: string | null;
  onSelect: (id: string) => void;
  marked: string[];
  onMark: (id: string) => void;
}

/** Everything the customer has made, side by side at one scale, as it would stand in a room. */
export function Wall({ pieces, selected, onSelect, marked, onMark }: WallProps) {
  const screen = useScreenWidth();
  return (
    <Row className="[--words:7.25rem] lg:[--words:8rem]" metre={screen >= 1024 ? metreFor(pieces, screen) : undefined}>
      {pieces.map((piece) => {
        const on = piece.id === selected;
        return (
          <li key={piece.id} className="grid justify-items-center">
            <button
              type="button"
              aria-pressed={on}
              aria-label={text.pick(piece.name)}
              onClick={() => onSelect(piece.id)}
              className={cx("rounded-sm focus-visible:outline-paper", on ? "outline-3 outline-offset-8 outline-graphite" : "hover:outline-3 hover:outline-offset-8 hover:outline-paper")}
            >
              <Front design={piece.design} scale="var(--m)" className={SHADOW} />
            </button>
            <div className={cx("grid w-full min-w-36 content-start justify-items-center text-center", FEET)} style={{ height: `calc(var(--words) + 2.5rem)` }}>
              <p className="max-w-44 truncate font-semibold">{piece.name}</p>
              <p className="text-sm tabular-nums text-graphite-soft">{piece.project ? `${sizeOf(piece.design)} mm` : text.unfinished}</p>
              <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium">
                <input type="checkbox" checked={marked.includes(piece.id)} onChange={() => onMark(piece.id)} aria-label={`${piece.name}: ${text.compare.add}`} className="size-5 accent-graphite" />
                {text.compare.mark}
              </label>
            </div>
          </li>
        );
      })}
    </Row>
  );
}

/** Nothing is saved yet: what could stand here, each a way into the constructor. */
export function EmptyWall() {
  return (
    <Row className="[--words:7rem] lg:[--words:8rem]">
      {KINDS.map((kind) => (
        <li key={kind}>
          <Link href={`/konstruktor/${KIND_SLUGS[kind]}`} className="group grid justify-items-center rounded-sm focus-visible:outline-paper">
            <Front design={startOf(kind)} scale="var(--m)" className={SHADOW} />
            <span className={cx("grid min-w-28 content-start text-center font-semibold lg:text-lg", FEET)} style={{ height: `calc(var(--words) + 2.5rem)` }}>
              {t.konstruktor.kinds[kind]}
              <span className="text-sm font-normal tabular-nums text-graphite-soft">{sizeOf(startOf(kind))} mm</span>
              <span className="mt-1 text-base underline decoration-line decoration-2 underline-offset-4 group-hover:decoration-graphite">{text.choose}</span>
            </span>
          </Link>
        </li>
      ))}
    </Row>
  );
}

/** Things along the wall. What does not fit on the screen is reached by a swipe or by the arrows. */
function Row({ className, metre, children }: { className: string; metre?: number; children: ReactNode }) {
  const strip = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState({ left: false, right: false });
  const look = () => {
    const { scrollLeft = 0, clientWidth = 0, scrollWidth = 0 } = strip.current ?? {};
    // The margin at both ends is not worth an arrow.
    const margin = 72;
    const next = { left: scrollLeft > margin, right: scrollLeft + clientWidth < scrollWidth - margin };
    setMore((old) => (old.left === next.left && old.right === next.right ? old : next));
  };
  useEffect(() => {
    const watch = new ResizeObserver(look);
    if (strip.current) watch.observe(strip.current);
    if (strip.current?.firstElementChild) watch.observe(strip.current.firstElementChild);
    return () => watch.disconnect();
  }, []);
  const go = (way: 1 | -1) => strip.current?.scrollBy({ left: way * strip.current.clientWidth * 0.7, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  return (
    <div className={cx(SCENE, className)} style={metre ? { ["--m" as string]: `${metre}px` } : undefined}>
      <div aria-hidden className={PAINT} />
      <div ref={strip} onScroll={look} className="overflow-x-auto overscroll-x-contain [scrollbar-width:none]">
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
            className={cx("absolute top-[38%] grid size-11 lg:size-12 place-items-center rounded-full bg-paper text-graphite shadow-[0_2px_10px_rgb(35_30_20/0.3)] hover:bg-white", side === "left" ? "left-2 lg:left-4" : "right-2 lg:right-4")}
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
