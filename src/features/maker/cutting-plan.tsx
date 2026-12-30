import { useId } from "react";
import { MATERIALS, type MaterialCutPlan, type NestPlacement, type Sheet } from "@/lib/contracts";
import { formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";
import { pairText } from "./parts";
import { MaterialName } from "./pieces";

const text = t.maker.plan;

/** Room around the sheet for its dimension lines, in mm of the drawing. */
const MARGIN = 120;
/** Onest with tabular numbers, the bold cut included. */
const CHAR_WIDTH = 0.68;

interface CuttingPlanProps {
  plans: MaterialCutPlan[];
  /** Printed on every sheet, loose papers get mixed up in a workshop. */
  name: string;
  /** Number from the parts table, with the order number when several are cut together. */
  labelOf: (piece: NestPlacement) => string;
}

export function CuttingPlan({ plans, name, labelOf }: CuttingPlanProps) {
  const sheet = plans[0]?.nest.sheet;
  return (
    <div className="grid gap-10 print:block">
      {sheet ? <p className="max-w-3xl text-graphite-soft print:mb-4 print:text-black">{text.note(sheet.trim, sheet.kerf)}</p> : null}
      <p className="-mt-7 text-graphite-soft md:hidden print:hidden">{text.scroll}</p>
      {plans.map(({ material, nest }) => (
        <div key={material}>
          <h3 className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-lg print:break-after-avoid">
            <MaterialName material={material} />
            <span className="font-normal text-graphite-soft tabular-nums print:text-black">
              {text.sheets(nest.sheets.length)}, {text.waste(Math.round(nest.waste * 100))}
            </span>
          </h3>
          {nest.unplaced.length ? <p className="mt-2 font-medium text-danger">{text.unplaced}</p> : null}
          <div className="mt-3 grid gap-8 print:block">
            {nest.sheets.map(({ placements }, index) => (
              <figure key={index} className="min-w-0 print:mb-3 print:break-inside-avoid">
                <figcaption className="mb-1 flex flex-wrap justify-between gap-x-4 tabular-nums">
                  <span className="font-semibold">
                    <span className="hidden print:inline">
                      {name}. {t.engine.materials[material]}.{" "}
                    </span>
                    {text.sheet(index + 1, nest.sheets.length)}
                  </span>
                  <span>{text.waste(sheetWaste(nest.sheet, placements))}</span>
                </figcaption>
                {/* Scrolls inside itself on a phone, so the numbers stay readable. */}
                <div tabIndex={0} className="overflow-x-auto print:overflow-visible" role="group" aria-label={text.sheet(index + 1, nest.sheets.length)}>
                  <SheetDrawing
                    sheet={nest.sheet}
                    placements={placements}
                    grain={MATERIALS[material].grain}
                    labelOf={labelOf}
                    title={text.sheetLabel(t.engine.materials[material], index + 1, placements.length)}
                  />
                </div>
              </figure>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function sheetWaste({ length, width }: Sheet, placements: NestPlacement[]): number {
  const used = placements.reduce((sum, { w, h }) => sum + w * h, 0);
  return Math.round((1 - used / (length * width)) * 100);
}

interface SheetDrawingProps {
  sheet: Sheet;
  placements: NestPlacement[];
  grain: boolean;
  labelOf: (piece: NestPlacement) => string;
  title: string;
}

function SheetDrawing({ sheet: { length, width, trim }, placements, grain, labelOf, title }: SheetDrawingProps) {
  const pattern = useId();
  return (
    <svg
      role="img"
      aria-label={title}
      viewBox={`${-MARGIN} ${-MARGIN} ${length + MARGIN + 10} ${width + MARGIN + 10}`}
      className="block w-full min-w-[720px] tabular-nums print:mx-auto print:w-[88%] print:min-w-0"
      fontFamily="inherit"
    >
      <defs>
        <pattern id={pattern} width="40" height="40" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="40" stroke="#9a9a94" strokeWidth="4" />
        </pattern>
      </defs>
      <rect width={length} height={width} fill="#fff" />
      <rect width={length} height={width} fill={`url(#${pattern})`} stroke="#23262a" strokeWidth="8" />
      <rect
        x={trim}
        y={trim}
        width={length - 2 * trim}
        height={width - 2 * trim}
        fill="none"
        stroke="#23262a"
        strokeWidth="2"
        strokeDasharray="16 12"
      />
      <g className="fill-measure stroke-measure print:fill-black print:stroke-black" fontSize="58">
        <SideSize from={[0, -35]} to={[length, -35]} />
        <text x={length / 2} y={-55} textAnchor="middle" stroke="none">
          {formatNumber(length)}
        </text>
        <SideSize from={[-35, 0]} to={[-35, width]} />
        <text transform={`translate(-55 ${width / 2}) rotate(-90)`} textAnchor="middle" stroke="none">
          {formatNumber(width)}
        </text>
      </g>
      {grain ? (
        <g fill="#23262a" stroke="#23262a">
          <text x={0} y={-60} fontSize="50" stroke="none">
            {text.grain}
          </text>
          <Arrow x={620} y={-77} length={260} />
        </g>
      ) : null}
      {placements.map((piece) => (
        <Piece key={piece.id} piece={piece} label={labelOf(piece)} grain={grain} />
      ))}
    </svg>
  );
}

function SideSize({ from: [x1, y1], to: [x2, y2] }: { from: [number, number]; to: [number, number] }) {
  const tick = (x: number, y: number) => <line x1={x - 14} y1={y + 14} x2={x + 14} y2={y - 14} strokeWidth="6" />;
  return (
    <>
      <line x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth="4" />
      {tick(x1, y1)}
      {tick(x2, y2)}
    </>
  );
}

/** Double-headed, along the sheet length. */
function Arrow({ x, y, length }: { x: number; y: number; length: number }) {
  return (
    <path
      d={`M${x} ${y}h${length}M${x + 24} ${y - 16}L${x} ${y}l24 16M${x + length - 24} ${y - 16}l24 16l-24 16`}
      fill="none"
      strokeWidth="5"
    />
  );
}

/** The text runs along the longer side and shrinks until it fits. */
function Piece({ piece: { x, y, w, h, a, b }, label, grain }: { piece: NestPlacement; label: string; grain: boolean }) {
  const upright = h > w;
  const along = (upright ? h : w) - 24;
  const across = Math.min(w, h) - 12;
  const size = pairText(a, b);
  const fit = (chars: number, wanted: number, height: number) => Math.min(wanted, along / (chars * CHAR_WIDTH), height * 0.8);
  const twoLines = across >= 170;
  const oneLine = fit(label.length + size.length + 2, 60, across);
  const number = fit(label.length, 110, across * 0.55);
  const below = fit(size.length, 62, across * 0.36);
  const showArrow = grain && w >= 300 && h >= 330;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill="#fff" stroke="#23262a" strokeWidth="5" />
      <g transform={`translate(${x + w / 2} ${y + h / 2})${upright ? " rotate(-90)" : ""}`} textAnchor="middle" fill="#23262a">
        {twoLines ? (
          <>
            <text fontSize={number} fontWeight="700" y={number * 0.1}>
              {label}
            </text>
            <text fontSize={below} y={number * 0.1 + below * 1.15}>
              {size}
            </text>
          </>
        ) : (
          <text fontSize={oneLine} y={oneLine * 0.35}>
            <tspan fontWeight="700">{label}</tspan>
            {"\u00A0\u00A0"}
            {size}
          </text>
        )}
      </g>
      {showArrow ? (
        <g stroke="#23262a">
          <Arrow x={x + 30} y={y + h - 34} length={Math.min(200, w - 60)} />
        </g>
      ) : null}
    </g>
  );
}
