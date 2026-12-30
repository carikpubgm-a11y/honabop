"use client";

import { useState, type ReactNode } from "react";
import { Button, inputClass, Message, SamplePriceTag, Sheet } from "@/components/ui";
import { topOf } from "@/features/viewer3d/room-shape";
import { selectionKey, useQuotes } from "@/features/configurator/logic/quotes";
import { kindOf, type Design } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";
import { designPath } from "@/lib/share";
import { buildOf } from "./logic/edit";
import { MAX_PROJECTS, newProject, sameDesign, usable } from "./logic/store";
import { insideText, lookName } from "./logic/words";
import { Mini } from "./panels";
import type { DesignState } from "./useDesign";

const text = t.konstruktor.variants;

interface VariantsSheetProps {
  open: boolean;
  onClose: () => void;
  design: DesignState;
  slug: string;
}

/** What is on the page now and what was saved, side by side on the same scale. */
export function VariantsSheet({ open, onClose, design, slug }: VariantsSheetProps) {
  const [failed, setFailed] = useState(false);
  const now: Design = { spec: design.spec, selection: design.selection };
  const mine = design.projects.flatMap((project) => {
    const work = usable(project, kindOf(now.spec));
    return work ? [{ project, work }] : [];
  });
  const full = design.projects.length >= MAX_PROJECTS;
  const known = mine.some(({ work }) => sameDesign(work, now));
  const tallest = Math.max(...[now, ...mine.map(({ work }) => work)].map(({ spec }) => topOf(buildOf(spec))));
  const current = useTotal(slug, now, open);

  const save = () => {
    const names = new Set(design.projects.map((project) => project.name));
    let n = 1;
    while (names.has(text.name(n))) n++;
    setFailed(!design.keep([...design.projects, newProject(text.name(n), now)]));
  };
  return (
    <Sheet open={open} onClose={onClose} title={text.title} size="full">
      <div className="px-5 pb-10">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pb-5">
          <p className="max-w-xl grow text-graphite-soft">{full ? text.full(MAX_PROJECTS) : text.intro}</p>
          <Button tone="secondary" onClick={save} disabled={full || known}>
            {known ? text.known : text.save}
          </Button>
        </div>
        {failed ? (
          <Message tone="error" className="mb-4">
            {text.failed}
          </Message>
        ) : null}
        <ul className="grid auto-cols-[minmax(10rem,1fr)] grid-flow-col gap-4 overflow-x-auto overscroll-x-contain pb-4 lg:auto-cols-[minmax(17rem,1fr)] lg:gap-8">
          <VariantCard slug={slug} open={open} work={now} tallest={tallest} title={<p className="min-h-11 content-center border-b border-line font-semibold">{text.now}</p>} />
          {mine.map(({ project, work }) => (
            <VariantCard
              key={project.id}
              slug={slug}
              open={open}
              work={work}
              tallest={tallest}
              compared={{ work: now, total: current }}
              title={
                <input
                  aria-label={text.rename(project.name)}
                  defaultValue={project.name}
                  maxLength={80}
                  onBlur={(event) => {
                    const name = event.target.value.trim();
                    if (name === "") event.target.value = project.name;
                    else if (name !== project.name)
                      design.keep(design.projects.map((p) => (p.id === project.id ? { ...p, name, updatedAt: new Date().toISOString() } : p)));
                  }}
                  className="min-h-11 w-full border-b border-line bg-transparent font-semibold hover:border-graphite focus:bg-white"
                />
              }
            >
              <Button
                tone="secondary"
                className="w-full"
                onClick={() => {
                  design.open(work);
                  onClose();
                }}
              >
                {text.open}
              </Button>
              <Button tone="quiet" className="w-full" aria-label={`${project.name}: ${text.remove}`} onClick={() => design.keep(design.projects.filter((p) => p.id !== project.id))}>
                {text.remove}
              </Button>
            </VariantCard>
          ))}
          {mine.length === 0 ? <li className="self-center text-graphite-soft">{text.empty}</li> : null}
        </ul>
      </div>
    </Sheet>
  );
}

function useTotal(slug: string, { spec, selection }: Design, open: boolean) {
  const { quotes } = useQuotes(slug, open ? spec : null);
  return quotes?.[selectionKey(selection)] ?? null;
}

interface VariantCardProps {
  slug: string;
  open: boolean;
  work: Design;
  /** Tallest of all, so that the pictures keep one scale. */
  tallest: number;
  title: ReactNode;
  compared?: { work: Design; total: ReturnType<typeof useTotal> };
  children?: ReactNode;
}

function VariantCard({ slug, open, work, tallest, title, compared, children }: VariantCardProps) {
  const quote = useTotal(slug, work, open);
  const { spec, selection } = work;
  const rows: { name: string; value: string; before?: string }[] = [
    { name: text.size, value: sizeText(work), before: compared && sizeText(compared.work) },
    { name: text.inside, value: insideText(spec), before: compared && insideText(compared.work.spec) },
    { name: text.material, value: lookName(spec, selection), before: compared && lookName(compared.work.spec, compared.work.selection) },
    {
      name: text.days,
      value: quote ? t.konstruktor.price.days(quote.leadDays) : "",
      before: compared?.total && quote ? t.konstruktor.price.days(compared.total.leadDays) : undefined,
    },
  ];
  const difference = compared?.total && quote ? quote.total - compared.total.total : 0;
  return (
    <li className="grid content-start gap-3">
      {title}
      <div className="h-52 rounded-md bg-paper-deep p-4 lg:h-72">
        <div className="relative h-full">
          {/* Out of the flow: a drawing without a fixed height grows to its own ratio. */}
          <div className="absolute inset-x-0 bottom-0" style={{ height: `${(topOf(buildOf(spec)) / tallest) * 100}%` }}>
            <Mini spec={spec} selection={selection} className="absolute inset-0 h-full w-full" />
          </div>
        </div>
      </div>
      <div className="min-h-20 lg:min-h-0">
        <p className="display text-3xl lg:text-4xl">
          {quote ? formatNumber(quote.total) : t.konstruktor.price.loading} {quote ? <span className="text-lg">{t.common.som}</span> : null}
        </p>
        <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm">
          <SamplePriceTag />
          {difference === 0 ? null : <span className="tabular-nums">{(difference > 0 ? text.dearer : text.cheaper)(formatNumber(Math.abs(difference)))}</span>}
        </p>
      </div>
      <dl className="divide-y divide-line border-y border-line text-sm">
        {rows.map((row) => (
          <div key={row.name} className="min-h-16 py-2 lg:flex lg:min-h-0 lg:justify-between lg:gap-4">
            <dt className="text-graphite-soft">{row.name}</dt>
            <dd className={cx("tabular-nums", row.before !== undefined && row.before !== row.value && "font-semibold")}>{row.value}</dd>
          </div>
        ))}
      </dl>
      {children}
    </li>
  );
}
const sizeText = ({ spec }: Design) => `${[spec.width, spec.height, spec.depth].map(formatNumber).join(" × ")} mm`;

export function ShareSheet({ open, onClose, work, maker }: { open: boolean; onClose: () => void; work: Design; maker: string | null }) {
  const words = t.konstruktor.share;
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  // Drawn only after a tap, so there is always a window.
  const link = open ? `${window.location.origin}${designPath(work)}${maker ? `&usta=${maker}` : ""}` : "";
  const close = () => {
    setState("idle");
    onClose();
  };
  return (
    <Sheet open={open} onClose={close} title={words.title}>
      <div className="grid gap-5 px-5 pb-8">
        <Mini spec={work.spec} selection={work.selection} className="h-48 w-full rounded-md bg-paper-deep p-4 max-lg:h-32" />
        <p>{words.text}</p>
        <label className="grid gap-1.5 font-semibold">
          {words.link}
          <input readOnly value={link} onFocus={(event) => event.target.select()} className={cx(inputClass, "font-normal")} />
        </label>
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() =>
              void navigator.clipboard.writeText(link).then(
                () => setState("copied"),
                () => setState("failed"),
              )
            }
          >
            {state === "copied" ? words.copied : words.copy}
          </Button>
          {open && "share" in navigator ? (
            <Button tone="secondary" onClick={() => void navigator.share({ url: link }).catch(() => {})}>
              {words.send}
            </Button>
          ) : null}
        </div>
        <p role="status" className="text-sm">
          {state === "failed" ? words.failed : ""}
        </p>
      </div>
    </Sheet>
  );
}
