"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Segmented, Slider } from "@/components/ui";
import { Swatch } from "@/features/materiallar/Swatch";
import { FlatFront } from "@/features/viewer3d/room-flat";
import { topOf } from "@/features/viewer3d/room-shape";
import { selectionKey, type Quotes } from "@/features/configurator/logic/quotes";
import {
  LIMITS, VARIANTS, isWardrobe, mountSchema, sectionKindSchema, tierSchema,
  type FurnitureBuild, type FurnitureSpec, type MaterialId, type TierSelection, type WardrobeSpec,
} from "@/lib/contracts";
import { PAGES } from "@/lib/site-map";
import { cx } from "@/lib/cx";
import { addWorkingDays, specForSelection } from "@/lib/engine";
import { formatDate, formatNumber, formatSom, todayIso } from "@/lib/format";
import { t } from "@/lib/i18n";
import { HelpLink, NumberInput, SmallButton, Stepper, TextButton } from "./controls";
import { addShelf, attempt, buildOf, evenShelves, evenWidths, insideOf, reachOf, removeSection, removeShelf, setDrawers, setSectionKind, splitSection, type Axis, type Outcome } from "./logic/edit";
import { limitsOf } from "./logic/bays";
import { readMm, readSize } from "./logic/number";
import { isLeast, leastOf } from "./logic/least";
import { insideText, shortLook, surfacesOf, variantsOf } from "./logic/words";
import { tagOf } from "./Overlay";
import type { DesignState } from "./useDesign";

const text = t.konstruktor;
const names = t.configurator.budget;
const AXES: Axis[] = ["width", "height", "depth"];

const sizeInput = (design: DesignState, axis: Axis) => ({
  label: `${text.size[axis]}, mm`,
  value: design.spec[axis],
  read: (raw: string) => readSize(raw, limitsOf(design.spec)[axis]),
  onChange: (value: number) => design.move({ type: "size", axis }, value),
  onStep: (value: number) => design.move({ type: "size", axis }, value, `size:${axis}`),
  onSettle: design.settle,
});

export function SizeHeader({ design }: { design: DesignState }) {
  const limits = limitsOf(design.spec);
  return (
    <div role="group" aria-label={text.size.legend} className="flex flex-wrap items-end gap-x-1 min-[380px]:gap-x-1.5 lg:gap-x-2">
      {AXES.map((axis, i) => (
        <div key={axis} className="flex items-end gap-1 min-[380px]:gap-1.5 lg:gap-2">
          {i > 0 ? (
            <span aria-hidden className="display pb-2 text-3xl text-graphite-soft">
              ×
            </span>
          ) : null}
          <span className="block">
            <span aria-hidden className="block text-sm text-graphite-soft">
              {text.size[axis]}
            </span>
            <NumberInput {...sizeInput(design, axis)} className={cx("text-[2rem] min-[380px]:text-4xl lg:text-6xl", limits[axis].max < 1000 ? "w-[3ch]" : "w-[4.4ch]")} />
            {i === AXES.length - 1 ? (
              <span aria-hidden className="ml-1 text-sm text-graphite-soft">
                mm
              </span>
            ) : null}
          </span>
        </div>
      ))}
      <HelpLink href={PAGES.measure.href} className="ml-auto max-w-22 text-sm leading-tight lg:-mb-3 lg:ml-0 lg:max-w-none lg:basis-full lg:text-base">
        {text.size.how}
      </HelpLink>
    </div>
  );
}

/** On a small tile only the sawn boards are shown large. A mirror and glass are told by what is seen in them. */
const NEAR: Partial<Record<MaterialId, string>> = { mirror: "", "glass-alu": "" };

/** The material as it is made: its picture, with a strip of what the body is made of when that is something else. */
function Surface({ spec, selection }: { spec: FurnitureSpec; selection: TierSelection }) {
  const { front, body } = useMemo(() => surfacesOf(spec, selection), [spec, selection]);
  return (
    // The word for rendered pictures stands once under the group: three times it would hide them.
    <span className="flex aspect-[5/3] [@media(max-height:700px)_and_(orientation:portrait)]:aspect-[7/2] w-full lg:aspect-[3/2] gap-0.5 overflow-hidden rounded-md [&_figcaption]:sr-only">
      <Swatch id={front} sizes="180px" className={cx("min-w-0 flex-1", NEAR[front] ?? "[&_img]:origin-[52%_88%] [&_img]:scale-[1.55] [@media(max-height:700px)_and_(orientation:portrait)]:[&_img]:origin-[72%_60%]! [@media(max-height:700px)_and_(orientation:portrait)]:[&_img]:scale-[2.6]!")} />
      {body ? <Swatch id={body} sizes="180px" className="w-1/4! shrink-0 [&_img]:origin-[60%_0%] [&_img]:object-[20%_0%]! [&_img]:scale-[2]" /> : null}
    </span>
  );
}

/** The front from the same parts as the big picture. */
export function Mini({ spec, selection, doors, className }: { spec: FurnitureSpec; selection: TierSelection; doors?: "closed" | "off"; className?: string }) {
  const build = useMemo(() => buildOf(specForSelection(spec, selection)), [spec, selection]);
  return (
    <svg aria-hidden viewBox={`-10 ${spec.height - topOf(build) - 10} ${spec.width + 20} ${topOf(build) + 20}`} className={className}>
      <FlatFront build={build} selection={selection} doors={doors} />
    </svg>
  );
}

const million = (sum: number) => (sum / 1e6).toFixed(1).replace(".", ",");

interface LookPanelProps {
  design: DesignState;
  quotes: Quotes | null;
  leadDays: number | null;
  onInside: () => void;
}

export function LookPanel({ design, quotes, leadDays, onInside }: LookPanelProps) {
  const { spec, selection, select } = design;
  const { tier } = selection;
  // Two colours need two kinds of sheets, so a small piece may cost less all in wood. That looks like a mistake unless it is said.
  const twoSheets = !isWardrobe(spec) && tier === "economy" && quotes !== null && quotes[selectionKey({ tier, variant: 3 })]!.total < quotes[selectionKey({ tier, variant: 2 })]!.total;
  const [plain, mirror] = [quotes?.[selectionKey({ tier: "medium", variant: 1 })], quotes?.[selectionKey({ tier: "medium", variant: 3 })]];
  const mirrorSaves = quotes && plain && mirror && VARIANTS.medium[3].door === "mirror" && mirror.total < plain.total && (tier === "medium" || (tier === "economy" && !isLeast(quotes, tier)));
  return (
    <div className="grid gap-4">
      <fieldset className="min-w-0">
        <legend className="display text-head max-lg:sr-only">{text.look.material}</legend>
        <div role="radiogroup" aria-label={text.look.tier} className="grid grid-cols-3 border-b border-line lg:mt-3">
          {tierSchema.options.map((option) => (
            <label
              key={option}
              className={cx(
                "-mb-px cursor-pointer border-b-[3px] pb-2 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-measure",
                option === tier ? "border-graphite" : "border-transparent text-graphite-soft hover:text-graphite",
              )}
            >
              <input type="radio" name="tier" className="sr-only" checked={option === tier} onChange={() => select({ ...selection, tier: option })} />
              <span className="block font-semibold">{names.tiers[option].title}</span>
              <span className="block min-h-5 text-sm tabular-nums">{quotes ? text.look.from(million(leastOf(quotes, option))) : null}</span>
            </label>
          ))}
        </div>
        <div role="radiogroup" aria-label={text.look.material} className="mt-3 [@media(max-height:700px)_and_(orientation:portrait)]:mt-2 grid grid-cols-3 gap-3 min-[380px]:gap-4 lg:mt-4">
          {variantsOf(spec, selection).map((variant) => {
            const on = variant === selection.variant;
            const price = quotes?.[selectionKey({ tier, variant })]?.total;
            // Not another material but another build, so it stands apart and shows itself.
            const bare = isWardrobe(spec) && VARIANTS[tier][variant].door === null;
            return (
              <label key={variant} className={cx("grid cursor-pointer grid-cols-[minmax(0,1fr)] content-start gap-2", bare && "relative before:absolute before:-left-1.5 min-[380px]:before:-left-2 before:inset-y-0 before:w-px before:bg-line", "has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-4 has-[:focus-visible]:outline-measure")}>
                <input type="radio" name="variant" className="sr-only" checked={on} onChange={() => select({ tier, variant })} />
                <span className={cx("block rounded-md", on && "outline-3 outline-offset-2 outline-graphite")}>
                  {bare ? (
                    <span className="grid aspect-[5/3] [@media(max-height:700px)_and_(orientation:portrait)]:aspect-[7/2] [@media(max-height:700px)_and_(orientation:portrait)]:p-0.5 place-items-center rounded-md bg-paper-deep p-2 lg:aspect-[3/2]">
                      <Mini spec={spec} selection={{ tier, variant }} className="h-full w-full" />
                    </span>
                  ) : (
                    <Surface spec={spec} selection={{ tier, variant }} />
                  )}
                </span>
                <span className={cx("text-[13px] leading-snug min-[380px]:text-sm max-[379px]:tracking-[-0.035em]", on && "font-semibold")}>
                  {bare ? text.look.open : shortLook(spec, { tier, variant })}
                  <span className="block min-h-5 font-normal tabular-nums whitespace-nowrap text-graphite-soft max-[379px]:text-xs max-[379px]:leading-5">{price === undefined ? null : formatSom(price)}</span>
                  {bare ? <span className="block font-normal text-graphite-soft">{text.look.noDoors}</span> : null}
                </span>
              </label>
            );
          })}
        </div>
        <p className="mt-1 flex flex-wrap items-center justify-between gap-x-4 text-sm text-graphite-soft">
          {text.look.render}
          <HelpLink href={PAGES.materials.href} className="text-graphite">
            {text.look.compare}
          </HelpLink>
        </p>
      </fieldset>
      <p className="text-sm text-graphite-soft">
        {tier === "economy" ? text.look.economy(quotes !== null && isLeast(quotes, tier)) : names.tiers[tier].why} {twoSheets ? `${text.look.sheets} ` : null}
        {mirrorSaves ? `${text.look.mirror} ` : null}
        {text.look.delivery}
      </p>
      <div className="flex items-center gap-4 border-t border-line pt-3">
        <Mini spec={spec} selection={selection} doors="off" className="h-24 w-24 shrink-0 lg:hidden" />
        <div className="relative grow text-sm">
          <dl className="grid gap-1">
            <Row name={text.look.inside}>{insideText(spec).toLowerCase()}</Row>
            <Row name={text.look.parts}>{text.look.pieces(buildOf(specForSelection(spec, selection)).parts.length)}</Row>
            {leadDays === null ? null : <Row name={text.look.ready}>{text.look.by(formatDate(addWorkingDays(todayIso(), leadDays)))}</Row>}
          </dl>
          <div className="lg:absolute lg:-bottom-3 lg:right-0">
            <TextButton onClick={onInside}>{text.look.change}</TextButton>
          </div>
        </div>
      </div>
    </div>
  );
}

const Row = ({ name, children }: { name: string; children: ReactNode }) => (
  <div className="flex gap-2">
    <dt className="shrink-0 text-graphite-soft">{name}</dt>
    <dd className="font-medium">{children}</dd>
  </div>
);

interface InsidePanelProps {
  design: DesignState;
  section: number;
  shelf: number | null;
  onPick: (section: number, shelf: number | null) => void;
}

export function InsidePanel({ design, section, shelf, onPick }: InsidePanelProps) {
  const { spec, move, settle } = design;
  const inside = insideOf(spec);
  if (!isWardrobe(spec) || !inside) return null;
  const edit = (change: (old: WardrobeSpec) => Outcome) => design.edit((old) => (isWardrobe(old) ? change(old) : { spec: old, reason: null }));
  const kind = spec.sections[section]!;
  const shelves = inside.shelves[section]!;
  const count = spec.sections.length;
  return (
    <div className="grid gap-5 lg:gap-6">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h2 className="text-head">{text.inside.section(section + 1)}</h2>
        <span className="flex gap-1.5 text-sm font-semibold">
          <SmallButton disabled={count >= LIMITS.sections.max} onClick={() => edit((old) => splitSection(old, section))}>
            {text.inside.split}
          </SmallButton>
          <SmallButton
            disabled={count <= LIMITS.sections.min}
            onClick={() => {
              edit((old) => removeSection(old, section));
              onPick(Math.max(0, section - 1), null);
            }}
          >
            {text.inside.remove}
          </SmallButton>
        </span>
      </div>

      {count > 1 ? (
        <Segmented
          label={text.inside.pick}
          hideLabel
          options={spec.sections.map((_, i) => ({ value: i, label: i + 1 }))}
          value={section}
          onChange={(next) => onPick(next, null)}
          className="[&>div]:grid [&>div]:grid-flow-col [&>div]:auto-cols-fr"
        />
      ) : null}
      <Segmented
        label={text.inside.kind(section + 1)}
        options={sectionKindSchema.options.map((value) => ({ value, label: text.inside.kinds[value] }))}
        value={kind}
        onChange={(next) => {
          edit((old) => setSectionKind(old, section, next));
          onPick(section, null);
        }}
        className="[&>div]:grid [&>div]:grid-cols-3"
      />

      {count > 1 ? (
        <div className="flex items-center justify-between gap-3">
          <span className="font-semibold">{text.inside.width}</span>
          <Stepper
            label={`${text.inside.width}, mm`}
            value={inside.widths[section]!}
            read={readMm}
            onChange={(value) => move({ type: "section", section }, value)}
            onStep={(value) => move({ type: "section", section }, value, tagOf({ type: "section", section }))}
            onSettle={settle}
          />
        </div>
      ) : null}
      {kind === "drawers" ? (
        <div className="flex items-center justify-between gap-3">
          <span className="font-semibold">{text.inside.drawers}</span>
          <Stepper
            label={text.inside.drawers}
            step={1}
            value={inside.drawers[section]!}
            read={readMm}
            onChange={(value) => edit((old) => setDrawers(old, section, value))}
            onStep={(value) => edit((old) => setDrawers(old, section, value))}
            onSettle={settle}
          />
        </div>
      ) : null}

      <section aria-label={text.inside.shelves(shelves.length)}>
        <div className="flex items-baseline justify-between gap-3 border-b border-line pb-2">
          <span className="font-semibold">{text.inside.shelves(shelves.length)}</span>
          {shelves.length > 0 ? <span className="text-sm text-graphite-soft">{text.inside.from}</span> : null}
        </div>
        {/* The top shelf first, as in the picture. */}
        {shelves
          .map((value, i) => ({ value, i }))
          .reverse()
          .map(({ value, i }) => {
            const target = { type: "shelf", section, shelf: i } as const;
            return (
              <div key={i} className={cx("flex items-center justify-between gap-1 border-b border-line py-1.5", i === shelf && "bg-paper-deep")}>
                <span className="flex items-center">
                  <button
                    type="button"
                    aria-label={text.inside.removeShelf(i + 1)}
                    onClick={() => {
                      edit((old) => removeShelf(old, section, i));
                      onPick(section, null);
                    }}
                    className="grid size-11 place-items-center rounded-md text-xl text-graphite-soft hover:bg-line hover:text-graphite"
                  >
                    ×
                  </button>
                  {text.inside.shelf(i + 1)}
                </span>
                <Stepper
                  size="md"
                  label={`${text.inside.shelf(i + 1)}, mm`}
                  value={value}
                  read={readMm}
                  onChange={(next) => move(target, next)}
                  onStep={(next) => move(target, next, tagOf(target))}
                  onSettle={settle}
                  onFocus={() => onPick(section, i)}
                />
              </div>
            );
          })}
        <div className="mt-2 flex flex-wrap gap-x-5">
          <TextButton onClick={() => edit((old) => addShelf(old, section))}>{text.inside.addShelf}</TextButton>
          {spec.interior?.shelves?.[section] ? <TextButton onClick={() => edit((old) => evenShelves(old, section))}>{text.inside.even}</TextButton> : null}
          {spec.interior?.widths ? <TextButton onClick={() => edit(evenWidths)}>{text.inside.evenWidths}</TextButton> : null}
        </div>
      </section>
      <p className="text-sm text-graphite-soft">
        {text.inside.hint} <span className="max-lg:hidden">{text.inside.keys}</span>
      </p>
    </div>
  );
}

const reaches = (spec: FurnitureSpec) => {
  const limits = limitsOf(spec);
  return { width: reachOf(spec, "width", limits.width), height: reachOf(spec, "height", limits.height), depth: reachOf(spec, "depth", limits.depth) };
};

/** What can be reached with the inside as it is. It is counted when the hand rests, so that the slider does not change under a finger. */
function useReach(spec: FurnitureSpec) {
  const [reach, setReach] = useState(() => reaches(spec));
  const first = useRef(spec);
  useEffect(() => {
    if (first.current === spec) return;
    const timer = setTimeout(() => setReach(reaches(spec)), 250);
    return () => clearTimeout(timer);
  }, [spec]);
  return Object.fromEntries(AXES.map((axis) => [axis, { min: Math.min(reach[axis].min, spec[axis]), max: Math.max(reach[axis].max, spec[axis]) }])) as typeof reach;
}

export function SizesPanel({ design, build, why }: { design: DesignState; build: FurnitureBuild; why: string | null }) {
  const { spec, edit, move, settle } = design;
  const limits = useReach(spec);
  const stopped = AXES.find((axis) => axis === design.reason?.field) ?? "width";
  return (
    <div className="grid lg:gap-7">
      {AXES.map((axis) => (
        <div key={axis}>
          <div className="flex items-end justify-between">
            <span aria-hidden>
              <span className="block font-semibold">{text.size[axis]}</span>
              <span className="text-sm text-graphite-soft">{text.size.range(formatNumber(limits[axis].min), formatNumber(limits[axis].max))}</span>
            </span>
            <span className="flex items-end gap-1.5">
              <NumberInput {...sizeInput(design, axis)} className="w-[4.4ch] text-right text-4xl lg:text-6xl" />
              <span aria-hidden className="pb-1 text-sm text-graphite-soft">
                mm
              </span>
            </span>
          </div>
          <div onPointerUp={settle} onKeyUp={settle}>
            <Slider
              label={text.size[axis]}
              min={limits[axis].min}
              max={limits[axis].max}
              step={10}
              value={spec[axis]}
              valueText={`${formatNumber(spec[axis])} mm`}
              onChange={(value) => move({ type: "size", axis }, value, `size:${axis}`)}
            />
          </div>
          {/* Under its own slider: only what is below the hand moves. */}
          {why && axis === stopped ? (
            <p role="status" className="mt-2 rounded-md bg-clay-pale px-4 py-3 text-sm font-medium">
              {why}
            </p>
          ) : null}
        </div>
      ))}
      <HelpLink href={PAGES.measure.href} className="justify-self-start">
        {text.size.how}
      </HelpLink>
      <Segmented
        label={text.size.mount}
        options={mountSchema.options.map((value) => ({ value, label: text.size.mounts[value] }))}
        value={spec.mount}
        onChange={(mount) => edit((old) => attempt(old, { ...old, mount }))}
        className="max-lg:my-3 [&>div]:grid [&>div]:grid-cols-2 [&_label]:px-2"
      />
      <p className="border-t border-line pt-3 text-graphite-soft">{text.size.parts(build.parts.length)}</p>
    </div>
  );
}
