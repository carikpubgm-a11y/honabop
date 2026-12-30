"use client";
import dynamic from "next/dynamic";
import { useDeferredValue, useMemo, useState } from "react";
import { Segmented, Slider } from "@/components/ui";
import type { WardrobeSpec } from "@/lib/contracts";
import { buildWardrobe, materialCutList, planCutting } from "@/lib/engine";
import { CuttingPlan } from "@/features/maker/cutting-plan";
import { sizeText } from "@/features/maker/describe";
import { numbersByPart, partRows } from "@/features/maker/parts";
import { PartsTable } from "@/features/maker/parts-table";
import { formatMm } from "@/lib/format";
import { t } from "@/lib/i18n";
import { SELECTION } from "./logic/savings";

const WardrobeViewer = dynamic(() => import("@/features/configurator/viewer/WardrobeViewer"), { ssr: false });
const text = t.ustalar.live;

const specOf = (width: number): WardrobeSpec => ({
  width, height: 2300, depth: 600, sections: ["rail", "shelves", "drawers"], doors: true, mount: "freestanding",
});

/** A piece of the real cabinet: the maker's own table and cutting plan, fed by the engine. */
export default function Cabinet() {
  const [width, setWidth] = useState(2200);
  const [view, setView] = useState<"parts" | "plan">("parts");
  const [atEnd, setAtEnd] = useState(false);
  const settled = useDeferredValue(width);
  const { build, rows, plans, labels } = useMemo(() => {
    const spec = specOf(settled);
    const build = buildWardrobe(spec);
    const rows = partRows(build, SELECTION);
    const plans = planCutting([{ cutList: materialCutList(build, SELECTION).cutList, selection: SELECTION, spec }]);
    return { build, rows, plans, labels: numbersByPart(rows) };
  }, [settled]);

  return (
    <div className="overflow-hidden rounded-lg border border-graphite bg-paper lg:grid lg:grid-cols-[1fr_1.45fr]">
      <div className="flex flex-col bg-paper-deep">
        <WardrobeViewer
          build={build}
          selection={SELECTION}
          doorsOpen
          showDimensions
          label={text.viewer(sizeText(build.spec))}
          className="h-[21rem] grow lg:min-h-[30rem]"
        />
        <div className="border-t border-line p-5 md:p-7">
          <p className="flex items-baseline justify-between gap-4">
            <span className="font-semibold">{text.width}</span>
            <output className="display text-title">{formatMm(width)}</output>
          </p>
          <Slider label={text.width} value={width} onChange={setWidth} min={1500} max={2700} step={10} valueText={formatMm(width)} className="mt-3" />
        </div>
      </div>
      <div className="flex min-w-0 flex-col border-graphite max-lg:border-t lg:border-l">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-line px-5 py-4 md:px-7">
          <p>
            <span className="block font-semibold">{text.bar}</span>
            <span className="text-graphite-soft tabular-nums" aria-live="polite">
              {text.summary(build.parts.length, plans.reduce((sum, { nest }) => sum + nest.sheets.length, 0))}
            </span>
          </p>
          <Segmented
            label={text.views.label}
            hideLabel
            options={[{ value: "parts", label: text.views.parts }, { value: "plan", label: text.views.plan }]}
            value={view}
            onChange={(next) => {
              setView(next);
              setAtEnd(false);
            }}
          />
        </div>
        <div className="relative">
          <div
            key={view}
            tabIndex={0}
            role="group"
            aria-label={text.scroll}
            onScroll={({ currentTarget: box }) => setAtEnd(box.scrollTop + box.clientHeight > box.scrollHeight - 24)}
            className="h-[34rem] overflow-y-auto px-5 pb-8 pt-4 md:px-7 lg:h-[37rem]"
          >
          {view === "parts" ? (
            <>
              <p className="mb-4 max-w-[60ch] text-graphite-soft">{text.legend}</p>
              <PartsTable rows={rows} />
            </>
          ) : (
            <CuttingPlan plans={plans} name={text.planName} labelOf={(piece) => String(labels.get(piece.id) ?? "")} />
          )}
          </div>
          {view === "parts" ? (
            <p aria-hidden className="relative border-t border-line bg-paper px-5 py-3.5 font-semibold before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:mb-px before:h-10 before:bg-gradient-to-t before:from-paper before:to-transparent md:px-7">
              {(atEnd ? text.all : text.more)(build.parts.length)}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
