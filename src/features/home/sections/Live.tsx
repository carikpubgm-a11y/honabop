"use client";
import { useMemo, useState, type CSSProperties } from "react";
import { ButtonLink, SamplePriceTag } from "@/components/ui";
import { RoomStage } from "@/features/viewer3d/room-stage";
import type { Design, SectionKind, TierSelection, WardrobeSpec } from "@/lib/contracts";
import { buildWardrobe, quote, samplePriceList } from "@/lib/engine";
import { formatMm, formatNumber, formatSom } from "@/lib/format";
import { t } from "@/lib/i18n";
import { designPath } from "@/lib/share";
import { useWide } from "./near";
import s from "./live.module.css";

const text = t.hero.sample;
const MIN = 800;
const MAX = 2700;
const STEP = 50;
const START = 1800;
const SELECTION: TierSelection = { tier: "medium", variant: 1 };
/** From the left; a wider wardrobe gets the next one. */
const INSIDE: SectionKind[] = ["shelves", "rail", "drawers", "rail"];

const specOf = (width: number): WardrobeSpec => ({
  width,
  height: 2300,
  depth: 600,
  sections: INSIDE.slice(0, Math.ceil(width / 700)),
  doors: true,
  mount: "freestanding",
});

/** One size to move, everything else follows from the engine. */
export default function Live() {
  const [width, setWidth] = useState(START);
  const wide = useWide();
  const prices = useMemo(() => samplePriceList(), []);
  const spec = useMemo(() => specOf(width), [width]);
  const build = useMemo(() => buildWardrobe(spec), [spec]);
  const offer = quote(build, prices, SELECTION);
  const design: Design = { spec, selection: SELECTION };
  return (
    <div className="relative flex h-full flex-col">
      <div className="relative min-h-0 grow">
        <RoomStage
          build={build}
          selection={SELECTION}
          style="light"
          doors="open"
          inset={wide ? INSET.wide : INSET.phone}
          pad={PAD}
          // A finger on the picture must go on scrolling the page.
          turnable={wide}
          className="h-full"
          label={text.viewerLabel(formatMm(width))}
        />
      </div>
      <div className="bg-paper">
        <div className="page-x grid gap-x-12 gap-y-4 pb-7 pt-4 lg:grid-cols-[1.5fr_auto] lg:items-end">
          <Ruler value={width} onChange={setWidth} />
          <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4 lg:justify-end">
            <dl aria-live="polite" className="flex flex-wrap items-end gap-x-9 gap-y-3 tabular-nums">
              <Fact term={text.parts}>{text.partsCount(build.parts.length)}</Fact>
              <Fact term={text.lead}>{text.leadDays(offer.leadDays)}</Fact>
              <Fact term={text.price} note={offer.isSample ? <SamplePriceTag /> : null}>
                {formatSom(offer.total)}
              </Fact>
            </dl>
            <ButtonLink href={designPath(design)} prefetch={false} className="min-h-13 px-7 text-lg max-sm:w-full">
              {text.toDemo}
            </ButtonLink>
          </div>
        </div>
      </div>
    </div>
  );
}
const PAD = { x: 200, top: 120, bottom: 160 };
/** The heading lies on the wall above the wardrobe. */
const INSET = { wide: { top: 150, right: 0, bottom: 0, left: 0 }, phone: { top: 88, right: 0, bottom: 0, left: 0 } };

function Fact({ term, note, children }: { term: string; note?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div>
      <dt className="flex items-center gap-2 text-sm">
        {term} {note}
      </dt>
      <dd className="display mt-1.5 text-[1.9rem] md:text-[2.4rem]">{children}</dd>
    </div>
  );
}

/** A carpenter's rule: marks every 100 mm, numbers every half metre. */
function Ruler({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const share = (mm: number) => `${((mm - MIN) / (MAX - MIN)) * 100}%`;
  const marks = Array.from({ length: (MAX - MIN) / 100 + 1 }, (_, i) => MIN + i * 100);
  return (
    <div className={s.ruler} style={{ "--at": share(value) } as CSSProperties}>
      <output aria-hidden className={s.value}>
        {formatMm(value)}
      </output>
      <div aria-hidden className={s.marks}>
        {marks.map((mm) => (
          <span key={mm} data-long={mm % 500 === 0} style={{ left: share(mm) }}>
            {mm % 500 === 0 ? formatNumber(mm) : null}
          </span>
        ))}
      </div>
      <input
        type="range"
        aria-label={text.width}
        aria-valuetext={formatMm(value)}
        min={MIN}
        max={MAX}
        step={STEP}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  );
}
