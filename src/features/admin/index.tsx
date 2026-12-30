"use client";

import { notFound } from "next/navigation";
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { Button, ButtonLink, Message, SamplePriceTag } from "@/components/ui";
import { findRender } from "@/content/renders";
import { samples } from "@/content/samples";
import { kindOf, type DemoRequest, type MakerSummary } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { supabase } from "@/lib/data/supabase";
import { getWorkshop } from "@/lib/data/workshop";
import { buildFurniture, quote, samplePriceList } from "@/lib/engine";
import { formatDate, formatNumber, formatSom, todayIso } from "@/lib/format";
import { t } from "@/lib/i18n";
import { formatPhone } from "@/features/maker/describe";
import { Furniture } from "@/features/maker/picture";
import { FIRST_SITE, Preview } from "@/features/maker/site";
import { useAction, useData } from "@/features/maker/use-data";

const text = t.admin;
const STATUSES = ["new", "called", "closed"] as const;
type Tab = "requests" | "makers" | "samples";

/** The database is asked, not the browser. Signed out or somebody else: the page does not exist. */
async function isOwner(): Promise<boolean> {
  const client = await supabase();
  const { data: session } = await client.auth.getSession();
  if (!session.session) return false;
  const { data, error } = await client.rpc("is_site_owner");
  return !error && data === true;
}

const load = async (check: boolean) => {
  if (check && !(await isOwner())) return "nobody" as const;
  const workshop = getWorkshop();
  const [makers, requests] = await Promise.all([workshop.listMakers(), workshop.listDemoRequests()]);
  return { makers, requests };
};

export function AdminPage({ check }: { check: boolean }) {
  const { data, error, reload } = useData(useCallback(() => load(check), [check]));
  const [tab, setTab] = useState<Tab>("requests");
  if (data === "nobody") notFound();
  if (!data) return <main id="main" className="px-4 py-10 lg:px-10">{error ? <Message tone="error">{error}</Message> : <p role="status">{t.common.loading}</p>}</main>;
  const waiting = data.requests.filter(({ status }) => status === "new").length;
  const tabs: { key: Tab; label: string; count: number }[] = [
    { key: "requests", label: text.requests, count: data.requests.length },
    { key: "makers", label: text.makers, count: data.makers.length },
    { key: "samples", label: text.samples, count: samples.length },
  ];
  return (
    <main id="main" className="px-4 pb-16 pt-6 sm:px-8 lg:px-10 lg:pt-10">
      <h1 className="text-[clamp(2.25rem,11.5vw,3.25rem)] lg:text-poster">{text.title}</h1>
      <p className="mt-3 max-w-2xl text-graphite-soft lg:text-lg">
        {text.open(waiting)} {text.privacy}
      </p>
      {check ? null : <Message tone="warning" className="mt-5 max-w-3xl">{text.demoText}</Message>}
      <div role="group" aria-label={text.tabs} className="mt-8 grid grid-cols-3 border-y border-graphite">
        {tabs.map(({ key, label, count }) => (
          <button
            key={key}
            type="button"
            aria-pressed={tab === key}
            onClick={() => setTab(key)}
            className={cx("flex min-h-16 min-w-0 flex-col-reverse border-r border-line px-3 py-3 text-left last:border-r-0 sm:px-5", tab === key ? "bg-graphite font-semibold text-paper" : "hover:bg-paper-deep")}
          >
            {label} <span className="display text-[1.75rem]">{count}</span>
          </button>
        ))}
      </div>
      <div className="mt-8">
        {tab === "requests" ? <Requests list={data.requests} reload={reload} /> : tab === "makers" ? <Makers list={data.makers} /> : <Samples />}
      </div>
    </main>
  );
}

const Empty = ({ children }: { children: ReactNode }) => <p className="max-w-xl text-lg">{children}</p>;

function Requests({ list, reload }: { list: DemoRequest[]; reload: () => Promise<void> }) {
  const { busy, error, run } = useAction();
  if (!list.length) return (
    <div className="max-w-2xl">
      <h2 className="text-head">{text.noRequests}</h2>
      <p className="mt-2 text-lg text-graphite-soft">{text.noRequestsText}</p>
      <ButtonLink tone="secondary" className="mt-5 min-h-12" href="/ustalar#demo">{text.toForm}</ButtonLink>
    </div>
  );
  // Whoever waits comes first, the newest on top.
  const sorted = [...list].sort((a, b) => STATUSES.indexOf(a.status) - STATUSES.indexOf(b.status) || b.createdAt.localeCompare(a.createdAt));
  const set = (id: string, status: DemoRequest["status"]) =>
    void run(async () => {
      try {
        await getWorkshop().setDemoRequestStatus(id, status);
      } finally {
        await reload();
      }
    });
  return (
    <>
      {error ? <Message tone="error" className="mb-5">{error}</Message> : null}
      <ul className="border-b border-line">
        {sorted.map(({ id, name, phone, city, note, createdAt, status }) => (
          <li key={id} className={cx("grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-3 border-t py-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center", status === "new" ? "border-t-3 border-graphite" : "border-line")}>
            <div className="min-w-0">
              <h2 className="break-words text-[1.75rem]">{name}</h2>
              <p className="mt-1 flex flex-wrap items-center gap-x-4 text-graphite-soft">
                <a href={`tel:${phone}`} className="inline-flex min-h-11 items-center text-lg font-semibold tabular-nums text-graphite underline underline-offset-4">
                  {formatPhone(phone)}
                </a>
                {[city, formatDate(todayIso(new Date(createdAt)))].filter(Boolean).join(", ")}
              </p>
              {note ? <p className="mt-1 max-w-3xl whitespace-pre-line break-words">{note}</p> : null}
            </div>
            <div role="group" aria-label={`${text.setStatus}: ${name}`} className="flex flex-wrap items-center gap-1.5">
              {STATUSES.map((value) => (
                <button key={value} type="button" disabled={busy} aria-pressed={status === value} onClick={() => status !== value && set(id, value)} className={cx("min-h-12 rounded-md px-4 font-medium", status === value ? "bg-graphite text-paper" : "bg-paper-deep hover:bg-line")}>
                  {text.statuses[value]}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Every maker as their customers meet them: the name on their own colour, with their furniture. */
function Makers({ list }: { list: MakerSummary[] }) {
  const [all, setAll] = useState(false);
  if (!list.length) return <Empty>{text.noMakers}</Empty>;
  const shown = all ? list : list.slice(0, SHOWN);
  return (
    <>
      <ul className="grid gap-x-8 gap-y-9 sm:grid-cols-2 xl:grid-cols-3">
        {shown.map((maker) => (
          <MakerCard key={maker.id} maker={maker} />
        ))}
      </ul>
      {list.length > shown.length ? <Button tone="secondary" className="mt-8 min-h-12" onClick={() => setAll(true)}>{t.maker.board.showAll(list.length - shown.length)}</Button> : null}
    </>
  );
}

/** Each card asks for one shop. */
const SHOWN = 12;

function MakerCard({ maker: { slug, name, city, createdAt } }: { maker: MakerSummary }) {
  const { data } = useData(useCallback(async () => ({ site: await getWorkshop().getSite(slug) }), [slug]));
  const facts = [city, createdAt ? `${text.since.toLowerCase()} ${formatDate(todayIso(new Date(createdAt)))} ${createdAt.slice(0, 4)}` : text.sampleMaker, data && !data.site ? text.noShop : ""];
  return (
    <li className="flex min-w-0 flex-col">
      <Preview compact site={data?.site ?? { ...FIRST_SITE, headline: "" }} maker={{ name, slug }} />
      <p className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4">
        <span className="text-graphite-soft">{facts.filter(Boolean).join(", ")}</span>
        <a href={`/m/${slug}`} className="inline-flex min-h-11 items-center break-all font-semibold underline underline-offset-4">
          /m/{slug}
        </a>
      </p>
    </li>
  );
}

function Samples() {
  const list = useMemo(
    () =>
      samples.map((sample) => {
        const build = buildFurniture(sample.spec);
        return { ...sample, build, total: build.ok ? quote(build, samplePriceList(), sample.selection).total : null, rendered: Boolean(findRender(`namuna-${sample.slug}`)) };
      }),
    [],
  );
  return (
    <>
      <p className="flex max-w-3xl flex-wrap items-center gap-x-3 gap-y-1 text-graphite-soft">
        {text.samplesText} <SamplePriceTag />
      </p>
      <ul className="mt-6 grid grid-cols-2 gap-x-5 gap-y-9 sm:grid-cols-3 lg:grid-cols-5">
        {list.map(({ slug, title, spec, selection, build, total, rendered }) => (
          <li key={slug} className="flex flex-col">
            <span className="flex grow items-end border-b-3 border-graphite">
              <Furniture small spec={spec} selection={selection} scale={Math.min(0.05, 150 / spec.width)} />
            </span>
            <h2 className="mt-2 font-sans text-base font-semibold leading-tight tracking-normal">{title}</h2>
            <p className="mt-1 text-[15px] leading-snug text-graphite-soft">
              {t.engine.kinds[kindOf(spec)]}, {formatNumber(spec.width)} × {formatNumber(spec.height)}
              <br />
              {total === null ? <b className="font-medium text-danger">{text.broken}</b> : `${text.parts(build.parts.length)}, ${formatSom(total)}`}
              <br />
              {rendered ? text.rendered : text.drawn}
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}
