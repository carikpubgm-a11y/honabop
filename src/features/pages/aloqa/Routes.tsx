"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ButtonLink } from "@/components/ui";
import { DemoForm } from "@/features/ustalar/DemoForm";
import { parseLastOrder } from "@/features/configurator/logic/draft";
import { t } from "@/lib/i18n";
import { PAGES } from "@/lib/site-map";
import { kindOf, useStoredEntries } from "../device";

const text = t.pages.aloqa;
const { customer, maker, other } = text.routes;
const WRITE = "yozish";

export function Routes() {
  const root = useRef<HTMLDivElement>(null);
  const [lost, setLost] = useState(false);
  // Other pages link straight to the form.
  useEffect(() => {
    const open = () => {
      const target = root.current?.querySelector<HTMLDetailsElement>(`details[id="${window.location.hash.slice(1)}"]`);
      if (target) target.open = true;
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);
  return (
    <div ref={root} className="mt-7 border-t-2 border-graphite md:mt-9">
      <Route name={customer.name}>
        <p>{customer.text}</p>
        <LastOrder onLost={() => setLost(true)} />
      </Route>
      <Route name={maker.name}>
        <p>{maker.text}</p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          {PAGES.makers.ready ? <ButtonLink href={`${PAGES.makers.href}#demo`}>{maker.ask}</ButtonLink> : null}
          <ButtonLink href={PAGES.cabinet.href} tone="secondary">
            {maker.open}
          </ButtonLink>
        </div>
      </Route>
      <Route name={other.name} id={WRITE}>
        <p>{other.text}</p>
        {PAGES.questions.ready ? (
          <Link href={PAGES.questions.href} className="mt-1 inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
            {text.faq}
          </Link>
        ) : null}
        <DemoForm key={String(lost)} about="question" note={lost ? customer.lostNote : undefined} className="mt-5" />
      </Route>
    </div>
  );
}

function Route({ name, id, children }: { name: string; id?: string; children: ReactNode }) {
  return (
    <details name="route" id={id} className="group scroll-mt-6 border-b-2 border-graphite">
      <summary className="display flex min-h-18 list-none items-center justify-between gap-4 py-4 text-[clamp(1.75rem,7.4vw,2.75rem)] group-open:pb-3 [&::-webkit-details-marker]:hidden">
        {name}
        <svg aria-hidden viewBox="0 0 24 24" className="size-7 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5">
          <path d="M3 12h18" />
          <path d="M12 3v18" className="group-open:hidden" />
        </svg>
      </summary>
      <div className="pb-8 text-lg">{children}</div>
    </details>
  );
}

/** The order link of this browser, if one was sent from here. */
function LastOrder({ onLost }: { onLost: () => void }) {
  const entries = useStoredEntries();
  const orders = (entries ?? []).filter(([key]) => kindOf(key) === "last-order").flatMap(([, value]) => parseLastOrder(value) ?? []);
  if (orders.length === 0)
    return (
      <>
        <p className="mt-3">{customer.none}</p>
        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
          <ButtonLink href={`#${WRITE}`} tone="secondary" onClick={onLost}>
            {customer.lost}
          </ButtonLink>
          <Link href={PAGES.build.href} className="inline-flex min-h-11 items-center underline underline-offset-4">
            {customer.start}
          </Link>
        </div>
      </>
    );
  return (
    <div className="mt-6 flex flex-wrap gap-3">
      {orders.map(({ token, number }) => (
        <ButtonLink key={token} href={`/b/${token}`}>
          {customer.last(number)}
        </ButtonLink>
      ))}
    </div>
  );
}
