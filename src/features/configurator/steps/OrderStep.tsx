"use client";

import { Field, Message, TextField, inputClass } from "@/components/ui";
import { dataMode } from "@/lib/data/mode";
import { formatDate } from "@/lib/format";
import { t } from "@/lib/i18n";
import type { Patch } from "../Builder";
import { Choice } from "../Choice";
import { asksLift, deliveryDays, type CustomerErrors } from "../logic/customer";
import type { Draft } from "../logic/draft";
import { tidyPhone } from "../logic/measure";

const text = t.configurator.order;
const isDemo = dataMode === "demo";

const dayName = (iso: string) => `${formatDate(iso)}, ${t.configurator.weekdays[new Date(`${iso}T00:00:00Z`).getUTCDay()]}`;

interface OrderStepProps {
  draft: Draft;
  patch: Patch;
  leadDays: number;
  makerName: string;
  errors: CustomerErrors;
}

export function OrderStep({ draft, patch, leadDays, makerName, errors }: OrderStepProps) {
  const days = deliveryDays(leadDays);
  return (
    <>
      {isDemo ? (
        <Message tone="warning" className="-mt-2">
          {text.introDemo}
        </Message>
      ) : (
        <p className="-mt-4 text-graphite-soft">{text.intro(makerName)}</p>
      )}
      <div className="grid gap-5">
        <TextField
          label={text.name}
          autoComplete="name"
          maxLength={80}
          value={draft.name}
          onChange={(e) => patch({ name: e.target.value })}
          error={errors.name}
        />
        <TextField
          label={text.phone}
          hint={isDemo ? text.phoneHintDemo : text.phoneHint}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          maxLength={24}
          placeholder="+998 90 123 45 67"
          value={draft.phone}
          onChange={(e) => patch({ phone: e.target.value })}
          onBlur={() => {
            const tidy = tidyPhone(draft.phone);
            if (tidy) patch({ phone: tidy });
          }}
          error={errors.phone}
        />
        <Field label={text.address} hint={text.addressHint} error={errors.address}>
          {(control) => (
            <textarea
              {...control}
              rows={2}
              autoComplete="street-address"
              maxLength={300}
              value={draft.address}
              onChange={(e) => patch({ address: e.target.value })}
              className={inputClass}
            />
          )}
        </Field>
        <TextField
          label={text.floor}
          hint={text.floorHint}
          inputMode="numeric"
          autoComplete="off"
          maxLength={2}
          value={draft.floor}
          onChange={(e) => patch({ floor: e.target.value.replace(/\D/g, "") })}
          error={errors.floor}
          className="max-w-56"
        />
        {asksLift(draft.floor) ? (
          <fieldset>
            <legend className="mb-1.5 font-semibold">{text.lift}</legend>
            <div className="grid grid-cols-2 gap-2">
              {[true, false].map((hasLift) => (
                <Choice
                  key={String(hasLift)}
                  name="lift"
                  checked={draft.hasLift === hasLift}
                  onSelect={() => patch({ hasLift })}
                  invalid={errors.hasLift !== undefined}
                  className="justify-center font-semibold"
                >
                  {hasLift ? text.liftYes : text.liftNo}
                </Choice>
              ))}
            </div>
            {errors.hasLift ? (
              <p role="alert" className="mt-1.5 text-sm font-medium text-danger">
                {errors.hasLift}
              </p>
            ) : null}
          </fieldset>
        ) : null}
        <Field label={text.day} hint={text.dayHint}>
          {(control) => (
            <select
              {...control}
              value={days.includes(draft.day) ? draft.day : days[0]}
              onChange={(e) => patch({ day: e.target.value })}
              className={inputClass}
            >
              {days.map((day) => (
                <option key={day} value={day}>
                  {dayName(day)}
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>
    </>
  );
}
