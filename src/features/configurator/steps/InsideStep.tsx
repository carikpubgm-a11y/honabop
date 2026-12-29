"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { Button, Field, Message, inputClass } from "@/components/ui";
import { IMAGE_LIMITS, LIMITS, sectionKindSchema, type ImageRef, type SectionKind } from "@/lib/contracts";
import { getAiProvider } from "@/lib/ai";
import { cx } from "@/lib/cx";
import { formatMm } from "@/lib/format";
import { dataMode } from "@/lib/data/mode";
import { t } from "@/lib/i18n";
import type { Patch } from "../Builder";
import { Choice } from "../Choice";
import type { Draft } from "../logic/draft";
import { shrinkPhoto } from "../logic/photo";
import { resizeSections, type Plan } from "../logic/plan";
import { SectionFix } from "../SectionFix";
import { issueText } from "./SizeStep";

const text = t.configurator.inside;
const isDemo = dataMode === "demo";

interface InsideStepProps {
  draft: Draft;
  patch: Patch;
  plan: Plan;
  section: number;
  onSection: (section: number) => void;
  photos: ImageRef[];
  onPhotos: (photos: ImageRef[]) => void;
  photosStored: boolean;
}

export function InsideStep({ draft, patch, plan, section, onSection, photos, onPhotos, photosStored }: InsideStepProps) {
  const { sections } = plan.spec;
  // Only the first render decides, or clearing the text would close it.
  const [wishOpen] = useState(draft.wish !== "" || photos.length > 0);
  const { min, max } = LIMITS.sections;
  const problems = plan.errors.filter((e) => e.field === "sections" || e.section !== undefined);
  const others = plan.errors.filter((e) => !problems.includes(e));
  const warnings = plan.warnings.filter((w) => w.code !== "preliminary");
  const setCount = (count: number) => {
    patch({ sections: resizeSections(sections, count) });
    if (section >= count || count > sections.length) onSection(count - 1);
  };

  return (
    <>
      <p className="-mt-4 text-graphite-soft">{text.intro}</p>

      <div className="flex items-center justify-between gap-4">
        <h3 id="section-count" tabIndex={-1} className="text-lg outline-none">
          {text.count}
        </h3>
        <div role="group" aria-labelledby="section-count" className="flex items-center gap-1">
          <CountButton label={text.fewer} sign="minus" disabled={sections.length <= min} onClick={() => setCount(sections.length - 1)} />
          <output className="w-10 text-center text-xl font-semibold tabular-nums">{sections.length}</output>
          <CountButton label={text.more} sign="plus" disabled={sections.length >= max} onClick={() => setCount(sections.length + 1)} />
        </div>
      </div>
      {[...problems, ...others].map((e) => (
        <Message key={`${e.code}-${e.section}`} tone="error" className="-mt-3">
          <p>{issueText(e)}</p>
          {e.field === "sections" ? <SectionFix plan={plan} patch={patch} focusId="section-count" /> : null}
        </Message>
      ))}
      {warnings.map((w) => (
        <Message key={`${w.code}-${w.section}`} tone="warning" className="-mt-3">
          {issueText(w)}
        </Message>
      ))}

      <div>
        <div role="group" aria-label={text.pick} className="flex gap-1.5">
          {sections.map((kind, i) => (
            <button
              key={i}
              type="button"
              aria-pressed={i === section}
              aria-label={`${text.section(i + 1)}: ${text.kinds[kind].title}`}
              onClick={() => onSection(i)}
              className={cx(
                "grid min-h-16 min-w-0 flex-1 place-items-center content-center gap-1 rounded-md border-2 bg-white px-1 py-1.5",
                i === section ? "border-clay" : "border-line hover:border-graphite-soft",
              )}
            >
              <KindIcon kind={kind} className="h-8" />
              <span className="text-sm font-semibold">{i + 1}</span>
            </button>
          ))}
        </div>
        <fieldset className="mt-5">
          <legend className="mb-2 flex w-full flex-wrap items-baseline justify-between gap-x-3">
            <span className="text-lg font-semibold">{text.kindLegend(section + 1)}</span>
            {plan.build.sectionWidths[section] ? (
              <span className="text-sm tabular-nums text-graphite-soft">{text.innerWidth(formatMm(plan.build.sectionWidths[section]))}</span>
            ) : null}
          </legend>
          <div className="grid gap-2">
            {sectionKindSchema.options.map((kind) => (
              <Choice
                key={kind}
                name="kind"
                checked={sections[section] === kind}
                onSelect={() => patch({ sections: sections.map((k, i) => (i === section ? kind : k)) })}
              >
                <KindIcon kind={kind} className="h-10" />
                <span className="grid">
                  <span className="font-semibold leading-snug">{text.kinds[kind].title}</span>
                  <span className="text-sm leading-snug text-graphite-soft">{text.kinds[kind].text}</span>
                </span>
              </Choice>
            ))}
          </div>
        </fieldset>
      </div>

      <details className="group border-y border-line" open={wishOpen}>
        <summary className="flex min-h-13 items-center justify-between gap-3 py-2 font-semibold">
          <span>
            {text.wishTitle} <span className="font-normal text-graphite-soft">({text.wishOptional})</span>
          </span>
          <svg viewBox="0 0 16 16" aria-hidden className="size-4 shrink-0 transition-transform group-open:rotate-180">
            <path d="M2 5l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2" />
          </svg>
        </summary>
        <div className="grid gap-5 pb-5 pt-2">
          <Wish draft={draft} patch={patch} plan={plan} />
          <Photos photos={photos} onPhotos={onPhotos} stored={photosStored} />
        </div>
      </details>
    </>
  );
}

function Wish({ draft, patch, plan }: Pick<InsideStepProps, "draft" | "patch" | "plan">) {
  const [answer, setAnswer] = useState<string[]>([]);

  async function apply() {
    const result = await getAiProvider()
      .parseRequest({ text: draft.wish, current: plan.spec })
      .catch(() => null);
    const found = result?.patch ?? {};
    const lines: string[] = [];
    if (found.sections) {
      patch({ sections: found.sections });
      lines.push(text.applied(found.sections.map((kind) => text.kinds[kind].title.toLowerCase()).join(", ")));
    }
    if (found.doors === false) {
      patch({ selection: { tier: "economy", variant: 3 } });
      lines.push(text.appliedOpen);
    }
    if (found.width || found.height || found.depth) lines.push(text.sizesElsewhere);
    if (!found.sections && found.doors !== false) lines.unshift(text.notUnderstood);
    // With a wardrobe on screen the provider only asks about what it could not read.
    setAnswer([...lines, ...(lines.length > 1 || found.sections ? (result?.questions ?? []) : [])]);
  }

  return (
    <div className="grid gap-3">
      <Field label={text.wish} hint={isDemo ? text.wishHintDemo : text.wishHint}>
        {(control) => (
          <textarea
            {...control}
            rows={3}
            maxLength={1000}
            placeholder={text.wishPlaceholder}
            value={draft.wish}
            onChange={(e) => {
              setAnswer([]);
              patch({ wish: e.target.value });
            }}
            className={inputClass}
          />
        )}
      </Field>
      {draft.wish.trim() ? (
        <Button tone="secondary" onClick={apply}>
          {text.apply}
        </Button>
      ) : null}
      <div role="status">
        {answer.length > 0 ? (
          <Message tone="info" className="grid gap-1.5">
            {answer.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </Message>
        ) : null}
      </div>
    </div>
  );
}

function Photos({ photos, onPhotos, stored }: { photos: ImageRef[]; onPhotos: (photos: ImageRef[]) => void; stored: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const group = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { maxCount } = IMAGE_LIMITS;

  async function add(event: ChangeEvent<HTMLInputElement>) {
    const files = [...(event.target.files ?? [])];
    event.target.value = "";
    if (files.length === 0) return;
    const free = maxCount - photos.length;
    setBusy(true);
    setError(files.length > free ? text.photoTooMany(maxCount) : null);
    const added: ImageRef[] = [];
    for (const file of files.slice(0, free)) {
      try {
        added.push(await shrinkPhoto(file));
      } catch {
        setError(text.photoBad);
      }
    }
    onPhotos([...photos, ...added]);
    setBusy(false);
  }

  function remove(id: string) {
    onPhotos(photos.filter((p) => p.id !== id));
    group.current?.focus({ preventScroll: true });
  }

  return (
    <div ref={group} role="group" aria-label={text.photosGroup} tabIndex={-1} className="grid gap-3 outline-none">
      {photos.length > 0 ? (
        <ul className="flex flex-wrap gap-3">
          {photos.map((photo, i) => (
            <li key={photo.id} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element -- a data: URL, nothing for the image optimizer */}
              <img src={photo.url} alt={text.photoAlt(i + 1)} className="size-24 rounded-md object-cover" />
              <button
                type="button"
                aria-label={text.removePhoto(i + 1)}
                onClick={() => remove(photo.id)}
                className="absolute -right-2 -top-2 grid size-11 place-items-center"
              >
                <span className="grid size-7 place-items-center rounded-full bg-graphite text-paper">
                  <svg viewBox="0 0 16 16" aria-hidden className="size-3.5">
                    <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="2" />
                  </svg>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={add} data-testid="photo-input" />
      {photos.length < maxCount ? (
        <Button tone="secondary" disabled={busy} onClick={() => input.current?.click()} className="justify-self-start">
          {busy ? t.common.loading : text.photos}
        </Button>
      ) : null}
      <p className="text-sm text-graphite-soft">{isDemo ? text.photosHintDemo(maxCount) : text.photosHint(maxCount)}</p>
      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
      {!stored && photos.length > 0 ? <p className="text-sm text-graphite-soft">{text.photoNotStored}</p> : null}
    </div>
  );
}

function CountButton({ label, sign, ...props }: { label: string; sign: "plus" | "minus"; disabled: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} className="grid size-12 place-items-center rounded-md border border-graphite bg-white disabled:border-line disabled:text-graphite-soft/50" {...props}>
      <svg viewBox="0 0 16 16" aria-hidden className="size-4">
        <path d={sign === "plus" ? "M8 2V14M2 8H14" : "M2 8H14"} stroke="currentColor" strokeWidth="2" />
      </svg>
    </button>
  );
}

function KindIcon({ kind, className }: { kind: SectionKind; className?: string }) {
  const inside = {
    shelves: "M3 13H27M3 22H27M3 31H27",
    rail: "M3 8H27M15 8V12M15 12L8 17H22ZM8 17V31H22V17",
    drawers: "M3 12H27M3 21H27M3 30H27M12 16.5H18M12 25.5H18M12 35H18",
  }[kind];
  return (
    <svg viewBox="0 0 30 42" aria-hidden className={cx("aspect-[30/42] shrink-0", className)}>
      <rect x="2" y="2" width="26" height="38" fill="#f2e8da" stroke="#23262a" strokeWidth="2" />
      <path d={inside} fill="none" stroke="#23262a" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}
