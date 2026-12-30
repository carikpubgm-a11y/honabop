"use client";
import { useEffect, useState } from "react";
import type { MaterialId } from "@/lib/contracts";
import { formatMm } from "@/lib/format";
import { t } from "@/lib/i18n";
import { pictureOf, SIZE, sizeLine, WIDTHS } from "./view";
import s from "./live.module.css";

interface LivePictureProps {
  board: MaterialId;
  width: number;
  /** The visitor has begun to try: the other widths are fetched ahead. */
  tried: boolean;
}

/** The chosen wardrobe in its room. The old picture stays until the new one can be shown. */
export function LivePicture({ board, width, tried }: LivePictureProps) {
  const [shown, setShown] = useState({ board, width });
  useEffect(() => {
    let alive = true;
    const next = new Image();
    next.src = pictureOf(board, width);
    void next.decode().then(
      () => alive && setShown({ board, width }),
      () => {},
    );
    return () => {
      alive = false;
    };
  }, [board, width]);
  useEffect(() => {
    if (!tried) return;
    // Nearest first, and only while the browser has nothing better to do.
    const ahead = WIDTHS.toSorted((a, b) => Math.abs(a - shown.width) - Math.abs(b - shown.width));
    for (const each of ahead) Object.assign(new Image(), { fetchPriority: "low", src: pictureOf(board, each) });
    // Once for a surface: the browser keeps what it has.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tried, board]);

  const { from, to, feet } = sizeLine(shown.width);
  const line = (a: Spot, b: Spot) => `M${a.x} ${a.y}L${b.x} ${b.y}`;
  const end = ({ x, y }: Spot) => `M${x - 6} ${y + 6}L${x + 6} ${y - 6}`;
  return (
    <div className={s.picture}>
      {/* eslint-disable-next-line @next/next/no-img-element -- made in the size it is shown in */}
      <img src={pictureOf(shown.board, shown.width)} width={SIZE.width} height={SIZE.height} alt={t.hero.sample.picture(formatMm(shown.width), t.engine.materials[shown.board])} className="size-full" />
      <svg aria-hidden viewBox={`0 0 ${SIZE.width} ${SIZE.height}`} className="absolute inset-0 size-full fill-none stroke-measure" strokeWidth={1.75}>
        <path d={line(from, to) + end(from) + end(to) + line(feet[0], from) + line(feet[1], to)} vectorEffect="non-scaling-stroke" />
      </svg>
      <span
        aria-hidden
        style={{ left: `${((from.x + to.x) / 2 / SIZE.width) * 100}%`, top: `${((from.y + to.y) / 2 / SIZE.height) * 100}%` }}
        className="display absolute -translate-1/2 whitespace-nowrap rounded-sm bg-paper px-1.5 py-0.5 text-xl text-measure lg:text-2xl"
      >
        {formatMm(shown.width)}
      </span>
    </div>
  );
}
type Spot = { x: number; y: number };
