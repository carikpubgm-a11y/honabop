"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, ButtonLink, DemoBanner, Message, SamplePriceTag, inputClass } from "@/components/ui";
import { ORDER_STATUSES, isWardrobe, type DataMode, type PublicOrder } from "@/lib/contracts";
import { FollowOrder } from "@/features/telegram/FollowOrder";
import { cx } from "@/lib/cx";
import { getRepository } from "@/lib/data";
import { addWorkingDays, buildFurniture } from "@/lib/engine";
import { formatDate, formatMm, formatSom, todayIso } from "@/lib/format";
import { t } from "@/lib/i18n";
import { rememberOrder } from "@/lib/projects";
import { siteUrl } from "@/lib/site";
import { weakDevice } from "./Stage";
import { Fact, Facts } from "./steps/ConfirmStep";
import WardrobeViewer from "./viewer/WardrobeViewer";

const text = t.configurator.status;
const words = t.configurator.confirm;

type Loaded = { state: "loading" | "failed" } | { state: "missing"; mode: DataMode } | { state: "ready"; order: PublicOrder; mode: DataMode };

/** What the customer keeps: the order behind its secret link. */
export function OrderStatus({ token }: { token: string }) {
  const [loaded, setLoaded] = useState<Loaded>({ state: "loading" });

  const load = useCallback(async () => {
    try {
      const repository = getRepository();
      const order = await repository.getOrderByToken(token);
      if (order) rememberOrder({ token, number: order.number });
      setLoaded(order ? { state: "ready", order, mode: repository.mode } : { state: "missing", mode: repository.mode });
    } catch {
      setLoaded({ state: "failed" });
    }
  }, [token]);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  if (loaded.state === "ready") return <Order order={loaded.order} mode={loaded.mode} />;
  return (
    <main id="main" className="mx-auto grid min-h-svh max-w-xl content-center justify-items-start gap-5 px-5 py-16">
      {loaded.state === "missing" ? (
        <>
          <h1 className="text-title">{text.notFound}</h1>
          <p className="text-graphite-soft">{loaded.mode === "demo" ? text.notFoundDemo : text.notFoundText}</p>
          <ButtonLink href="/">{t.common.toHome}</ButtonLink>
        </>
      ) : (
        <>
          <p role="status">{loaded.state === "loading" ? t.common.loading : t.configurator.loadFailed}</p>
          {loaded.state === "failed" ? <Button onClick={load}>{t.common.retry}</Button> : null}
        </>
      )}
    </main>
  );
}

/** Stored moments are UTC, people read them in Tashkent. */
const localDay = (at: string) => todayIso(new Date(at));

function Order({ order, mode }: { order: PublicOrder; mode: DataMode }) {
  const { spec, selection, quote } = order;
  const build = useMemo(() => buildFurniture(spec), [spec]);
  const [open, setOpen] = useState(false);
  const material = t.configurator.budget.variants[selection.tier][selection.variant];
  const size = [spec.width, spec.height, spec.depth].map(formatMm).join(" × ");
  const demo = mode === "demo";
  const reached = ORDER_STATUSES.indexOf(order.status);
  /** null: installed, there is nothing left to write about. */
  const next = ORDER_STATUSES[reached + 1] ?? null;
  const heading = useRef<HTMLHeadingElement>(null);

  // The order form is gone: keyboard and screen reader users continue from the order number.
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);

  return (
    <>
      {demo ? <DemoBanner /> : null}
      <main id="main" className="mx-auto grid max-w-5xl gap-x-14 gap-y-9 px-4 py-8 lg:grid-cols-2 lg:py-14">
        <header className="lg:col-span-2">
          <h1 ref={heading} tabIndex={-1} className="text-title tabular-nums outline-none">{text.title(order.number)}</h1>
          <p className="mt-3 text-graphite-soft">
            {text.maker}: <span className="font-semibold text-graphite">{order.makerName}</span>
          </p>
          {demo ? (
            <Message tone="warning" className="mt-5 grid justify-items-start gap-3">
              <p>{text.demoNote}</p>
              <ButtonLink href="/usta" tone="secondary">
                {text.demoOpen}
              </ButtonLink>
            </Message>
          ) : null}
        </header>

        <div className="grid content-start gap-9">
          <section>
            <h2 className="mb-4 text-head">{text.timeline}</h2>
            <ol>
              {ORDER_STATUSES.map((status, i) => {
                const at = order.history.find((h) => h.status === status)?.at;
                const done = i <= reached;
                const current = i === reached;
                return (
                  <li key={status} aria-current={current ? "step" : undefined} className="relative flex gap-4 pb-5 last:pb-0">
                    {i < ORDER_STATUSES.length - 1 ? (
                      <span aria-hidden className={cx("absolute left-[7px] top-4 h-full w-0.5", i < reached ? "bg-graphite" : "bg-line")} />
                    ) : null}
                    <span
                      aria-hidden
                      className={cx("relative mt-1 size-4 shrink-0 rounded-full border-2", done ? "border-graphite bg-graphite" : "border-line bg-paper")}
                    />
                    <div>
                      <p className={cx("leading-snug", current ? "text-lg font-semibold" : done ? "font-medium" : "text-graphite-soft")}>
                        {text.statuses[status].title}
                        {at ? <span className="ml-2 text-sm font-normal text-graphite-soft">{formatDate(localDay(at))}</span> : null}
                      </p>
                      {current ? <p className="mt-0.5 text-graphite-soft">{demo && status === "new" ? text.demoNew : text.statuses[status].text}</p> : null}
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
          {next ? <FollowOrder token={order.token} message={t.telegram.bot.status(order.number, next)} /> : null}
          <SaveLink token={order.token} demo={demo} />
        </div>

        <div className="grid content-start gap-6">
          <div className="grid gap-2">
            <WardrobeViewer
              build={build}
              selection={selection}
              doorsOpen={open}
              showDimensions
              lite={weakDevice()}
              label={t.configurator.viewer.label(size, "sections" in spec ? spec.sections.length : 1, material)}
              className="h-80 rounded-lg bg-clay-pale"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Not on the picture: there it would stand on the lines with the sizes. */}
              <span className="text-sm text-graphite-soft">{t.common.render}</span>
              {!isWardrobe(spec) || spec.doors ? (
                <Button tone="secondary" onClick={() => setOpen(!open)}>
                  {open ? t.configurator.viewer.closeDoors : t.configurator.viewer.openDoors}
                </Button>
              ) : null}
            </div>
          </div>
          {spec.mount === "wall-to-wall" && !order.siteMeasured ? (
            <Message tone="warning">
              {t.engine.issues.preliminary.message}.{demo ? null : ` ${t.engine.issues.preliminary.fix}.`}
            </Message>
          ) : null}
          <Facts title={text.details}>
            <Fact name={text.price} strong>
              <span className="inline-flex flex-wrap items-center justify-end gap-2">
                {formatSom(quote.total)}
                {quote.isSample ? <SamplePriceTag /> : null}
              </span>
            </Fact>
            <Fact name={text.expected}>{formatDate(addWorkingDays(localDay(order.createdAt), quote.leadDays))}</Fact>
            <Fact name={text.preferred}>{formatDate(order.customer.preferredDate)}</Fact>
            <Fact name={words.width}>{formatMm(spec.width)}</Fact>
            <Fact name={words.height}>{formatMm(spec.height)}</Fact>
            <Fact name={words.depth}>{formatMm(spec.depth)}</Fact>
            {"sections" in spec ? (
              <Fact name={words.sections}>{spec.sections.map((kind) => t.configurator.inside.kinds[kind].title).join(", ")}</Fact>
            ) : null}
            <Fact name={words.material}>
              {t.configurator.budget.tiers[selection.tier].title}: {material}
            </Fact>
          </Facts>
        </div>
      </main>
    </>
  );
}

function SaveLink({ token, demo }: { token: string; demo: boolean }) {
  const [copied, setCopied] = useState<"no" | "yes" | "failed">("no");
  const link = `${siteUrl()}/b/${token}`;
  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied("yes");
    } catch {
      setCopied("failed");
    }
  }
  return (
    <section className="rounded-lg bg-oak-pale p-4 sm:p-5">
      <h2 className="text-head">{text.saveLink}</h2>
      <p className="mt-2">{demo ? text.saveLinkDemo : text.saveLinkText}</p>
      <input readOnly aria-label={text.link} value={link} onFocus={(e) => e.target.select()} className={cx(inputClass, "mt-4 text-sm")} />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button onClick={copy}>{text.copy}</Button>
        <p role="status" className="text-sm font-medium">
          {copied === "yes" ? text.copied : copied === "failed" ? text.copyFailed : ""}
        </p>
      </div>
    </section>
  );
}
