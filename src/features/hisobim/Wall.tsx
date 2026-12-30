"use client";

import Link from "next/link";
import { useMemo } from "react";
import { FlatFront } from "@/features/viewer3d/room-flat";
import { topOf } from "@/features/viewer3d/room-shape";
import { buildOf } from "@/features/konstruktor/logic/edit";
import { KIND_SLUGS, type Design, type PublicQuote } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { specForSelection } from "@/lib/engine";
import { formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";
import { KINDS, startOf, type Piece } from "./logic";

const text = t.hisobim;

const coveredOf = ({ spec, selection }: Design) => buildOf(specForSelection(spec, selection));
export const heightOf = (design: Design) => topOf(coveredOf(design));

/** The front with one metre as long as `scale`, standing on its bottom edge. */
export function Front({ design, scale, className }: { design: Design; scale: string; className?: string }) {
  const build = useMemo(() => coveredOf(design), [design]);
  const top = topOf(build);
  const { width, height } = design.spec;
  return (
    <svg
      aria-hidden
      viewBox={`0 ${height - top} ${width} ${top}`}
      className={cx("block overflow-visible", className)}
      style={{ width: `calc(${scale} * ${width / 1000})`, height: `calc(${scale} * ${top / 1000})` }}
    >
      <FlatFront build={build} selection={design.selection} />
    </svg>
  );
}

/** A plain wall with the floor in front of it. `--m` is one metre. */
const SCENE = "relative isolate [--m:4.75rem] lg:[--m:8.75rem] before:absolute before:inset-0 before:-z-10 before:bg-[linear-gradient(104deg,transparent_18%,rgb(255_250_235/0.28)_18.2%,rgb(255_250_235/0.2)_34%,transparent_34.2%,transparent_36%,rgb(255_250_235/0.2)_36.2%,rgb(255_250_235/0.12)_52%,transparent_52.2%)] bg-[#b9c0ae]";
const FLOOR = "absolute inset-x-0 bottom-0 -z-10 border-t-[6px] border-[#efeee4]";
const ROW = "page-x flex min-w-max items-end gap-9 pt-10 lg:gap-16 lg:pt-16";
const SHADOW = "drop-shadow-[10px_3px_9px_rgb(35_30_20/0.38)]";

/** Boards that lie along the wall; the nearer to us, the wider they look. */
function Floor({ className }: { className: string }) {
  const rows = [[0, 9, 210, 690], [9, 14, 640, 130], [23, 22, 60, 560], [45, 33, 480, 860], [78, 50, 300, 770], [128, 80, 700, 180]] as const;
  return (
    <div aria-hidden className={cx(FLOOR, className)}>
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

interface WallProps {
  pieces: Piece[];
  priceOf: (design: Design) => PublicQuote | null;
  selected: string | null;
  onSelect: (id: string) => void;
  marked: string[];
  onMark: (id: string) => void;
}

/** Everything the customer has made, side by side at one scale, as it would stand in a room. */
export function Wall({ pieces, priceOf, selected, onSelect, marked, onMark }: WallProps) {
  return (
    <div className={SCENE}>
      <div className="overflow-x-auto overscroll-x-contain">
        <div className="relative min-w-max">
          <Floor className="h-38 lg:h-40" />
          <ul className={ROW}>
            {pieces.map((piece) => {
              const on = piece.id === selected;
              const quote = priceOf(piece.design);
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
                  <div className="grid h-34 w-full min-w-32 content-start justify-items-center pt-4 text-center lg:h-36">
                    <p className="max-w-44 truncate font-semibold">{piece.name}</p>
                    <p className="text-sm tabular-nums">{piece.project ? (quote ? `${formatNumber(quote.total)} ${t.common.som}` : "...") : text.unfinished}</p>
                    <label className="mt-0.5 flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium">
                      <input type="checkbox" checked={marked.includes(piece.id)} onChange={() => onMark(piece.id)} aria-label={`${piece.name}: ${text.compare.add}`} className="size-5 accent-graphite" />
                      {text.compare.mark}
                    </label>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}

/** Nothing is saved yet: what could stand here, each a way into the constructor. */
export function EmptyWall() {
  return (
    <div className={cx(SCENE, "lg:[--m:7.25rem]")}>
      <div className="overflow-x-auto overscroll-x-contain">
        <div className="relative min-w-max">
          <Floor className="h-24 lg:h-28" />
          <ul className={ROW}>
            {KINDS.map((kind) => (
              <li key={kind}>
                <Link href={`/konstruktor/${KIND_SLUGS[kind]}`} className="group grid justify-items-center rounded-sm focus-visible:outline-paper">
                  <Front design={startOf(kind)} scale="var(--m)" className={cx("opacity-60 transition-opacity group-hover:opacity-100", SHADOW)} />
                  <span className="h-20 min-w-24 pt-4 text-center font-semibold underline-offset-4 group-hover:underline lg:h-24 lg:text-lg">{t.konstruktor.kinds[kind]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
