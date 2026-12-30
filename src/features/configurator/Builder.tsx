"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Button, Message, SamplePriceTag } from "@/components/ui";
import { DataError, VARIANTS, type ImageRef, type PublicMaker } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { getRepository } from "@/lib/data";
import { newId } from "@/lib/data/random";
import { buildWardrobe, specForSelection } from "@/lib/engine";
import { formatSom } from "@/lib/format";
import { t } from "@/lib/i18n";
import { rememberOrder } from "@/lib/projects";
import { DEMO_MAKER_SLUG } from "@/lib/site";
import { checkCustomer } from "./logic/customer";
import { parseDraft, parseLastOrder, parsePhotos, readStore, writeStore, type Draft, type LastOrder } from "./logic/draft";
import { orderKey } from "./logic/order-key";
import { makePlan } from "./logic/plan";
import { selectionKey, useQuotes } from "./logic/quotes";
import { CLEAR_OF_STAGE, Stage, weakDevice } from "./Stage";
import { BudgetStep } from "./steps/BudgetStep";
import { ConfirmStep } from "./steps/ConfirmStep";
import { InsideStep } from "./steps/InsideStep";
import { OrderStep } from "./steps/OrderStep";
import { SizeStep } from "./steps/SizeStep";

const text = t.configurator;
const LAST = text.steps.names.length - 1;
/** Budget, confirmation and order need the maker's prices. */
const PRICED_FROM = 2;
/** A change in any of these makes an earlier "I checked the sizes" worthless. */
const SPEC_KEYS: (keyof Draft)[] = ["mount", "widths", "heights", "depth", "ceiling", "sections", "selection"];

export type Patch = (change: Partial<Draft>) => void;

interface BuilderProps {
  slug: string;
  /** null until it has loaded: only the order needs it. */
  maker: PublicMaker | null;
  /** The open sample on a real server: nobody would receive the order. */
  sampleOnly: boolean;
}

/** The first step is server-rendered with an empty draft; what the customer typed earlier is put back right after. */
export function Builder({ slug, maker, sampleOnly }: BuilderProps) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(() => parseDraft(null));
  const [photos, setPhotos] = useState<ImageRef[]>([]);
  const [lastOrder, setLastOrder] = useState<LastOrder | null>(null);
  const [restored, setRestored] = useState(false);
  const [weak, setWeak] = useState(true);
  const [stored, setStored] = useState({ draft: true, photos: true });
  const [doorsOpen, setDoorsOpen] = useState(false);
  const [section, setSection] = useState(0);
  const [attempted, setAttempted] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  /** The total the customer agreed to, when the maker has changed it since. */
  const [agreed, setAgreed] = useState<number | null>(null);
  const inFlight = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const form = useRef<HTMLFormElement>(null);

  // Before the next paint, but after React has matched the server's HTML.
  useLayoutEffect(() => {
    queueMicrotask(() => {
      const raw = readStore("draft", slug);
      if (raw !== null) {
        const saved = parseDraft(raw);
        setDraft(saved);
        setDoorsOpen(saved.step === 1);
      }
      setPhotos(parsePhotos(readStore("photos", slug)));
      const sent = parseLastOrder(readStore("last-order", slug));
      setLastOrder(sent);
      // Coming back from the order, the browser would scroll to where its button was, past the link to it.
      if (raw === null && sent) requestAnimationFrame(() => window.scrollTo({ top: 0 }));
      setWeak(weakDevice());
      setRestored(true);
    });
  }, [slug]);

  const { selection } = draft;
  const lite = draft.lite ?? weak;
  const plan = useMemo(
    () => makePlan({ widths: draft.widths, heights: draft.heights, depth: draft.depth, ceiling: draft.ceiling, mount: draft.mount, sections: draft.sections, kept: draft.kept }),
    [draft.widths, draft.heights, draft.depth, draft.ceiling, draft.mount, draft.sections, draft.kept],
  );
  const valid = plan.errors.length === 0 && plan.build.ok;
  const [lastValid, setLastValid] = useState(plan);
  if (valid && lastValid !== plan) setLastValid(plan);

  const shown = valid ? plan : lastValid;
  const sizeErrors =
    plan.odd.widths !== null ||
    plan.odd.heights !== null ||
    plan.errors.some((e) => e.section === undefined && e.field !== "sections" && e.field !== "doors");
  /** What each step needs before the next one. An untouched example may be looked through, but not ordered. */
  const passable = [
    !sizeErrors && (plan.complete || plan.untouched),
    valid,
    valid,
    valid && plan.complete && draft.confirmed && !sampleOnly,
  ];
  const firstBlocked = passable.indexOf(false);
  const reachable = firstBlocked === -1 ? LAST : firstBlocked;
  // Back button, saved draft, step buttons: nothing shows a step past the first unfinished one.
  const step = Math.min(draft.step, reachable);
  if (draft.step > reachable) {
    setDraft({ ...draft, step: reachable });
    setDoorsOpen(reachable === 1);
  }

  const { quotes, last, error: quotesError, reload } = useQuotes(slug, step >= PRICED_FROM && valid ? plan.spec : null);
  const build = useMemo(
    () => (VARIANTS[selection.tier][selection.variant].door === null ? buildWardrobe(specForSelection(shown.spec, selection)) : shown.build),
    [shown, selection],
  );
  const quote = quotes?.[selectionKey(selection)] ?? null;
  const leadDays = last?.[selectionKey(selection)]?.leadDays ?? null;
  const customer = checkCustomer(draft, leadDays ?? 0);

  const patch: Patch = (change) =>
    setDraft((old) => ({ ...old, ...(SPEC_KEYS.some((key) => key in change) ? { confirmed: false } : null), ...change }));

  // Written at once, not after a pause: a phone may close the page at any moment.
  // After a successful order the draft is gone for good.
  useEffect(() => {
    if (!restored || inFlight.current) return;
    const ok = writeStore("draft", slug, draft);
    queueMicrotask(() => setStored((s) => (s.draft === ok ? s : { ...s, draft: ok })));
  }, [slug, draft, restored]);
  useEffect(() => {
    if (!restored || inFlight.current) return;
    const ok = writeStore("photos", slug, photos.length > 0 ? photos : null);
    queueMicrotask(() => setStored((s) => (s.photos === ok ? s : { ...s, photos: ok })));
  }, [slug, photos, restored]);

  // The phone's back button walks through the steps instead of leaving the page.
  // Next.js keeps its own data in history.state, so it is extended, not replaced.
  const show = (next: number) => {
    setDraft((old) => ({ ...old, step: next }));
    setDoorsOpen(next === 1);
    setAttempted(false);
    setSendError(null);
    setAgreed(null);
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0 });
      heading.current?.focus({ preventScroll: true });
    });
  };
  const goTo = (next: number) => {
    window.history.replaceState({ ...window.history.state, step, draft: draft.id }, "");
    window.history.pushState({ ...window.history.state, step: next, draft: draft.id }, "");
    show(next);
  };
  useEffect(() => {
    const back = (event: PopStateEvent) => {
      const target = event.state as { step?: unknown; draft?: unknown } | null;
      if (typeof target?.step !== "number") return;
      // Steps of an order that is already sent lead to the start of a new one.
      show(target.draft === draft.id ? Math.min(LAST, Math.max(0, target.step)) : 0);
    };
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, [draft.id]);

  const canLeave = step === 0 ? plan.complete && !sizeErrors : step === LAST ? customer.value !== null : passable[step]!;

  const refuse = () => {
    setAttempted(true);
    requestAnimationFrame(() => {
      const first = form.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid="true"]') ?? form.current?.querySelector<HTMLElement>('[role="alert"]');
      if (first?.matches("input, select, textarea")) first.focus();
      else first?.scrollIntoView({ block: "center" });
    });
  };

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!canLeave) return refuse();
    if (step < LAST) return goTo(step + 1);
    // The ref also stops the second of two taps that arrive before a render.
    if (inFlight.current || customer.value === null || quote === null) return;
    inFlight.current = true;
    setSending(true);
    setSendError(null);
    setAgreed(null);
    const content = {
      makerSlug: slug,
      room: plan.room,
      spec: specForSelection(plan.spec, selection),
      selection,
      customer: customer.value,
      images: photos,
      measurementsConfirmed: true as const,
      expectedTotal: quote.total,
    };
    const send = (draftId: string) => getRepository().createOrder({ ...content, idempotencyKey: orderKey(content, draftId) });
    try {
      const order = await send(draft.id).catch((error: unknown) => {
        if (!(error instanceof DataError) || error.code !== "conflict") throw error;
        // The key belongs to another order, so this one is new.
        const id = newId();
        setDraft((old) => ({ ...old, id }));
        return send(id);
      });
      writeStore("last-order", slug, { token: order.token, number: order.number });
      rememberOrder({ token: order.token, number: order.number });
      writeStore("draft", slug, null);
      writeStore("photos", slug, null);
      router.push(`/b/${order.token}`);
    } catch (error) {
      inFlight.current = false;
      setSending(false);
      if (error instanceof DataError && error.code === "price-changed") {
        setAgreed(quote.total);
        reload();
      } else setSendError(error instanceof DataError ? error.message : text.order.failed);
    }
  }

  const common = { draft, patch, plan };
  const isDemo = slug === DEMO_MAKER_SLUG;

  return (
    <main
      id="main"
      className="lg:grid lg:min-h-svh lg:grid-cols-[minmax(0,1fr)_minmax(27rem,34rem)] lg:grid-rows-[auto_1fr]"
    >
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 px-4 py-3 lg:col-start-2 lg:px-8 lg:pt-6">
        <h1 className="text-3xl">{maker?.name ?? (isDemo ? t.maker.data.demoMakerName : text.title)}</h1>
        <p className="text-sm text-graphite-soft">{isDemo ? t.common.onlyWardrobes : maker ? text.title : null}</p>
      </header>

      <Stage
        className="lg:col-start-1 lg:row-span-2 lg:row-start-1"
        build={build}
        selection={selection}
        doorsOpen={doorsOpen}
        onDoorsOpen={setDoorsOpen}
        section={step === 1 ? Math.min(section, plan.spec.sections.length - 1) : null}
        onSection={step === 1 ? setSection : undefined}
        note={!valid ? text.viewer.lastValid : plan.untouched ? text.viewer.sample : null}
        lite={lite}
        showPerson={step !== 1}
      />

      <div className={cx("px-4 pb-10 lg:col-start-2 lg:px-8", CLEAR_OF_STAGE)}>
        <Steps current={step} reachable={reachable} onGo={goTo} />
        {!stored.draft ? <Message tone="warning" className="mb-4">{text.storageOff}</Message> : null}
        {sampleOnly ? <Message tone="info" className="mb-5">{text.sampleOnly}</Message> : null}
        {lastOrder ? (
          <p className="mb-4 text-sm">
            {text.lastOrder(lastOrder.number)}.{" "}
            <Link href={`/b/${lastOrder.token}`} className="inline-block py-2 font-semibold underline underline-offset-4">
              {text.openLastOrder}
            </Link>
          </p>
        ) : null}

        <form
          ref={form}
          noValidate
          onSubmit={submit}
          onFocus={({ target }) => {
            // For a textarea browsers only bring the caret into view and ignore its scroll margin.
            if (target instanceof HTMLTextAreaElement) requestAnimationFrame(() => target.scrollIntoView({ block: "nearest" }));
          }}
          className="grid gap-7"
        >
          <h2 ref={heading} tabIndex={-1} className="text-head outline-none">
            {[text.size.title, text.inside.title, text.budget.title, text.confirm.title, text.order.title][step]}
          </h2>
          {step === 0 ? <SizeStep {...common} attempted={attempted} /> : null}
          {step === 1 ? (
            <InsideStep
              {...common}
              section={Math.min(section, plan.spec.sections.length - 1)}
              onSection={setSection}
              photos={photos}
              onPhotos={setPhotos}
              photosStored={stored.photos}
            />
          ) : null}
          {step >= PRICED_FROM && !quote ? (
            quotesError ? (
              <Message tone="error" className="grid justify-items-start gap-3">
                <p>{quotesError}</p>
                <Button onClick={reload}>{t.common.retry}</Button>
              </Message>
            ) : (
              <p role="status">{text.budget.loading}</p>
            )
          ) : null}
          {step === 2 && quotes ? <BudgetStep {...common} quotes={quotes} /> : null}
          {step === 3 && quote ? <ConfirmStep {...common} quote={quote} attempted={attempted} sampleOnly={sampleOnly} onEditSize={() => goTo(0)} /> : null}
          {step === 4 && leadDays !== null && maker ? (
            <OrderStep {...common} leadDays={leadDays} makerName={maker.name} errors={attempted ? customer.errors : {}} />
          ) : null}

          <div className="grid gap-3">
            {step === 4 && quote ? (
              <p className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-line pt-4">
                {text.confirm.price}
                <span className="flex flex-wrap items-center gap-2 text-lg font-semibold tabular-nums">
                  {formatSom(quote.total)}
                  {quote.isSample ? <SamplePriceTag /> : null}
                </span>
              </p>
            ) : null}
            {agreed !== null && quote ? (
              <Message tone="error">
                {quote.total === agreed ? text.order.failed : text.order.newPrice(formatSom(agreed), formatSom(quote.total))}
              </Message>
            ) : null}
            {sendError ? <Message tone="error">{sendError}</Message> : null}
            {/* Example sizes and the open sample end here. */}
            {step === 3 && (!plan.complete || sampleOnly) ? null : (
              <Button type="submit" aria-disabled={sending || (step === LAST && quote === null)} className="min-h-13 w-full text-lg">
                {step < LAST ? text.steps.next[step] : sending ? text.order.sending : text.order.submit}
              </Button>
            )}
            {step === 0 && plan.untouched ? (
              <Button tone="quiet" onClick={() => goTo(1)}>
                {text.size.continueSample}
              </Button>
            ) : null}
            {step > 0 ? (
              <Button tone="quiet" onClick={() => goTo(step - 1)} disabled={sending}>
                {text.steps.back[step]}
              </Button>
            ) : null}
          </div>
        </form>

        <label className="mt-8 flex min-h-11 items-center gap-3 border-t border-line pt-4 text-sm text-graphite-soft">
          <input
            type="checkbox"
            className="size-5 accent-graphite"
            checked={lite}
            onChange={(e) => patch({ lite: e.target.checked })}
          />
          {text.viewer.lite}
        </label>
      </div>
    </main>
  );
}

function Steps({ current, reachable, onGo }: { current: number; reachable: number; onGo: (step: number) => void }) {
  const names = text.steps.names;
  return (
    <nav aria-label={text.steps.label} className="mb-5 mt-2 lg:mt-0">
      <ol className="grid grid-cols-5 gap-1.5">
        {names.map((name, i) => (
          <li key={name}>
            <button
              type="button"
              disabled={i !== current && i > reachable}
              aria-current={i === current ? "step" : undefined}
              aria-label={`${i + 1}. ${name}`}
              onClick={() => (i === current ? undefined : onGo(i))}
              className={cx(
                "flex min-h-11 w-full flex-col justify-end gap-1.5 text-left text-xs sm:text-sm",
                i === current ? "font-semibold text-graphite" : "text-graphite-soft",
                "disabled:cursor-default",
              )}
            >
              <span className="truncate">{name}</span>
              <span className={cx("h-1 w-full rounded-full", i <= current ? "bg-graphite" : "bg-line")} />
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
