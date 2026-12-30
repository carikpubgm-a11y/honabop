"use client";
import { useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ButtonLink, RenderImage, SamplePriceTag } from "@/components/ui";
import { RoomStage, type StageHandle } from "@/features/viewer3d/room-stage";
import { LIMITS, type Design, type SectionKind, type WardrobeSpec } from "@/lib/contracts";
import { buildWardrobe, quote, samplePriceList } from "@/lib/engine";
import { formatMm, formatNumber, formatSom } from "@/lib/format";
import { t } from "@/lib/i18n";
import { designPath } from "@/lib/share";
import { cx } from "@/lib/cx";
import { boards } from "./boards";
import { SizeOver } from "./SizeOver";
import { useWide } from "./near";
import s from "./live.module.css";

const text = t.hero.sample;
const MIN = 800;
const MAX = LIMITS.width.max;
const STEP = 20;
const START = 1800;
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

/** One size to move and one surface to choose, everything else follows from the engine. */
export default function Live({ heading }: { heading: ReactNode }) {
  const [width, setWidth] = useState(START);
  const [board, setBoard] = useState(boards.find(({ id }) => id === "mdf-film-matte")!);
  const { selection } = board;
  const stage = useRef<StageHandle | null>(null);
  const wide = useWide();
  const prices = useMemo(() => samplePriceList(), []);
  const spec = useMemo(() => specOf(width), [width]);
  const build = useMemo(() => buildWardrobe(spec), [spec]);
  const offer = quote(build, prices, selection);
  const design: Design = { spec, selection };
  return (
    <div>
      <div className={cx("relative", s.stage)}>
        <RoomStage
          build={build}
          selection={selection}
          style="light"
          doors="open"
          pad={PAD}
          // A finger on the picture must go on scrolling the page.
          turnable={wide}
          className="h-full"
          handleRef={stage}
          label={text.viewerLabel(formatMm(width))}
        >
          <SizeOver stage={stage} width={width} height={spec.height} depth={spec.depth} />
        </RoomStage>
        <p className="pointer-events-none absolute bottom-2 right-2 rounded-sm bg-graphite-deep/70 px-2 py-0.5 text-sm text-paper">{t.common.render}</p>
      </div>
      <div className="bg-paper-deep">
        <div className="page-x flex flex-col gap-y-4 pb-16 pt-7 md:pb-20">
          <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
            {heading}
            <dl aria-live="polite" className="flex flex-wrap items-end gap-x-9 gap-y-3 tabular-nums">
              <Fact term={text.parts}>{text.partsCount(build.parts.length)}</Fact>
              <Fact term={text.lead}>{text.leadDays(offer.leadDays)}</Fact>
              <Fact term={text.price} note={offer.isSample ? <SamplePriceTag /> : null}>
                {formatSom(offer.total)}
              </Fact>
            </dl>
          </div>
          <div className="grid items-end gap-x-12 gap-y-4 lg:grid-cols-[1fr_auto]">
            <Ruler value={width} onChange={setWidth} />
            <ButtonLink href={designPath(design)} prefetch={false} className="min-h-13 px-7 text-lg max-sm:w-full lg:mb-2">
              {t.hero.adapt}
            </ButtonLink>
          </div>
          <fieldset className="mt-4">
            <legend className="mb-3 flex items-baseline gap-3 text-lg font-semibold">
              {text.surface} <span className="text-sm font-normal">{t.common.render}</span>
            </legend>
            <div className="grid grid-cols-3 gap-x-3 gap-y-5 lg:grid-cols-6 lg:gap-x-5">
              {boards.map((item) => (
                <label key={item.id} className="group cursor-pointer">
                  <input type="radio" name="yuza" className="peer sr-only" checked={item === board} onChange={() => setBoard(item)} />
                  <span className="relative block aspect-square overflow-hidden rounded-sm outline-offset-3 outline-measure peer-checked:outline-3 peer-focus-visible:outline-3 lg:aspect-[4/3]">
                    <RenderImage id={`material-${item.id}`} alt="" sizes="(max-width: 1023px) 32vw, 16vw" cover className={s.board} />
                  </span>
                  <span className="mt-2 block font-semibold leading-tight group-hover:underline">{item.name}</span>
                  <span className="mt-0.5 block text-sm">{t.configurator.budget.tiers[item.selection.tier].title}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      </div>
    </div>
  );
}
const PAD = { x: 200, top: 260, bottom: 130 };

function Fact({ term, note, children }: { term: string; note?: ReactNode; children: ReactNode }) {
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
  const marks = Array.from({ length: Math.floor((MAX - MIN) / 100) + 1 }, (_, i) => MIN + i * 100);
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
