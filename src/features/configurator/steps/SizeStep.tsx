"use client";

import { useState } from "react";
import { Message } from "@/components/ui";
import { mountSchema, type Issue } from "@/lib/contracts";
import { formatMm } from "@/lib/format";
import { dataMode } from "@/lib/data/mode";
import { t } from "@/lib/i18n";
import type { Patch } from "../Builder";
import { Choice } from "../Choice";
import type { Draft } from "../logic/draft";
import { EXAMPLE, explainSize, readingsKey, type Plan } from "../logic/plan";
import { MeasureField } from "../MeasureField";
import { MeasureGuide } from "../MeasureGuide";
import { SectionFix } from "../SectionFix";

const text = t.configurator.size;

/** In demo mode nobody comes to measure, so that promise is left out. */
export const issueText = ({ code, message, fix }: Issue) =>
  [message, code === "preliminary" && dataMode === "demo" ? null : fix].filter(Boolean).join(". ");

interface SizeStepProps {
  draft: Draft;
  patch: Patch;
  plan: Plan;
  attempted: boolean;
}

export function SizeStep({ draft, patch, plan, attempted }: SizeStepProps) {
  const issueOf = (field: Issue["field"]) => {
    const issue = plan.errors.find((e) => e.field === field);
    return issue ? issueText(issue) : undefined;
  };
  const sizesClean = plan.errors.length === 0 && plan.odd.widths === null && plan.odd.heights === null;
  const sectionProblem = plan.complete ? plan.errors.find((e) => e.field === "sections") : undefined;

  const group = (key: "widths" | "heights", kind: "width" | "height") => (
    <Triple
      kind={kind}
      values={draft[key]}
      onChange={(i, value) => patch({ [key]: draft[key].map((v, j) => (j === i ? value : v)) })}
      readings={plan.readings[key]}
      odd={plan.odd[key]}
      onKeep={() => patch({ kept: { ...draft.kept, [key]: readingsKey(plan.readings[key]) } })}
      attempted={attempted}
      issue={issueOf(kind)}
    />
  );

  return (
    <>
      <p className="-mt-4 text-graphite-soft">{text.intro}</p>
      {plan.untouched ? (
        <Message tone="warning" className="-mt-2">
          {text.sampleNote}
        </Message>
      ) : null}

      <fieldset>
        <legend className="mb-2 text-lg font-semibold">{text.mountLegend}</legend>
        <div className="grid grid-cols-2 gap-2">
          {mountSchema.options.map((mount) => (
            <Choice key={mount} name="mount" checked={draft.mount === mount} onSelect={() => patch({ mount })} className="items-start">
              <span className="grid gap-2">
                <MountPicture mount={mount} />
                <span className="font-semibold leading-tight">{text.mounts[mount].title}</span>
                <span className="text-sm leading-snug text-graphite-soft">{text.mounts[mount].text}</span>
              </span>
            </Choice>
          ))}
        </div>
      </fieldset>

      <p className="-mb-2 text-sm text-graphite-soft">{text.unitsHint}</p>
      {group("widths", "width")}
      {group("heights", "height")}

      <fieldset className="grid gap-4">
        <legend className="mb-3 text-lg font-semibold">{text.others}</legend>
        <MeasureField
          label={text.depth}
          value={draft.depth}
          onChange={(depth) => patch({ depth })}
          reading={plan.readings.depth}
          example={EXAMPLE.depth}
          hint={text.depthHint}
          attempted={attempted}
          issue={issueOf("depth")}
        />
        <MeasureField
          label={text.ceiling}
          value={draft.ceiling}
          onChange={(ceiling) => patch({ ceiling })}
          reading={plan.readings.ceiling}
          example={EXAMPLE.ceiling}
          hint={text.ceilingHint}
          attempted={attempted}
          issue={issueOf("ceiling")}
        />
      </fieldset>

      {sectionProblem ? (
        <Message tone="error">
          <p>{issueText(sectionProblem)}</p>
          <SectionFix plan={plan} patch={patch} focusId="size-result" />
        </Message>
      ) : null}
      {plan.complete && sizesClean ? (
        <section aria-live="polite" className="border-t border-line pt-5">
          <h3 id="size-result" tabIndex={-1} className="text-lg outline-none">
            {text.result}
          </h3>
          <p className="mt-2 text-xl font-semibold sm:text-2xl tabular-nums">
            {[plan.spec.width, plan.spec.height, plan.spec.depth].map(formatMm).join(" × ")}
          </p>
          <ul className="mt-2 grid gap-1 text-sm text-graphite-soft">
            {explainSize(plan).map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
          {plan.warnings
            .filter((w) => w.field === "depth" || w.code === "preliminary")
            .map((w) => (
              <Message key={`${w.code}-${w.section}`} tone="warning" className="mt-3">
                {issueText(w)}
              </Message>
            ))}
        </section>
      ) : null}
    </>
  );
}

interface TripleProps {
  kind: "width" | "height";
  values: readonly string[];
  onChange: (index: number, value: string) => void;
  readings: Plan["readings"]["widths"];
  odd: number | null;
  onKeep: () => void;
  attempted: boolean;
  issue?: string;
}

function Triple({ kind, values, onChange, readings, odd, onKeep, attempted, issue }: TripleProps) {
  const [active, setActive] = useState<number | null>(null);
  const words = kind === "width" ? text.widths : text.heights;
  // The problem comes from the smallest reading, so it is shown there.
  const known = readings.map((r) => (r.state === "ok" ? r.mm : Infinity));
  const smallest = known.indexOf(Math.min(...known));
  return (
    <fieldset>
      <legend className="sr-only">{words.title}</legend>
      <div className="mb-3 flex items-start justify-between gap-4">
        <div>
          <p aria-hidden className="text-lg font-semibold">
            {words.title}
          </p>
          <p className="mt-1 text-sm text-graphite-soft">{words.text}</p>
        </div>
        <MeasureGuide kind={kind} active={active} />
      </div>
      <div className="grid gap-2.5">
        {words.points.map((point, i) => (
          <MeasureField
            key={point}
            point={i + 1}
            label={point}
            fullLabel={text.groupLabel(words.title, point)}
            value={values[i]!}
            onChange={(value) => onChange(i, value)}
            reading={readings[i]!}
            example={EXAMPLE[kind]}
            attempted={attempted}
            onKeep={i === odd ? onKeep : undefined}
            issue={i === smallest ? issue : undefined}
            onFocusChange={(focused) => setActive(focused ? i : null)}
          />
        ))}
      </div>
    </fieldset>
  );
}

function MountPicture({ mount }: { mount: "freestanding" | "wall-to-wall" }) {
  const [x, w] = mount === "freestanding" ? [30, 40] : [14, 72];
  return (
    <svg viewBox="0 0 100 48" aria-hidden className="w-full max-w-36">
      <path d="M0 0H100V48H0Z" fill="#ebeae4" />
      {mount === "wall-to-wall" ? <path d="M0 0H14V48H0ZM86 0H100V48H86Z" fill="#c9785c" opacity="0.55" /> : null}
      <rect x={x} y="8" width={w} height="37" fill="#c79a63" stroke="#23262a" />
      <path d={`M${x + w / 3} 8V45M${x + (2 * w) / 3} 8V45`} stroke="#23262a" />
      <path d="M0 45.5H100" stroke="#23262a" />
    </svg>
  );
}
