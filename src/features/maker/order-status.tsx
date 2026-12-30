"use client";

import { Button, Message } from "@/components/ui";
import { ORDER_STATUSES, type Order } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { nextStatus, previousStatus } from "@/lib/data/rules";
import { formatDate, todayIso } from "@/lib/format";
import { t } from "@/lib/i18n";
import { moveOrder } from "./logic/board";
import { MEASURE_ANCHOR } from "./next-step";
import { useCabinet } from "./shell";
import { useAction } from "./use-data";

const text = t.maker.order;

const dateOf = (order: Order, status: Order["status"]) => {
  const at = order.history.findLast((entry) => entry.status === status)?.at;
  return at ? formatDate(todayIso(new Date(at))) : null;
};

/** Six stages side by side; on a phone the present one with a bar. */
export function StageStrip({ order }: { order: Order }) {
  const current = ORDER_STATUSES.indexOf(order.status);
  const next = nextStatus(order.status);
  return (
    <section aria-label={text.statusTitle} className="print:hidden">
      <ol className="hidden grid-cols-6 border-b border-graphite lg:grid">
        {ORDER_STATUSES.map((status, i) => (
          <li
            key={status}
            aria-current={i === current ? "step" : undefined}
            className={cx("min-w-0 px-4 py-3 xl:px-6", i < current ? "bg-paper-deep" : i === current ? "bg-graphite font-semibold text-paper" : status === next ? "font-semibold" : "text-graphite-soft")}
          >
            {t.maker.statuses[status]}
            <span className="block text-sm font-normal opacity-80">{i <= current ? (dateOf(order, status) ?? "\u00A0") : status === next ? text.nextMark : "\u00A0"}</span>
          </li>
        ))}
      </ol>
      <div className="border-y border-graphite px-4 py-4 sm:px-8 lg:hidden">
        <p className="flex items-baseline justify-between gap-3">
          <span className="display text-[1.75rem]">{t.maker.statuses[order.status]}</span>
          <span className="text-graphite-soft">
            {[text.step(current + 1, ORDER_STATUSES.length), dateOf(order, order.status)].filter(Boolean).join(", ")}
          </span>
        </p>
        <div aria-hidden className="mt-2.5 grid grid-cols-6 gap-1">
          {ORDER_STATUSES.map((status, i) => (
            <span key={status} className={cx("h-2.5", i <= current ? "bg-graphite" : "bg-line")} />
          ))}
        </div>
        {next ? <p className="mt-2 text-graphite-soft">{text.nextStep(t.maker.statuses[next])}</p> : null}
      </div>
    </section>
  );
}

/** The main button. On a phone it stays over the menu, where the thumb is. */
export function StageButton({ order, onChange }: { order: Order; onChange: (order: Order) => void }) {
  const { repo } = useCabinet();
  const { busy, error, run } = useAction();
  const { status } = order;
  const next = nextStatus(status);
  const previous = previousStatus(status);
  const mustMeasure = next === "cut" && !order.siteMeasured;
  const move = (to: Order["status"]) =>
    void run(async () => {
      try {
        onChange(await moveOrder(repo, order.id, status, to));
      } catch (caught) {
        // Moved in another window: show where it stands now, together with the reason.
        const now = await repo.getOrder(order.id);
        if (now) onChange(now);
        throw caught;
      }
    });
  return (
    <>
      {next && status !== "installed" ? (
        <div className="fixed inset-x-0 bottom-16 z-20 border-t border-line bg-paper px-4 py-2.5 sm:px-8 lg:static lg:border-0 lg:p-0">
          {mustMeasure ? (
            <p className="mb-2 text-[15px] leading-tight">
              <a href={`#${MEASURE_ANCHOR}`} className="font-semibold underline underline-offset-4">
                {text.measureNow}
              </a>
              {". "}
              {t.maker.data.measureFirst}
            </p>
          ) : null}
          <Button className="min-h-14 w-full text-lg" disabled={busy || mustMeasure} onClick={() => move(next)}>
            {text.move[status]}
          </Button>
        </div>
      ) : null}
      {previous ? (
        <Button tone="quiet" className="mt-2 w-full font-medium text-graphite-soft" disabled={busy} onClick={() => move(previous)}>
          {text.undo(t.maker.statuses[previous])}
        </Button>
      ) : null}
      {error ? (
        <Message tone="error" className="mt-3">
          {error}
        </Message>
      ) : null}
    </>
  );
}
