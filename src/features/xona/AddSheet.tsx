"use client";

import { useMemo, type ReactNode } from "react";
import { Sheet } from "@/components/ui";
import { Mini } from "@/features/konstruktor/panels";
import { FURNITURE_KINDS, type Design } from "@/lib/contracts";
import { defaultSpec, readyKinds } from "@/lib/engine";
import { t } from "@/lib/i18n";
import { designOf, loadProjects, loadWork, sameDesign } from "@/lib/projects";
import { builtOf } from "./logic/geometry";
import { sizeText } from "./panels";

const text = t.xona.add;
const { kinds } = t.konstruktor;
export const KINDS = FURNITURE_KINDS.filter((kind) => readyKinds.includes(kind));
/** The same start as in the constructor. */
export const startOf = (kind: (typeof KINDS)[number]): Design => ({ spec: defaultSpec(kind), selection: { tier: "economy", variant: 2 } });

export type Pick = (name: string, design: Design) => void;

/** What the customer has made already comes first, then the plain kinds. */
export function AddSheet({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: Pick }) {
  return (
    <Sheet open={open} onClose={onClose} title={text.title}>
      <Choices onPick={onPick} />
    </Sheet>
  );
}

function Choices({ onPick }: { onPick: Pick }) {
  const { mine, unfinished } = useMemo(() => {
    const saved = loadProjects().filter((project) => builtOf(project).ok);
    const works = KINDS.flatMap((kind) => {
      const { work } = loadWork(kind);
      return work && !sameDesign(work, startOf(kind)) && !saved.some((project) => sameDesign(project, work)) ? [{ id: kind, name: kinds[kind], ...work }] : [];
    });
    return { mine: saved, unfinished: works };
  }, []);
  const rows = (list: { id: string; name: string; spec: Design["spec"]; selection: Design["selection"] }[]) => (
    <ul>
      {list.map((one) => (
        <li key={one.id} className="border-t border-line">
          <button type="button" onClick={() => onPick(one.name, designOf(one))} className="flex min-h-20 w-full items-center gap-5 py-2.5 text-left hover:bg-paper-deep">
            <Mini spec={one.spec} selection={one.selection} className="h-16 w-24 shrink-0" />
            <span className="min-w-0">
              <span className="display block truncate py-0.5 text-[1.75rem]">{one.name}</span>
              <span className="block text-sm tabular-nums text-graphite-soft">{sizeText(one)}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
  const group = (title: string, more: string | null, list: ReactNode) => (
    <section className="pb-6">
      <h2 className="text-lg font-semibold tracking-normal [font-family:var(--font-sans)]">{title}</h2>
      {more ? <p className="text-sm text-graphite-soft">{more}</p> : null}
      <div className="mt-2">{list}</div>
    </section>
  );
  return (
    <div className="px-5 pb-8">
      {mine.length > 0 ? group(text.mine, null, rows(mine)) : null}
      {unfinished.length > 0 ? group(text.unfinished, null, rows(unfinished)) : null}
      {group(text.fresh, text.freshText, rows(KINDS.map((kind) => ({ id: kind, name: kinds[kind], ...startOf(kind) }))))}
    </div>
  );
}
