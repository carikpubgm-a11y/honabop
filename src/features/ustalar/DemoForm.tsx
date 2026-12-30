"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button, ButtonLink, Field, inputClass, Message, TextField } from "@/components/ui";
import { DataError } from "@/lib/contracts";
import { dataMode } from "@/lib/data/mode";
import { getWorkshop } from "@/lib/data/workshop";
import { tidyPhone } from "@/features/configurator/logic/measure";
import { cx } from "@/lib/cx";
import { t } from "@/lib/i18n";
import { PAGES } from "@/lib/site-map";

const text = t.ustalar.form;
const question = t.pages.aloqa.form;
const demo = dataMode === "demo";
const card = "rounded-lg bg-paper p-6 md:p-10";
const EMPTY = { name: "", phone: "", city: "", note: "" };

interface DemoFormProps {
  /** "question": the contact page. The same request, but the text is required and the city is not asked. */
  about?: "demo" | "question";
  /** What the text starts with. */
  note?: string;
  className?: string;
}

export function DemoForm({ about = "demo", note = "", className }: DemoFormProps) {
  const asks = about === "question";
  const [values, setValues] = useState({ ...EMPTY, note });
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
    note: asks && values.note.trim().length < 5 ? question.badNote : null,
  };
  const set = (key: keyof typeof EMPTY) => (event: { target: { value: string } }) => setValues({ ...values, [key]: event.target.value });

  useEffect(() => {
    if (state === "done") done.current?.focus();
  }, [state]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy.current) return;
    setTried(true);
    const wrong = (["name", "phone", "note"] as const).find((key) => errors[key]);
    if (wrong) {
      form.current?.querySelector<HTMLElement>(`[name=${wrong}]`)?.focus();
      return;
    }
    busy.current = true;
    setState("sending");
    setFailure(null);
    try {
      await getWorkshop().createDemoRequest(asks ? { ...values, note: `${question.prefix}: ${values.note.trim()}` } : values);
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
      <div ref={done} tabIndex={-1} role="status" className={cx("grid content-start justify-items-start gap-5 text-graphite", className ?? card)}>
        <h3 className="text-2xl">{asks ? (demo ? question.doneDemoTitle : question.doneTitle) : demo ? text.doneDemoTitle : text.doneTitle}</h3>
        <p className="text-lg">{demo ? (asks ? question.doneDemo : text.doneDemo) : text.done(tidyPhone(values.phone) ?? "")}</p>
        {asks ? null : <ButtonLink href={PAGES.cabinet.href}>{t.ustalar.hero.cabinet}</ButtonLink>}
        <Button
          tone="quiet"
          className="-ml-5"
          onClick={() => {
            setValues(EMPTY);
            setTried(false);
            setState("idle");
          }}
        >
          {asks ? question.again : text.again}
        </Button>
      </div>
    );

  return (
    <form ref={form} noValidate onSubmit={submit} className={cx("grid content-start gap-5 self-start text-graphite sm:grid-cols-2", className ?? card)}>
      {demo && !asks ? <h3 className="text-2xl sm:col-span-2">{text.cardDemo}</h3> : null}
      {demo ? <Message tone="warning" className="sm:col-span-2">{asks ? question.demoBefore : text.demoBefore}</Message> : null}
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
      {asks ? null : <TextField label={text.city} name="city" autoComplete="address-level2" maxLength={80} value={values.city} onChange={set("city")} className="sm:col-span-2" />}
      <Field label={asks ? question.note : text.note} hint={asks ? question.noteHint : text.noteHint} error={tried ? errors.note : null} className="sm:col-span-2">
        {(control) => <textarea {...control} name="note" rows={asks ? 4 : 3} maxLength={900} value={values.note} onChange={set("note")} className={inputClass} />}
      </Field>
      {failure ? <Message tone="error" className="sm:col-span-2">{failure}</Message> : null}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 sm:col-span-2">
        <Button type="submit" tone={demo && !asks ? "secondary" : "primary"} disabled={state === "sending"} className="min-h-13 px-7 text-lg max-sm:w-full">
          {state === "sending" ? text.sending : demo ? text.submitDemo : asks ? question.submit : text.submit}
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
