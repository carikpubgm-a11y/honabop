"use client";

import Link from "next/link";
import { useSyncExternalStore, useState } from "react";
import { SiteFooter, SiteHeader } from "@/components/site";
import { Button, ButtonLink, DemoBanner, Message, SamplePriceTag } from "@/components/ui";
import { TextButton } from "@/features/konstruktor/controls";
import type { SavedProject } from "@/lib/contracts";
import { dataMode } from "@/lib/data/mode";
import { formatDate, formatNumber, todayIso } from "@/lib/format";
import { t } from "@/lib/i18n";
import { MAX_PROJECTS, loadProjects, newProject, saveProjects } from "@/lib/projects";
import { usePrices } from "@/lib/projects/usePrices";
import { designPath } from "@/lib/share";
import { HOME_MAKER_SLUG, ORDER_PATH } from "@/lib/site";
import { Compare } from "./Compare";
import { copied, loadPieces, putBack, type Piece } from "./logic";
import { Orders } from "./Orders";
import { Rooms } from "./Rooms";
import { EmptyWall, Wall } from "./Wall";

const text = t.hisobim;
const MOST = 3;
const never = () => () => {};

/** Storage is only in the browser, so the server sends the frame of the page and the browser fills it. */
export function Account() {
  const here = useSyncExternalStore(never, () => true, () => false);
  return (
    <>
      {dataMode === "demo" ? <DemoBanner /> : null}
      <SiteHeader />
      <main id="main">{here ? <Mine /> : <Title empty={false} count={null} />}</main>
      <SiteFooter />
    </>
  );
}

function Title({ empty, count }: { empty: boolean; count: number | null }) {
  return (
    <header className="page-x flex flex-wrap items-end justify-between gap-x-10 gap-y-3 pb-5 pt-5 lg:pb-9 lg:pt-10">
      <div>
        <h1 className="text-poster">{empty ? text.emptyTitle : text.title}</h1>
        <p className="mt-3 max-w-[60ch] lg:text-lg">
          {empty ? `${text.emptyText} ` : null}
          {text.device}{" "}
          <Link href="/maxfiylik" className="whitespace-nowrap font-semibold underline decoration-line decoration-2 underline-offset-4 hover:decoration-graphite">
            {text.deviceMore}
          </Link>
        </p>
        {empty && count !== null ? (
          <ButtonLink href={ORDER_PATH} className="mt-5">
            {text.first}
          </ButtonLink>
        ) : null}
      </div>
      {count === null || empty ? null : (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <p className="text-graphite-soft">{text.count(count, MAX_PROJECTS)}</p>
          <ButtonLink href={ORDER_PATH} tone="secondary">
            {text.newOne}
          </ButtonLink>
        </div>
      )}
    </header>
  );
}

function Mine() {
  const [{ pieces, broken }, setState] = useState(loadPieces);
  const [picked, setPicked] = useState<string | null>(null);
  const [marked, setMarked] = useState<string[]>([]);
  const [gone, setGone] = useState<{ project: SavedProject; at: number } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const { priceOf, error, reload } = usePrices(
    HOME_MAKER_SLUG,
    pieces.map(({ design }) => design),
  );
  const chosen = pieces.find(({ id }) => id === picked) ?? pieces[0] ?? null;
  const compared = pieces.filter(({ id }) => marked.includes(id));

  /** Always over what is in storage now: another tab may have changed it. */
  const keep = (change: (projects: SavedProject[]) => SavedProject[]) => {
    const ok = saveProjects(change(loadProjects()));
    setFailed(ok ? null : text.failed);
    if (ok) setState(loadPieces());
    return ok;
  };
  const mark = (id: string) => {
    if (marked.includes(id)) return setMarked(marked.filter((one) => one !== id));
    if (marked.length >= MOST) return setFailed(text.compare.max);
    setFailed(null);
    setMarked([...marked, id]);
  };
  const remove = (project: SavedProject) => {
    const at = loadProjects().findIndex(({ id }) => id === project.id);
    if (!keep((all) => all.filter(({ id }) => id !== project.id))) return;
    setGone({ project, at });
    setMarked(marked.filter((id) => id !== project.id));
  };

  return (
    <>
      <Title empty={pieces.length === 0} count={pieces.length} />
      {pieces.length === 0 ? <EmptyWall /> : <Wall pieces={pieces} selected={chosen?.id ?? null} onSelect={setPicked} marked={marked} onMark={mark} />}
      <div className="page-x">
        <div aria-live="polite">
          {/* The table stands further down: this says that it is there. */}
          {compared.length > 0 ? (
            <p className="flex min-h-11 flex-wrap items-center gap-x-4 border-b border-line py-1 font-medium">
              {compared.length === 1 ? (
                text.compare.one
              ) : (
                <>
                  {text.compare.chosen(compared.length)}
                  <a href="#yonma-yon" className="min-h-11 content-center font-semibold underline decoration-line decoration-2 underline-offset-4 hover:decoration-graphite">
                    {text.compare.show} ↓
                  </a>
                </>
              )}
            </p>
          ) : null}
          {failed ? (
            <Message tone="warning" className="mt-5">
              {failed}
            </Message>
          ) : null}
          {error ? (
            <Message tone="error" className="mt-5 flex flex-wrap items-center gap-x-4">
              {error} <TextButton onClick={reload}>{t.common.retry}</TextButton>
            </Message>
          ) : null}
          {gone ? (
            <Message tone="info" className="mt-5 flex flex-wrap items-center justify-between gap-x-4 py-1.5">
              <p>{text.piece.removed(gone.project.name)}</p>
              <TextButton
                onClick={() => {
                  if (!keep((all) => putBack(all, gone.project, gone.at))) return;
                  setPicked(gone.project.id);
                  setGone(null);
                }}
              >
                {text.piece.undo}
              </TextButton>
            </Message>
          ) : null}
        </div>
        {chosen ? (
          <Chosen
            key={chosen.id}
            piece={chosen}
            total={priceOf(chosen.design)?.total ?? null}
            full={loadProjects().length >= MAX_PROJECTS}
            onRename={(name) => keep((all) => all.map((one) => (one.id === chosen.id ? { ...one, name, updatedAt: new Date().toISOString() } : one)))}
            onCopy={() => {
              const next = copied(loadProjects(), chosen.id);
              if (next && keep(() => next.projects)) setPicked(next.id);
            }}
            onSave={() => {
              const project = newProject(chosen.name, chosen.design);
              if (keep((all) => [...all, project])) setPicked(project.id);
            }}
            onRemove={() => chosen.project && remove(chosen.project)}
          />
        ) : null}
        {broken.map((project) => (
          <p key={project.id} className="flex flex-wrap items-center gap-x-4 border-t border-line py-2">
            <span>
              <span className="font-semibold">{project.name}.</span> {text.piece.broken}
            </span>
            <TextButton onClick={() => remove(project)}>{text.piece.remove}</TextButton>
          </p>
        ))}
      </div>
      {compared.length >= 2 ? <Compare pieces={compared} quotes={compared.map(({ design }) => priceOf(design))} onClear={() => setMarked([])} /> : null}
      <Orders />
      <Rooms />
    </>
  );
}

interface ChosenProps {
  piece: Piece;
  total: number | null;
  full: boolean;
  onRename: (name: string) => void;
  onCopy: () => void;
  onSave: () => void;
  onRemove: () => void;
}

/** What can be done with the piece that is picked on the wall. */
function Chosen({ piece, total, full, onRename, onCopy, onSave, onRemove }: ChosenProps) {
  const { name, design, project } = piece;
  return (
    <section aria-label={name} className="flex flex-wrap items-baseline-last justify-between gap-x-10 gap-y-4 pb-7 pt-3 lg:py-9">
      <div className="flex flex-wrap items-baseline-last gap-x-10 gap-y-2 max-lg:w-full">
        <div className="w-full lg:w-88">
          <p className="text-sm text-graphite-soft">{project ? `${text.piece.name}, ${text.piece.changed(formatDate(todayIso(new Date(project.updatedAt))))}` : text.unfinished}</p>
          {project ? (
            <input
              key={name}
              aria-label={text.piece.name}
              defaultValue={name}
              maxLength={80}
              onBlur={(event) => {
                const next = event.target.value.trim();
                if (next === "") event.target.value = name;
                else if (next !== name) onRename(next);
              }}
              onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
              className="display w-full border-b-2 border-line bg-transparent py-1 text-head hover:border-graphite focus:bg-white"
            />
          ) : (
            <h2 className="py-1 text-head">{name}</h2>
          )}
        </div>
        <p className="flex items-baseline gap-3">
          <span className="display text-5xl lg:text-[3.375rem]" data-testid="piece-total">
            {total === null ? "..." : formatNumber(total)} <span className="text-xl">{t.common.som}</span>
          </span>
          <SamplePriceTag />
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <ButtonLink href={designPath(design)}>{text.piece.open}</ButtonLink>
        <ButtonLink href={`/xona?mebel=${encodeURIComponent(piece.id)}`} tone="secondary">
          {text.piece.toRoom}
        </ButtonLink>
        {project ? (
          <>
            <TextButton onClick={onCopy} disabled={full}>
              {text.piece.copy}
            </TextButton>
            <span className="font-normal text-graphite-soft lg:ml-3">
              <TextButton onClick={onRemove}>{text.piece.remove}</TextButton>
            </span>
          </>
        ) : (
          <Button tone="quiet" onClick={onSave} disabled={full} className="px-0">
            {text.piece.save}
          </Button>
        )}
      </div>
      {full ? <p className="text-sm text-graphite-soft lg:col-span-2">{text.full(MAX_PROJECTS)}</p> : null}
    </section>
  );
}
