"use client";

import { useEffect, useRef } from "react";
import { FlatFront } from "@/features/viewer3d/room-flat";
import { cx } from "@/lib/cx";
import { formatMm } from "@/lib/format";
import { t } from "@/lib/i18n";
import type { Piece } from "./shop";

const text = t.shop.window;

/** The maker's wall: every sample stands on one floor at one scale, `--mm` px to a millimetre. */
export function Window({ pieces, chosen, onChoose }: { pieces: Piece[]; chosen: number; onChoose: (index: number) => void }) {
  const row = useRef<HTMLUListElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    row.current?.children[chosen]?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  }, [chosen]);

  return (
    <section aria-labelledby="window" className="bg-[linear-gradient(to_top,var(--color-paper-deep)_8.5rem,transparent_8.5rem)] [--mm:0.092px] md:[--mm:0.13px] 2xl:[--mm:0.16px]">
      <h2 id="window" className="sr-only">
        {text.title}
      </h2>
      <ul
        ref={row}
        className="flex items-end gap-x-6 overflow-x-auto px-[max(clamp(1.25rem,4vw,4rem),calc((100vw-96rem)/2+4rem))] pt-6 [scrollbar-width:thin] md:gap-x-10"
      >
        {pieces.map(({ sample, build }, i) => {
          const { width, height } = build.spec;
          return (
            <li key={sample.slug} className="flex-none">
              <button
                type="button"
                aria-pressed={i === chosen}
                aria-label={text.piece(sample.title, `${formatMm(width)} × ${formatMm(height)}`)}
                onClick={() => onChoose(i)}
                className="group grid min-w-32 justify-items-start text-left text-graphite focus-visible:outline-offset-[-3px]"
              >
                <svg
                  aria-hidden
                  viewBox={`0 0 ${width} ${height}`}
                  style={{ width: `calc(${width} * var(--mm))`, height: `calc(${height} * var(--mm))` }}
                  className="overflow-visible drop-shadow-[0_6px_5px_rgb(0_0_0/0.28)] transition-transform duration-300 ease-out-soft group-hover:-translate-y-1 motion-reduce:transform-none"
                >
                  <FlatFront build={build} selection={sample.selection} />
                </svg>
                <span className={cx("mt-4 block h-26 w-full border-t-4 pt-2", i === chosen ? "border-graphite" : "border-transparent")}>
                  <span className={cx("block max-w-48 leading-tight", i === chosen ? "font-semibold" : "")}>{sample.title}</span>
                  <span className="block whitespace-nowrap text-sm text-graphite-soft">{formatMm(width)}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
