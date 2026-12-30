"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cx } from "@/lib/cx";
import { t } from "@/lib/i18n";
import { useNear } from "./near";
import s from "./drawing.module.css";

const text = t.hero.makers.list;
/** Made by scripts/home-drawing.ts from the engine; a test compares the two. */
export const DRAWING_FILE = "/hero/chizma.svg";

/** The colour of a chosen row goes beyond its words, so that they keep their column. */
const BEYOND = "before:absolute before:-top-px before:bottom-0 before:w-3.5 before:bg-clay-pale";

/** Rows shown at first. */
const SHORT = 6;

/** On a phone the doors stand under the carcass, both at the same scale. A door chosen in the list takes the place of the carcass. */
const NEAR = { carcass: "73 5 112 126", doors: "-10 32 112 126", strip: "-10 55 112 81" };
/** Everything of the doors ends left of this line of the drawing. */
const FRONT_END = 84;

interface Row {
  no: number;
  name: string;
  size: string;
  qty: number;
}

/** A number chosen in the list is coloured in the drawing. */
export function DrawingView({ rows, alt, children }: { rows: Row[]; alt: string; children?: ReactNode }) {
  const place = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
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
  useEffect(() => {
    const drawing = place.current?.querySelector<SVGSVGElement>("div svg");
    if (!drawing || !strip.current) return;
    const fronts = [...drawing.querySelectorAll<SVGGraphicsElement>('[data-part^="door"], [data-place^="hinge"], [data-place^="handle"]')].filter((item) => {
      const { x, width } = item.getBBox();
      return x + width / 2 < FRONT_END;
    });
    const numbers = new Set(fronts.map(({ dataset }) => dataset.no));
    fronts.push(...[...drawing.querySelectorAll<SVGGraphicsElement>(".bubble")].filter(({ dataset }) => numbers.has(dataset.no)));
    const copy = drawing.cloneNode(false) as SVGSVGElement;
    copy.setAttribute("viewBox", NEAR.strip);
    for (const item of fronts) {
      copy.append(item.cloneNode(true));
      item.toggleAttribute("data-front", true);
    }
    strip.current.replaceChildren(copy);
  }, [svg]);
  useEffect(() => {
    const drawing = place.current?.querySelector("div svg");
    if (!drawing) return;
    const whole = /viewBox="([^"]*)"/.exec(svg)![1]!;
    const small = window.matchMedia("(max-width: 767px)");
    const aim = () => {
      const view = drawing.querySelector(`[data-front][data-no="${picked}"]`) ? "doors" : "carcass";
      place.current!.dataset.view = view;
      drawing.setAttribute("viewBox", small.matches ? NEAR[view] : whole);
    };
    aim();
    small.addEventListener("change", aim);
    return () => small.removeEventListener("change", aim);
  }, [picked, svg]);

  return (
    <div className="mt-8 grid gap-x-10 gap-y-8 lg:grid-cols-[1.4fr_1fr] lg:grid-rows-[auto_1fr] lg:items-start">
      {/* On a phone the drawing leaves together with the list, before the cutting plan. */}
      <div className="lg:contents">
        <div ref={place} role="img" aria-label={alt} data-picking={picked !== null} className={cx(s.paper, "mm-paper bg-paper text-graphite max-lg:-mx-5 lg:sticky lg:top-20 lg:row-span-2")}>
          {svg ? <div dangerouslySetInnerHTML={{ __html: svg }} /> : null}
          <noscript>
            {/* eslint-disable-next-line @next/next/no-img-element -- a drawing, nothing to optimise */}
            <img src={DRAWING_FILE} alt="" width={186} height={153} />
          </noscript>
        </div>
        <div ref={strip} aria-hidden className={cx(s.strip, "mm-paper -mx-5 bg-paper text-graphite md:hidden noscript:hidden")} />
        <div className="max-lg:mt-8">
          <table className="w-full border-collapse text-left tabular-nums">
            <caption className="mb-3 text-left noscript:hidden">{text.pick}</caption>
            <thead>
              <tr className="border-b-2 border-paper text-sm">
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
                  className={cx("border-b border-paper/25", !all && i >= SHORT && "[@media(scripting:enabled)]:hidden", picked === row.no && "bg-clay-pale text-graphite")}
                >
                  <td className={cx("relative pr-3", picked === row.no && BEYOND, "before:right-full")}>
                    <button
                      type="button"
                      aria-pressed={picked === row.no}
                      aria-label={`${row.no}, ${row.name}`}
                      onClick={() => setPicked(row.no)}
                      onFocus={() => setPicked(row.no)}
                      onBlur={() => setPicked(null)}
                      className="display min-h-11 min-w-11 text-left text-xl focus-visible:outline-paper lg:min-h-9"
                    >
                      {row.no}
                    </button>
                  </td>
                  <td className="pr-3 leading-tight">{row.name}</td>
                  <td className="whitespace-nowrap pr-3 text-right">{row.size}</td>
                  <td className={cx("relative text-right", picked === row.no && BEYOND, "before:left-full")}>{row.qty}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {all ? null : (
            <button type="button" onClick={() => setAll(true)} className="mt-3 min-h-11 font-semibold underline underline-offset-4 focus-visible:outline-paper noscript:hidden">
              {text.more(rows.length)}
            </button>
          )}
          </div>
      </div>
      {children}
    </div>
  );
}
