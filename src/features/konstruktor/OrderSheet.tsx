"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button, Message, SamplePriceTag, Sheet } from "@/components/ui";
import { MeasureField } from "@/features/configurator/MeasureField";
import { MeasureGuide } from "@/features/configurator/MeasureGuide";
import { checkCustomer } from "@/features/configurator/logic/customer";
import { parseDraft, readStore, writeStore, type Draft } from "@/features/configurator/logic/draft";
import type { Reading } from "@/features/configurator/logic/measure";
import { orderKey } from "@/features/configurator/logic/order-key";
import { EXAMPLE, readingsKey } from "@/features/configurator/logic/plan";
import type { Patch } from "@/features/configurator/Builder";
import { Fact, Facts } from "@/features/configurator/steps/ConfirmStep";
import { OrderStep } from "@/features/configurator/steps/OrderStep";
import { issueText } from "@/features/configurator/steps/SizeStep";
import { DataError, type FurnitureSpec, type PublicMaker, type PublicQuote } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { getRepository } from "@/lib/data";
import { newId } from "@/lib/data/random";
import { addWorkingDays, specForSelection } from "@/lib/engine";
import { formatDate, formatMm, formatSom, todayIso } from "@/lib/format";
import { t } from "@/lib/i18n";
import { rememberOrder } from "@/lib/projects";
import { checkPlace, type Place } from "./logic/order";
import { insideText, lookName } from "./logic/words";
import type { DesignState } from "./useDesign";

const text = t.konstruktor.order;
const old = t.configurator;

interface OrderSheetProps {
  open: boolean;
  onClose: () => void;
  design: DesignState;
  slug: string;
  maker: PublicMaker | null;
  /** The open sample on a real server: nobody would receive the order. */
  sampleOnly: boolean;
  quote: PublicQuote | null;
  onStale: () => void;
}

/**
 * From the design to the order: the place is measured, the sizes are confirmed,
 * then the address. Measuring comes last here because the furniture is made
 * first, but nothing can be ordered without it.
 */
export function OrderSheet({ open, onClose, design, slug, maker, sampleOnly, quote, onStale }: OrderSheetProps) {
  const router = useRouter();
  const { spec, selection } = design;
  /** Not the draft of /demo or /m: both can be open in one browser. */
  const store = `konstruktor-${slug}`;
  const [draft, setDraft] = useState<Draft>(() => parseDraft(null));
  const [restored, setRestored] = useState(false);
  const [step, setStep] = useState(0);
  const [attempted, setAttempted] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  /** The total agreed to, when the maker has changed it since. */
  const [agreed, setAgreed] = useState<number | null>(null);
  const inFlight = useRef(false);
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    queueMicrotask(() => {
      const raw = readStore("draft", store);
      // The depth of the place is measured like the rest, not taken from an example.
      setDraft(raw === null ? { ...parseDraft(null), depth: "" } : parseDraft(raw));
      setRestored(true);
    });
  }, [store]);
  useEffect(() => {
    if (restored && !inFlight.current) writeStore("draft", store, draft);
  }, [store, draft, restored]);

  // "I checked the sizes" is about these sizes and no others.
  const checked = JSON.stringify([spec, selection]);
  const [confirmedFor, setConfirmedFor] = useState<string | null>(null);
  const confirmed = draft.confirmed && confirmedFor === checked;
  const patch: Patch = (change) =>
    setDraft((before) => ({ ...before, ...(["widths", "heights", "depth", "ceiling"].some((key) => key in change) && { confirmed: false }), ...change }));

  const place = checkPlace(draft, spec);
  const fits = place.room !== null && place.errors.length === 0 && place.warnings.every((w) => w.code !== "exceeds-room");
  const customer = checkCustomer(draft, quote?.leadDays ?? 0);
  const passable = [fits, fits && confirmed && !sampleOnly && quote !== null, customer.value !== null && quote !== null];
  // Whatever changed meanwhile, no step past the first unfinished one is shown.
  const shown = Math.min(step, passable.indexOf(false) === -1 ? 2 : passable.indexOf(false));

  const go = (next: number) => {
    setStep(next);
    setAttempted(false);
    setSendError(null);
    setAgreed(null);
    requestAnimationFrame(() => {
      const heading = form.current?.querySelector<HTMLElement>("h2");
      heading?.closest("dialog")?.scrollTo({ top: 0 });
      heading?.focus({ preventScroll: true });
    });
  };

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!passable[shown]) {
      setAttempted(true);
      requestAnimationFrame(() => {
        const first = form.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid="true"], [role="alert"]');
        if (first?.matches("input, select, textarea")) first.focus();
        else first?.scrollIntoView({ block: "center" });
      });
      return;
    }
    if (shown < 2) return go(shown + 1);
    // The ref also stops the second of two taps that arrive before a render.
    if (inFlight.current || customer.value === null || quote === null || place.room === null) return;
    inFlight.current = true;
    setSending(true);
    setSendError(null);
    setAgreed(null);
    const content = {
      makerSlug: slug,
      room: place.room,
      spec: specForSelection(spec, selection),
      selection,
      customer: customer.value,
      images: [],
      measurementsConfirmed: true as const,
      expectedTotal: quote.total,
    };
    const send = (id: string) => getRepository().createOrder({ ...content, idempotencyKey: orderKey(content, id) });
    try {
      const order = await send(draft.id).catch((error: unknown) => {
        if (!(error instanceof DataError) || error.code !== "conflict") throw error;
        // The key belongs to another order, so this one is new.
        const id = newId();
        setDraft((before) => ({ ...before, id }));
        return send(id);
      });
      writeStore("last-order", slug, { token: order.token, number: order.number });
      rememberOrder({ token: order.token, number: order.number });
      // The place and the address stay for the next piece, the key of this order does not.
      writeStore("draft", store, { ...draft, id: newId(), confirmed: false });
      router.push(`/b/${order.token}`);
    } catch (error) {
      inFlight.current = false;
      setSending(false);
      if (error instanceof DataError && error.code === "price-changed") {
        setAgreed(quote.total);
        onStale();
      } else setSendError(error instanceof DataError ? error.message : old.order.failed);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={text.title} size="full">
      <form ref={form} noValidate onSubmit={submit} className="mx-auto grid max-w-2xl gap-7 px-5 pb-12">
        <ol className="grid grid-cols-3 gap-1.5 text-sm">
          {text.steps.map((name, i) => (
            <li key={name} aria-current={i === shown ? "step" : undefined} className={cx("grid gap-1.5", i === shown ? "font-semibold" : "text-graphite-soft")}>
              {name}
              <span className={cx("h-1 rounded-full", i <= shown ? "bg-graphite" : "bg-line")} />
            </li>
          ))}
        </ol>
        <h2 tabIndex={-1} className="text-title outline-none">
          {[text.measure.title, text.review.title, text.where.title][shown]}
        </h2>
        {shown === 0 ? <MeasureStep draft={draft} patch={patch} place={place} spec={spec} attempted={attempted} onFix={(next) => design.edit(() => ({ spec: next, reason: null }))} /> : null}
        {shown === 1 && place.room ? (
          <ReviewStep
            design={design}
            place={place}
            quote={quote}
            sampleOnly={sampleOnly}
            confirmed={confirmed}
            invalid={attempted && !confirmed}
            onConfirm={(value) => {
              setConfirmedFor(checked);
              patch({ confirmed: value });
            }}
          />
        ) : null}
        {shown === 2 && quote ? <OrderStep draft={draft} patch={patch} leadDays={quote.leadDays} makerName={maker?.name ?? ""} errors={attempted ? customer.errors : {}} /> : null}

        <div className="grid gap-3">
          {quote ? (
            <p className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-line pt-4">
              {old.confirm.price}
              <span className="flex flex-wrap items-center gap-2 text-lg font-semibold tabular-nums">
                {formatSom(quote.total)}
                {quote.isSample ? <SamplePriceTag /> : null}
              </span>
            </p>
          ) : (
            <p role="status">{old.budget.loading}</p>
          )}
          {agreed !== null && quote ? <Message tone="error">{quote.total === agreed ? old.order.failed : old.order.newPrice(formatSom(agreed), formatSom(quote.total))}</Message> : null}
          {sendError ? <Message tone="error">{sendError}</Message> : null}
          {shown === 1 && sampleOnly ? null : (
            <Button type="submit" aria-disabled={sending || quote === null} className="min-h-13 w-full text-lg">
              {[text.measure.next, text.review.next, sending ? old.order.sending : old.order.submit][shown]}
            </Button>
          )}
          <Button tone="quiet" disabled={sending} onClick={() => (shown === 0 ? onClose() : go(shown - 1))}>
            {[text.close, text.review.back, text.where.back][shown]}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}

const sizeOf = (spec: FurnitureSpec) => [spec.width, spec.height, spec.depth].map((mm) => mm).join(" × ") + " mm";

interface MeasureStepProps {
  draft: Draft;
  patch: Patch;
  place: Place;
  spec: FurnitureSpec;
  attempted: boolean;
  onFix: (spec: FurnitureSpec) => void;
}

function MeasureStep({ draft, patch, place, spec, attempted, onFix }: MeasureStepProps) {
  const words = old.size;
  const single = (key: "depth" | "ceiling", label: string, hint: string) => (
    <MeasureField label={label} value={draft[key]} onChange={(value) => patch({ [key]: value })} reading={place.readings[key]} example={EXAMPLE[key]} hint={hint} attempted={attempted} />
  );
  const problems = [...place.errors, ...place.warnings.filter((w) => w.code === "exceeds-room")];
  return (
    <>
      <p className="-mt-4 text-graphite-soft">
        {text.measure.intro} {words.unitsHint}
      </p>
      <p className="-mt-3 font-semibold tabular-nums">{text.measure.piece(sizeOf(spec))}</p>
      {(["widths", "heights"] as const).map((key) => (
        <Triple
          key={key}
          name={key}
          values={draft[key]}
          readings={place.readings[key]}
          odd={place.odd[key]}
          attempted={attempted}
          onChange={(i, value) => patch({ [key]: draft[key].map((v, j) => (j === i ? value : v)) })}
          onKeep={() => patch({ kept: { ...draft.kept, [key]: readingsKey(place.readings[key]) } })}
        />
      ))}
      <div className="grid gap-4">
        {single("depth", words.depth, text.measure.depthHint)}
        {single("ceiling", words.ceiling, words.ceilingHint)}
      </div>
      <div aria-live="polite" className="grid gap-3">
        {problems.length > 0 ? (
          <Message tone="error" className="grid justify-items-start gap-3">
            {problems.map((issue) => (
              <p key={issue.field}>{issueText(issue)}</p>
            ))}
            {place.fixed ? <Button onClick={() => onFix(place.fixed!)}>{text.measure.fix(sizeOf(place.fixed))}</Button> : <p>{text.measure.cannot}</p>}
          </Message>
        ) : place.room ? (
          <Message tone="info" className="grid justify-items-start gap-3">
            <p className="font-semibold">{text.measure.fits}</p>
            {place.filled ? (
              <Button tone="secondary" onClick={() => onFix(place.filled!)}>
                {text.measure.fill(formatMm(place.filled.width))}
              </Button>
            ) : null}
          </Message>
        ) : null}
      </div>
    </>
  );
}

interface TripleProps {
  name: "widths" | "heights";
  values: readonly string[];
  readings: Reading[];
  odd: number | null;
  attempted: boolean;
  onChange: (index: number, value: string) => void;
  onKeep: () => void;
}

function Triple({ name, values, readings, odd, attempted, onChange, onKeep }: TripleProps) {
  const [active, setActive] = useState<number | null>(null);
  const words = old.size[name];
  const kind = name === "widths" ? "width" : "height";
  return (
    <fieldset>
      <legend className="sr-only">{words.title}</legend>
      <div className="mb-3 flex items-start justify-between gap-4">
        <div>
          <p aria-hidden className="text-lg font-semibold">
            {words.title}
          </p>
          <p className="mt-1 text-sm text-graphite-soft">{kind === "width" ? words.text : text.measure.heights}</p>
        </div>
        <MeasureGuide kind={kind} active={active} />
      </div>
      <div className="grid gap-2.5">
        {words.points.map((point, i) => (
          <MeasureField
            key={point}
            point={i + 1}
            label={point}
            fullLabel={old.size.groupLabel(words.title, point)}
            value={values[i]!}
            onChange={(value) => onChange(i, value)}
            reading={readings[i]!}
            example={EXAMPLE[kind]}
            attempted={attempted}
            onKeep={i === odd ? onKeep : undefined}
            onFocusChange={(focused) => setActive(focused ? i : null)}
          />
        ))}
      </div>
    </fieldset>
  );
}

interface ReviewStepProps {
  design: DesignState;
  place: Place;
  quote: PublicQuote | null;
  sampleOnly: boolean;
  confirmed: boolean;
  invalid: boolean;
  onConfirm: (value: boolean) => void;
}

function ReviewStep({ design, place, quote, sampleOnly, confirmed, invalid, onConfirm }: ReviewStepProps) {
  const { spec, selection } = design;
  const room = place.room!;
  const words = old.confirm;
  return (
    <>
      <p className="-mt-4 text-graphite-soft">{text.review.intro}</p>
      {sampleOnly ? <Message tone="info">{old.sampleOnly}</Message> : null}
      <Facts title={text.review.piece}>
        <Fact name={words.width} strong>{formatMm(spec.width)}</Fact>
        <Fact name={words.height} strong>{formatMm(spec.height)}</Fact>
        <Fact name={words.depth} strong>{formatMm(spec.depth)}</Fact>
        <Fact name={t.konstruktor.variants.inside}>{insideText(spec)}</Fact>
      </Facts>
      <Facts title={words.measured}>
        <Fact name={words.width}>{room.widths.map(formatMm).join(", ")}</Fact>
        <Fact name={words.height}>{room.heights.map(formatMm).join(", ")}</Fact>
        <Fact name={words.depth}>{formatMm(room.depth)}</Fact>
        <Fact name={words.ceiling}>{formatMm(room.ceiling)}</Fact>
      </Facts>
      <Facts title={words.choice}>
        <Fact name={words.material}>
          {old.budget.tiers[selection.tier].title}: {lookName(spec, selection)}
        </Fact>
        {quote ? <Fact name={words.ready}>{words.readyBy(formatDate(addWorkingDays(todayIso(), quote.leadDays)))}</Fact> : null}
      </Facts>
      {place.warnings.map((issue) => (
        <Message key={issue.code} tone="warning">
          {issueText(issue)}
        </Message>
      ))}
      {sampleOnly ? null : (
        <div className="grid gap-2">
          <label className={cx("flex min-h-14 cursor-pointer items-center gap-3 rounded-md border bg-white px-4 py-3 font-semibold", invalid ? "border-danger" : "border-graphite")}>
            <input
              type="checkbox"
              className="size-6 shrink-0 accent-graphite"
              checked={confirmed}
              onChange={(event) => onConfirm(event.target.checked)}
              aria-invalid={invalid ? true : undefined}
              aria-describedby={invalid ? "order-confirm-error" : undefined}
            />
            {words.checkbox}
          </label>
          {invalid ? (
            <p id="order-confirm-error" role="alert" className="text-sm font-medium text-danger">
              {words.checkboxError}
            </p>
          ) : null}
        </div>
      )}
    </>
  );
}
