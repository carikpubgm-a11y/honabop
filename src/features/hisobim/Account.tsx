"use client";

import Link from "next/link";
import { useSyncExternalStore, useState } from "react";
import { SiteFooter, SiteHeader } from "@/components/site";
import { Button, ButtonLink, DemoBanner, Message, SamplePriceTag } from "@/components/ui";
import { TextButton } from "@/features/konstruktor/controls";
import { KIND_SLUGS, type SavedProject } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { dataMode } from "@/lib/data/mode";
import { formatDate, formatNumber, todayIso } from "@/lib/format";
import { t } from "@/lib/i18n";
import { MAX_PROJECTS, loadProjects, newProject, saveProjects } from "@/lib/projects";
import { usePrices } from "@/lib/projects/usePrices";
import { designPath } from "@/lib/share";
import { HOME_MAKER_SLUG, ORDER_PATH } from "@/lib/site";
import { Compare } from "./Compare";
import { copied, loadPieces, putBack, sizeOf, type Piece } from "./logic";
import { Orders, useOrders } from "./Orders";
import { Rooms } from "./Rooms";
import { useScreenWidth } from "./useScreenWidth";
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

/** `under`: an order opens the page, so this is the title of its second part. */
function Title({ empty, count, under = false }: { empty: boolean; count: number | null; under?: boolean }) {
  const Heading = under ? "h2" : "h1";
  return (
    <header className={cx("page-x flex flex-wrap items-end justify-between gap-x-10 gap-y-3 pb-5 lg:pb-9", empty && "lg:grid lg:grid-cols-2 lg:gap-x-16", under ? "border-t border-line pt-10 lg:pt-12" : "pt-5 lg:pt-10")}>
      <div className={cx(empty ? "contents" : "lg:min-w-0 lg:flex-1")}>
        <div>
          {under ? null : <p className="mb-1 font-semibold lg:text-lg">{text.metaTitle}</p>}
          <Heading className={under ? "text-title" : "text-poster"}>{empty ? text.emptyTitle : text.title}</Heading>
        </div>
        <div>
        <p className="mt-3 max-w-[60ch] lg:text-lg">
          {empty ? text.emptyText : <span className="max-lg:hidden">{text.scale}</span>}{" "}
          {text.device}{" "}
          <Link href="/maxfiylik" className="whitespace-nowrap font-semibold underline decoration-line decoration-2 underline-offset-4 hover:decoration-graphite">
            {text.deviceMore}
          </Link>
        </p>
        {empty ? (
          <ButtonLink href={`/konstruktor/${KIND_SLUGS.wardrobe}`} tone={under ? "secondary" : "primary"} className="mt-5 min-h-12">
            {text.startOne}
          </ButtonLink>
        ) : null}
        </div>
      </div>
      {count === null || empty ? null : (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 max-lg:w-full">
          <div className="text-graphite-soft max-lg:order-last lg:text-right">
            <p className="max-lg:hidden">{text.count(count, MAX_PROJECTS)}</p>
            <p className="lg:mt-1 max-lg:text-sm">
              {text.prices} <SamplePriceTag />
            </p>
          </div>
          <ButtonLink href={ORDER_PATH} tone="secondary">
            {text.newOne}
          </ButtonLink>
        </div>
      )}
    </header>
  );
}

function Mine() {
  const orders = useOrders();
  // Who has an order comes back to look at it.
  const ordered = orders.current !== null || orders.expected;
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

  const narrow = useScreenWidth() < 1024;
  const rename = (name: string) => keep((all) => all.map((one) => (one.id === chosen?.id ? { ...one, name, updatedAt: new Date().toISOString() } : one)));
  const panel = chosen ? (
    <Chosen
      key={chosen.id}
      piece={chosen}
      calm={ordered}
      total={priceOf(chosen.design)?.total ?? null}
      full={loadProjects().length >= MAX_PROJECTS}
      narrow={narrow}
      onRename={rename}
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
  ) : null;

  return (
    <>
      {ordered ? <Orders orders={orders} first /> : null}
      <Title empty={pieces.length === 0} count={pieces.length} under={ordered} />
      {pieces.length === 0 ? <EmptyWall /> : <div><Wall pieces={pieces} selected={chosen?.id ?? null} onSelect={setPicked} marked={marked} onMark={mark} panel={panel} priceOf={({ design }) => priceOf(design)?.total ?? null} field={chosen ? <NameField key={chosen.id} piece={chosen} onRename={rename} /> : null} />
        {/* On a phone the comparison is a screen or two below: this stays in sight until the list ends. */}
        {compared.length > 0 ? (
          <div className="page-x sticky bottom-0 z-10 flex min-h-16 items-center justify-between gap-4 bg-graphite text-paper lg:hidden">
            <p className="font-medium">{compared.length === 1 ? text.compare.one : text.compare.chosen(compared.length)}</p>
            {compared.length > 1 ? <a href="#yonma-yon" className="min-h-11 shrink-0 content-center rounded-md bg-paper px-4 font-semibold text-graphite">{text.compare.show}</a> : null}
          </div>
        ) : null}
      </div>}
      <div className="page-x">
        <div aria-live="polite">
          {compared.length === 1 ? <p className="py-3 font-medium max-lg:sr-only">{text.compare.one}</p> : compared.length > 1 ? <p className="sr-only">{text.compare.chosen(compared.length)}</p> : null}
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
      {ordered ? null : <Orders orders={orders} first={false} />}
      <Rooms />
    </>
  );
}

interface ChosenProps {
  piece: Piece;
  /** On a phone the name stands in the list above. */
  narrow: boolean;
  /** The main button of the page is somewhere else. */
  calm: boolean;
  total: number | null;
  full: boolean;
  onRename: (name: string) => void;
  onCopy: () => void;
  onSave: () => void;
  onRemove: () => void;
}

function NameField({ piece: { name, project }, large = false, onRename }: { piece: Piece; large?: boolean; onRename: (name: string) => void }) {
  if (!project) return <h2 className={cx("truncate py-1", large ? "text-head" : "text-xl")}>{name}</h2>;
  return (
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
      className={cx("w-full rounded-md border border-graphite-soft bg-white py-1.5 hover:border-graphite", large ? "display mt-1 px-3 text-head" : "px-2 font-semibold")}
    />
  );
}

/** What can be done with the piece that is picked on the wall. */
function Chosen({ piece, narrow, calm, total, full, onRename, onCopy, onSave, onRemove }: ChosenProps) {
  const { name, design, project } = piece;
  return (
    <section aria-label={name} className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4 pb-5 pt-1 lg:pb-9 lg:pt-7">
      <div className="flex flex-wrap items-end gap-x-8 gap-y-4 max-lg:w-full">
        <div className="lg:w-88 max-lg:hidden">
          <p className="flex justify-between gap-4 text-sm text-graphite-soft">
            <span>{project ? text.piece.name : text.unfinished}</span>
            {project ? <span>{text.piece.changedShort(formatDate(todayIso(new Date(project.updatedAt))))}</span> : null}
          </p>
          {narrow ? null : <NameField piece={piece} large onRename={onRename} />}
        </div>
        <p className="flex flex-wrap items-baseline gap-x-3">
          {narrow ? <span className="mb-1 basis-full text-sm text-graphite-soft">{sizeOf(design)} mm{project ? `, ${text.piece.changed(formatDate(todayIso(new Date(project.updatedAt)))).toLowerCase()}` : ""}</span> : null}
          <span className="display text-5xl lg:text-[3.375rem]" data-testid="piece-total">
            {total === null ? "..." : formatNumber(total)} <span className="text-xl">{t.common.som}</span>
          </span>
          <span className="rounded-sm outline outline-clay/40">
            <SamplePriceTag />
          </span>
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-2 max-lg:w-full lg:gap-x-3">
        <ButtonLink href={designPath(design)} tone={calm ? "light" : "primary"} className={cx("max-lg:grow max-lg:px-3", calm && "bg-graphite! text-paper! hover:bg-graphite-deep!")}>
          {text.piece.openIn}
        </ButtonLink>
        <ButtonLink href={`/xona?mebel=${encodeURIComponent(piece.id)}`} tone="secondary" className="max-lg:grow max-lg:px-3">
          {text.piece.toRoom}
        </ButtonLink>
        {project ? (
          <>
            <span className="lg:ml-5">
              <TextButton onClick={onCopy} disabled={full}>
                {text.piece.copy}
              </TextButton>
            </span>
            <span className="font-normal text-graphite-soft max-lg:ml-auto lg:ml-5">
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
