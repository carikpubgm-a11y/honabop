"use client";

import { useState } from "react";
import type { BuildResult, TierSelection } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { formatMm } from "@/lib/format";
import { t } from "@/lib/i18n";
import WardrobeViewer from "./viewer/WardrobeViewer";

const text = t.configurator.viewer;

/** Phones and computers with little memory start in light mode; the customer can switch it. */
export const weakDevice = () =>
  ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 4 || window.matchMedia("(pointer: coarse) and (max-width: 767px)").matches;

/**
 * On a phone the wardrobe stays on top while the form scrolls under it. In a
 * low window (landscape, 200 % zoom) it would leave no room, so it scrolls away.
 * Controls keep clear of it when focused.
 */
const STICKY = "[@media(min-height:540px)_and_(max-width:1023.98px)]:sticky";
export const CLEAR_OF_STAGE =
  "[--stage:0rem] [@media(min-height:540px)_and_(max-width:1023.98px)]:[--stage:clamp(15.5rem,37svh,23rem)] [&_:is(a,button,input,select,summary,textarea)]:scroll-mb-4 [&_:is(a,button,input,select,summary,textarea)]:scroll-mt-[calc(var(--stage)+3.5rem)]";

interface StageProps {
  build: BuildResult;
  selection: TierSelection;
  doorsOpen: boolean;
  onDoorsOpen: (open: boolean) => void;
  section: number | null;
  onSection?: (section: number) => void;
  note: string | null;
  lite: boolean;
  /** The person is shown unless the customer or the current step needs the room. */
  showPerson: boolean;
  className?: string;
}

/** The wardrobe: on top on a phone, the whole left side on a desktop. */
export function Stage({ build, selection, doorsOpen, onDoorsOpen, section, onSection, note, lite, showPerson, className }: StageProps) {
  const [personChoice, setPerson] = useState<boolean | null>(null);
  const person = personChoice ?? showPerson;
  const [dimensions, setDimensions] = useState(true);
  const { width, height, depth, sections, doors } = build.spec;
  const canOpen = doors || sections.includes("drawers");
  const size = [width, height, depth].map(formatMm).join(" × ");
  const material = t.configurator.budget.variants[selection.tier][selection.variant];
  const openText = doors ? (doorsOpen ? text.closeDoors : text.openDoors) : doorsOpen ? text.closeDrawers : text.openDrawers;

  const toggle = "min-h-11 rounded-md px-3 text-sm font-semibold transition-colors";
  const off = "bg-white text-graphite hover:bg-paper";
  const on = "bg-graphite text-paper";

  return (
    <section className={cx("top-0 z-10 bg-clay-pale", STICKY, className)}>
      <div className="relative flex h-[clamp(15.5rem,37svh,23rem)] flex-col lg:sticky lg:top-0 lg:h-[calc(100svh-2.25rem)]">
        <WardrobeViewer
          build={build}
          selection={selection}
          doorsOpen={doorsOpen}
          selectedSection={section}
          onSelectSection={onSection}
          showDimensions={dimensions}
          showPerson={person}
          lite={lite}
          label={text.label(size, sections.length, material)}
          className="min-h-0 flex-1"
        />
        {note ? (
          <p role="status" className="absolute bottom-16 left-3 rounded-sm lg:bottom-auto lg:top-4 bg-graphite px-2 py-1 text-sm font-medium text-paper">
            {note}
          </p>
        ) : null}
        <div className="flex gap-1.5 px-3 pb-2 sm:justify-center lg:gap-2 lg:pb-6">
          {canOpen ? (
            <button type="button" aria-expanded={doorsOpen} onClick={() => onDoorsOpen(!doorsOpen)} className={cx(toggle, off, "grow sm:grow-0")}>
              {openText}
            </button>
          ) : null}
          <button type="button" aria-pressed={dimensions} onClick={() => setDimensions(!dimensions)} className={cx(toggle, dimensions ? on : off)}>
            {text.dimensions}
          </button>
          <button type="button" aria-pressed={person} onClick={() => setPerson(!person)} className={cx(toggle, person ? on : off)}>
            {text.person}
          </button>
        </div>
      </div>
    </section>
  );
}
