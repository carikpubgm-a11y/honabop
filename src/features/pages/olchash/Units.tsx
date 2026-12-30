"use client";
import { useState } from "react";
import { Button, TextField } from "@/components/ui";
import { readMeasure, sayMeasure } from "@/features/configurator/logic/measure";
import { formatMm } from "@/lib/format";
import { t } from "@/lib/i18n";

const text = t.pages.olchash.units;

/** The same reader as in the order form: what it understands here, it understands there. */
export function Units() {
  const [typed, setTyped] = useState("2 metr 40");
  const reading = readMeasure(typed, "width");
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1.4fr] lg:items-center">
      <TextField label={text.field} hint={text.hint} value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" maxLength={40} />
      <div aria-live="polite" className="min-h-32">
        {reading.state === "ok" ? (
          <>
            <p className="display text-poster">{formatMm(reading.mm)}</p>
            <p className="mt-2 text-lg text-graphite-soft">{text.is(sayMeasure(reading.mm))}</p>
          </>
        ) : reading.state === "unit" ? (
          <>
            <p className="display text-poster text-graphite-soft">{text.maybe(formatMm(reading.suggestion))}</p>
            <Button tone="secondary" className="mt-4" onClick={() => setTyped(String(reading.suggestion))}>
              {text.take}
            </Button>
          </>
        ) : reading.state === "empty" ? null : (
          <p className="text-xl font-semibold">{reading.state === "unreadable" ? text.unreadable : text.impossible}</p>
        )}
      </div>
    </div>
  );
}
