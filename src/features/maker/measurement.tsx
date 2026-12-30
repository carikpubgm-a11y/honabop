"use client";

import { useState, type FormEvent } from "react";
import { Button, Message, TextField } from "@/components/ui";
import { WALL_FIT_GAP_MM, roomInputSchema, type Issue, type Order, type RoomInput, type FurnitureSpec } from "@/lib/contracts";
import { issueText, priceOrder } from "@/lib/data/rules";
import { checkFit, fitToRoom } from "@/lib/engine";
import { formatMm, formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";
import { Price, Section } from "./pieces";
import { useCabinet } from "./shell";
import { errorText, useAction } from "./use-data";

const text = t.maker.measure;
const names = t.engine.sizeNames;
type SizeField = "width" | "height" | "depth";

const toNumber = (value: string) => (/^\d+$/.test(value.replace(/\s/g, "")) ? Number(value.replace(/\s/g, "")) : NaN);

interface MeasurementProps {
  order: Order;
  onSaved: (order: Order) => void;
}

export function Measurement({ order, onSaved }: MeasurementProps) {
  const locked = order.status !== "new" && order.status !== "accepted";
  const [editing, setEditing] = useState(false);
  return (
    <Section title={text.title} className="print:hidden">
      {order.siteMeasured && !editing ? (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <p>{text.done}</p>
          {locked ? null : (
            <Button tone="secondary" onClick={() => setEditing(true)}>
              {text.edit}
            </Button>
          )}
        </div>
      ) : (
        <MeasurementForm
          order={order}
          onSaved={(saved) => {
            setEditing(false);
            onSaved(saved);
          }}
        />
      )}
    </Section>
  );
}

function MeasurementForm({ order, onSaved }: MeasurementProps) {
  const { repo, maker } = useCabinet();
  const { busy, error, run } = useAction();
  const { room } = order;
  // The customer's numbers are only a hint: filled in, they would be saved without measuring.
  const start = (value: number) => (order.siteMeasured ? String(value) : "");
  const [widths, setWidths] = useState(() => room.widths.map(start));
  const [heights, setHeights] = useState(() => room.heights.map(start));
  const [depth, setDepth] = useState(() => start(room.depth));
  const [ceiling, setCeiling] = useState(() => start(room.ceiling));
  const [final, setFinal] = useState<Partial<Record<SizeField, string>>>({});

  const measured = roomInputSchema.safeParse({
    ...room,
    widths: widths.map(toNumber),
    heights: heights.map(toNumber),
    depth: toNumber(depth),
    ceiling: toNumber(ceiling),
  });
  const result = measured.success ? finalSpec(measured.data, order, final) : null;

  let check: { spec: FurnitureSpec; total: number; sample: boolean; warnings: Issue[] } | { problem: string } | null = null;
  if (measured.success && result) {
    try {
      const { spec, quote } = priceOrder(measured.data, result, order.selection, maker);
      check = { spec, total: quote.total, sample: quote.isSample, warnings: checkFit(measured.data, spec).warnings };
    } catch (caught) {
      check = { problem: errorText(caught) };
    }
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!measured.success || !check || "problem" in check) return;
    const { spec } = check;
    void run(async () => onSaved(await repo.saveSiteMeasurement(order.id, measured.data, spec)));
  };

  const three = (
    legend: string,
    points: readonly string[],
    values: string[],
    said: RoomInput["widths"],
    change: (values: string[]) => void,
  ) => (
    <fieldset className="min-w-0">
      <legend className="mb-2 font-semibold">{legend}</legend>
      <div className="grid grid-cols-3 gap-3">
        {values.map((value, i) => (
          <TextField
            key={points[i]}
            label={points[i]}
            hint={text.customerSaid(formatNumber(said[i]!))}
            inputMode="numeric"
            autoComplete="off"
            value={value}
            onChange={(event) => change(values.with(i, event.target.value))}
          />
        ))}
      </div>
    </fieldset>
  );

  return (
    <form onSubmit={submit} className="grid max-w-2xl gap-6">
      <p>{text.why}</p>
      {three(text.widths, text.points.width, widths, room.widths, setWidths)}
      {three(text.heights, text.points.height, heights, room.heights, setHeights)}
      <div className="grid grid-cols-2 gap-3">
        <TextField
          label={text.depth}
          hint={text.customerSaid(formatNumber(room.depth))}
          inputMode="numeric"
          autoComplete="off"
          suffix={t.common.mm}
          value={depth}
          onChange={(event) => setDepth(event.target.value)}
        />
        <TextField
          label={text.ceiling}
          hint={text.customerSaid(formatNumber(room.ceiling))}
          inputMode="numeric"
          autoComplete="off"
          suffix={t.common.mm}
          value={ceiling}
          onChange={(event) => setCeiling(event.target.value)}
        />
      </div>
      {result ? (
        <fieldset className="min-w-0 rounded-md border border-graphite p-4">
          <legend className="px-1 font-semibold">{text.finalTitle}</legend>
          <p className="mb-3 text-graphite-soft">{text.finalText(formatMm(WALL_FIT_GAP_MM))}</p>
          <div className="grid grid-cols-3 gap-3">
            {(["width", "height", "depth"] as const).map((field) => (
              <TextField
                key={field}
                label={names[field]}
                inputMode="numeric"
                autoComplete="off"
                value={final[field] ?? String(result[field])}
                onChange={(event) => setFinal({ ...final, [field]: event.target.value })}
              />
            ))}
          </div>
          {check && "warnings" in check
            ? check.warnings
                .filter(({ code }) => code === "exceeds-room")
                .map((issue) => (
                  <Message key={issue.message} tone="warning" className="mt-4">
                    {issueText(issue)}
                  </Message>
                ))
            : null}
          {check && "total" in check ? (
            <p className="mt-4 flex flex-wrap items-baseline gap-x-2">
              {text.newPrice}: <Price amount={check.total} sample={check.sample} className="font-semibold" />
            </p>
          ) : null}
        </fieldset>
      ) : (
        <p className="text-graphite-soft">{text.fillAll}</p>
      )}
      {check && "problem" in check ? <Message tone="error">{check.problem}</Message> : null}
      {error ? <Message tone="error">{error}</Message> : null}
      <div>
        <Button type="submit" disabled={busy || !check || "problem" in check}>
          {text.save}
        </Button>
      </div>
    </form>
  );
}

const measuredSizes = ({ widths, heights, depth, ceiling }: RoomInput) => [...widths, ...heights, depth, ceiling].join();

/** Fills the width between the walls, never higher or deeper than ordered. Sizes the maker already chose stay. */
function finalSpec(room: RoomInput, order: Order, typed: Partial<Record<SizeField, string>>): FurnitureSpec {
  const ordered = order.spec;
  const fit = fitToRoom(room);
  const suggested =
    order.siteMeasured && measuredSizes(room) === measuredSizes(order.room)
      ? ordered
      : { width: fit.width, height: Math.min(fit.height, ordered.height), depth: Math.min(fit.depth, ordered.depth) };
  const size = (field: SizeField) => (typed[field] === undefined ? suggested[field] : toNumber(typed[field]));
  return { ...ordered, width: size("width"), height: size("height"), depth: size("depth") };
}
