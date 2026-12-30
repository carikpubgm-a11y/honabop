"use client";

import { useEffect, useRef } from "react";
import { FlatFront } from "@/features/viewer3d/room-flat";
import { cx } from "@/lib/cx";
import { SamplePriceTag } from "@/components/ui";
import { formatMm, formatSom } from "@/lib/format";
import { t } from "@/lib/i18n";
import type { Price } from "./prices";
import { legsOf, type Piece } from "./shop";

const text = t.shop.window;

interface WindowProps {
  pieces: Piece[];
  prices: Record<string, Price>;
  chosen: number;
  onChoose: (index: number) => void;
}

/** The maker's wall: every sample stands on one floor at one scale, `--mm` px to a millimetre. */
export function Window({ pieces, prices, chosen, onChoose }: WindowProps) {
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
    <section aria-labelledby="window" className="bg-[linear-gradient(to_top,var(--color-paper-deep)_9.5rem,transparent_9.5rem)] [--mm:0.092px] md:[--mm:0.12px] 2xl:[--mm:0.16px]">
      <div className="page-x flex items-center gap-x-3">
        <h2 id="window" className="font-sans text-lg font-semibold tracking-normal">
          {text.count(pieces.length)}
        </h2>
        {Object.values(prices).some((price) => typeof price === "object" && price.isSample) ? <SamplePriceTag /> : null}
        <div className="ml-auto flex gap-2">
          {[
            { label: text.previous, to: chosen - 1, sign: "M15 5L8 12L15 19" },
            { label: text.next, to: chosen + 1, sign: "M9 5L16 12L9 19" },
          ].map(({ label, to, sign }) => (
            <button key={label} type="button" aria-label={label} disabled={to < 0 || to >= pieces.length} onClick={() => onChoose(to)} className="grid size-11 place-items-center rounded-md border border-current focus-visible:outline-current disabled:cursor-default disabled:opacity-35">
              <svg aria-hidden viewBox="0 0 24 24" className="size-6 fill-none stroke-current stroke-2">
                <path d={sign} />
              </svg>
            </button>
          ))}
        </div>
      </div>
      <ul
        ref={row}
        className="flex items-end gap-x-6 overflow-x-auto px-[max(clamp(1.25rem,4vw,4rem),calc((100vw-96rem)/2+4rem))] pt-4 [scrollbar-width:thin] md:gap-x-10"
      >
        {pieces.map(({ sample, build }, i) => {
          const { width, height } = build.spec;
          const price = prices[sample.slug];
          const total = typeof price === "object" ? formatSom(price.total) : null;
          return (
            <li key={sample.slug} className="flex-none">
              <button
                type="button"
                aria-pressed={i === chosen}
                aria-label={text.piece(sample.title, [`${formatMm(width)} × ${formatMm(height)}`, total].filter(Boolean).join(", "))}
                onClick={() => onChoose(i)}
                className="group grid min-w-32 justify-items-start text-left text-graphite focus-visible:outline-offset-[-3px]"
              >
                <svg
                  aria-hidden
                  viewBox={`0 0 ${width} ${height}`}
                  style={{ width: `calc(${width} * var(--mm))`, height: `calc(${height} * var(--mm))` }}
                  className="overflow-visible drop-shadow-[0_6px_5px_rgb(0_0_0/0.28)] transition-transform duration-300 ease-out-soft group-hover:-translate-y-1 motion-reduce:transform-none"
                >
                  {legsOf(build).map(({ x, w, h }) => (
                    <rect key={x} x={x} y={height - h} width={w} height={h} fill="#34373a" />
                  ))}
                  <FlatFront build={build} selection={sample.selection} />
                </svg>
                <span className={cx("mt-4 block h-30 w-full border-t-4 pt-2", i === chosen ? "border-graphite" : "border-transparent")}>
                  <span className={cx("block w-max max-w-44 leading-tight", i === chosen && "font-semibold")}>{sample.title}</span>
                  <span className="mt-0.5 block whitespace-nowrap font-semibold">{total ?? "\u00A0"}</span>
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
