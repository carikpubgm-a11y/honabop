"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button, ButtonLink, Field, inputClass, Message, TextField } from "@/components/ui";
import { DataError } from "@/lib/contracts";
import { dataMode } from "@/lib/data/mode";
import { getWorkshop } from "@/lib/data/workshop";
import { tidyPhone } from "@/features/configurator/logic/measure";
import { t } from "@/lib/i18n";
import { PAGES } from "@/lib/site-map";

const text = t.ustalar.form;
const demo = dataMode === "demo";
const EMPTY = { name: "", phone: "", city: "", note: "" };

export function DemoForm() {
  const [values, setValues] = useState(EMPTY);
  const [tried, setTried] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [failure, setFailure] = useState<string | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const done = useRef<HTMLDivElement>(null);
  // State arrives after the next paint, a second tap may come sooner.
  const busy = useRef(false);

  const errors = {
    name: values.name.trim().length < 2 ? t.ustalar.data.badName : null,
    phone: tidyPhone(values.phone) ? null : t.ustalar.data.badPhone,
  };
  const set = (key: keyof typeof EMPTY) => (event: { target: { value: string } }) => setValues({ ...values, [key]: event.target.value });

  useEffect(() => {
    if (state === "done") done.current?.focus();
  }, [state]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy.current) return;
    setTried(true);
    const wrong = errors.name ? "name" : errors.phone ? "phone" : null;
    if (wrong) {
      form.current?.querySelector<HTMLInputElement>(`[name=${wrong}]`)?.focus();
      return;
    }
    busy.current = true;
    setState("sending");
    setFailure(null);
    try {
      await getWorkshop().createDemoRequest(values);
      setState("done");
    } catch (error) {
      setFailure(error instanceof DataError ? error.message : t.maker.data.network);
      setState("idle");
    } finally {
      busy.current = false;
    }
  }

  if (state === "done")
    return (
      <div ref={done} tabIndex={-1} role="status" className="grid content-start justify-items-start gap-5 rounded-lg bg-paper p-6 text-graphite md:p-10">
        <h3 className="text-2xl">{demo ? text.doneDemoTitle : text.doneTitle}</h3>
        <p className="text-lg">{demo ? text.doneDemo : text.done(tidyPhone(values.phone) ?? "")}</p>
        <ButtonLink href={PAGES.cabinet.href}>{t.ustalar.hero.cabinet}</ButtonLink>
        <Button
          tone="quiet"
          className="-ml-5"
          onClick={() => {
            setValues(EMPTY);
            setTried(false);
            setState("idle");
          }}
        >
          {text.again}
        </Button>
      </div>
    );

  return (
    <form ref={form} noValidate onSubmit={submit} className="grid content-start self-start gap-5 rounded-lg bg-paper p-6 text-graphite sm:grid-cols-2 md:p-10">
      {demo ? <h3 className="text-2xl sm:col-span-2">{text.cardDemo}</h3> : null}
      {demo ? <Message tone="warning" className="sm:col-span-2">{text.demoBefore}</Message> : null}
      <TextField label={text.name} name="name" autoComplete="name" maxLength={80} value={values.name} onChange={set("name")} error={tried ? errors.name : null} />
      <TextField
        label={text.phone}
        name="phone"
        type="tel"
        autoComplete="tel"
        maxLength={30}
        hint={text.phoneHint}
        value={values.phone}
        onChange={set("phone")}
        onBlur={() => setValues((v) => ({ ...v, phone: tidyPhone(v.phone) ?? v.phone }))}
        error={tried ? errors.phone : null}
      />
      <TextField label={text.city} name="city" autoComplete="address-level2" maxLength={80} value={values.city} onChange={set("city")} className="sm:col-span-2" />
      <Field label={text.note} hint={text.noteHint} className="sm:col-span-2">
        {(control) => <textarea {...control} name="note" rows={3} maxLength={1000} value={values.note} onChange={set("note")} className={inputClass} />}
      </Field>
      {failure ? <Message tone="error" className="sm:col-span-2">{failure}</Message> : null}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 sm:col-span-2">
        <Button type="submit" tone={demo ? "secondary" : "primary"} disabled={state === "sending"} className="min-h-13 px-7 text-lg max-sm:w-full">
          {state === "sending" ? text.sending : demo ? text.submitDemo : text.submit}
        </Button>
        {PAGES.privacy.ready ? (
          <Link href={PAGES.privacy.href} className="inline-flex min-h-11 items-center underline underline-offset-4">
            {text.privacy}
          </Link>
        ) : null}
      </div>
    </form>
  );
}
