"use client";
import { useEffect, useRef, useState } from "react";
import { cx } from "@/lib/cx";
import { t } from "@/lib/i18n";
import { useNear } from "./near";
import s from "./drawing.module.css";

const text = t.hero.drawing;
/** Made by scripts/home-drawing.ts from the engine; a test compares the two. */
export const DRAWING_FILE = "/hero/chizma.svg";

/** Rows a phone shows at first. */
const SHORT = 7;

interface Row {
  no: number;
  name: string;
  size: string;
  qty: number;
}

/** A number chosen in the list is coloured in the drawing. */
export function DrawingView({ rows, alt }: { rows: Row[]; alt: string }) {
  const place = useRef<HTMLDivElement>(null);
  const near = useNear(place);
  const [svg, setSvg] = useState("");
  const [picked, setPicked] = useState<number | null>(null);
  const [all, setAll] = useState(false);
  useEffect(() => {
    if (!near) return;
    // Too many lines to send with the page itself.
    void fetch(DRAWING_FILE).then(async (answer) => answer.ok && setSvg(await answer.text()));
  }, [near]);
  useEffect(() => {
    for (const element of place.current?.querySelectorAll<SVGElement>("[data-no]") ?? []) element.toggleAttribute("data-picked", Number(element.dataset.no) === picked);
  }, [picked, svg]);

  return (
    <div className="mt-10 grid gap-x-14 gap-y-8 lg:mt-14 lg:grid-cols-[1.65fr_1fr] lg:items-start">
      <div ref={place} role="img" aria-label={alt} data-picking={picked !== null} className={cx(s.paper, "mm-paper max-lg:-mx-5")}>
        {svg ? <div dangerouslySetInnerHTML={{ __html: svg }} /> : null}
        <noscript>
          {/* eslint-disable-next-line @next/next/no-img-element -- a drawing, nothing to optimise */}
          <img src={DRAWING_FILE} alt="" width={186} height={153} />
        </noscript>
      </div>
      <div>
        <table className="w-full border-collapse text-left tabular-nums">
          <caption className="mb-3 text-left noscript:hidden">{text.pick}</caption>
          <thead>
            <tr className="border-b-2 border-graphite text-sm">
              <th className="py-2 pr-3 font-medium">{text.no}</th>
              <th className="py-2 pr-3 font-medium">{text.name}</th>
              <th className="py-2 pr-3 text-right font-medium">{text.size}</th>
              <th className="py-2 text-right font-medium">{text.qty}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr
                key={row.no}
                onMouseEnter={() => setPicked(row.no)}
                onMouseLeave={() => setPicked(null)}
                className={cx("border-b border-line", !all && i >= SHORT && "max-lg:[@media(scripting:enabled)]:hidden", picked === row.no && "bg-clay-pale")}
              >
                <td className="pr-3">
                  <button
                    type="button"
                    aria-pressed={picked === row.no}
                    aria-label={`${row.no}, ${row.name}`}
                    onClick={() => setPicked(row.no)}
                    onFocus={() => setPicked(row.no)}
                    onBlur={() => setPicked(null)}
                    className="display min-h-11 min-w-11 text-left text-xl text-measure lg:min-h-9"
                  >
                    {row.no}
                  </button>
                </td>
                <td className="pr-3 leading-tight">{row.name}</td>
                <td className="whitespace-nowrap pr-3 text-right">{row.size}</td>
                <td className="text-right">{row.qty}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {all ? null : (
          <button type="button" onClick={() => setAll(true)} className="mt-3 min-h-11 font-semibold underline underline-offset-4 lg:hidden noscript:hidden">
            {text.more(rows.length)}
          </button>
        )}
      </div>
    </div>
  );
}
