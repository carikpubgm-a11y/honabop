import Link from "next/link";
import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui";
import { LEAD_DAYS, LIMITS } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { dataMode } from "@/lib/data/mode";
import { formatMm } from "@/lib/format";
import { t } from "@/lib/i18n";
import { ORDER_PATH } from "@/lib/site";
import { SampleSlot } from "./SampleSlot";

const text = t.hero;
const heading = "text-[clamp(2rem,4.6vw,3.75rem)] leading-[1.02] tracking-[-0.04em]";

function Band({ tone, children }: { tone?: string; children: ReactNode }) {
  return (
    <section className={tone}>
      <div className="mx-auto max-w-[88rem] px-5 py-20 md:px-12 md:py-28">{children}</div>
    </section>
  );
}

export function Steps() {
  return (
    <Band tone="bg-clay-pale">
      <h2 className={heading}>{text.steps.title}</h2>
      <ol className="mt-10 grid gap-x-10 gap-y-10 md:mt-16 md:grid-cols-3">
        {text.steps.items.map((step, i) => (
          <li key={step.title} className="border-t-2 border-graphite pt-5">
            <h3 className="flex gap-3 text-2xl tabular-nums tracking-[-0.02em]">
              <span aria-hidden>{i + 1}</span>
              {step.title}
            </h3>
            <p className="mt-3 max-w-[34ch] text-lg leading-snug">{step.text}</p>
          </li>
        ))}
      </ol>
    </Band>
  );
}

export function Sample() {
  return (
    <Band tone="noscript:hidden">
      <div className="grid gap-x-12 gap-y-4 md:grid-cols-[1.4fr_1fr] md:items-end">
        <h2 className={heading}>{text.sample.title}</h2>
        <p className="max-w-[38ch] text-lg leading-snug">{text.sample.text}</p>
      </div>
      <SampleSlot />
    </Band>
  );
}

export function Makers() {
  return (
    <Band tone="bg-graphite text-paper">
      <div className="grid gap-x-16 gap-y-12 lg:grid-cols-[1fr_1.25fr]">
        <div>
          <h2 className={heading}>{text.makers.title}</h2>
          <p className="mt-5 max-w-[34ch] text-xl leading-snug">{text.makers.text}</p>
          <ButtonLink href="/usta" prefetch={false} className="mt-8 min-h-13 px-7 text-lg focus-visible:outline-paper">
            {text.makers.cta}
          </ButtonLink>
          <p className="mt-3 max-w-[34ch]">{text.makers.ctaNote[dataMode]}</p>
        </div>
        <dl>
          {text.makers.items.map((item) => (
            <div key={item.title} className="grid gap-x-8 gap-y-1 border-t border-graphite-soft py-5 last:border-b sm:grid-cols-[13rem_1fr]">
              <dt className="text-xl font-semibold leading-snug">{item.title}</dt>
              <dd className="text-lg leading-snug">{item.text}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Band>
  );
}

export function Faq() {
  const items = text.faq.items({
    width: formatMm(LIMITS.width.max),
    height: formatMm(LIMITS.height.max),
    days: [LEAD_DAYS.economy, LEAD_DAYS.medium, LEAD_DAYS.premium],
    demo: dataMode === "demo",
  });
  return (
    <Band>
      <div className="grid gap-x-16 gap-y-8 lg:grid-cols-[1fr_1.25fr]">
        <h2 className={heading}>{text.faq.title}</h2>
        <div>
          {items.map((item) => (
            <details key={item.q} className="group border-t border-line last:border-b">
              <summary className="flex min-h-15 list-none items-center justify-between gap-6 py-4 text-xl font-semibold leading-snug [&::-webkit-details-marker]:hidden">
                {item.q}
                <svg aria-hidden viewBox="0 0 20 20" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path d="M2 10h16" />
                  <path d="M10 2v16" className="group-open:hidden" />
                </svg>
              </summary>
              <p className="max-w-[60ch] pb-6 text-lg leading-snug">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </Band>
  );
}

export function FinalCall() {
  return (
    <Band tone="bg-oak-pale">
      <h2 className={cx(heading, "max-w-[16ch] md:text-[clamp(3rem,6.4vw,6rem)]")}>{text.final.title}</h2>
      <p className="mt-6 max-w-[40ch] text-xl leading-snug">{text.final.text}</p>
      <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
        <ButtonLink href={ORDER_PATH} className="min-h-13 px-7 text-lg">
          {t.common.order}
        </ButtonLink>
        <p>{t.common.onlyWardrobes}</p>
      </div>
    </Band>
  );
}

export function Footer() {
  const link = "inline-flex min-h-11 items-center underline-offset-4 hover:underline";
  return (
    <footer className="mx-auto flex max-w-[88rem] flex-wrap items-center justify-between gap-x-10 gap-y-2 px-5 py-8 md:px-12">
      <p>
        <strong>{t.common.brand}</strong>, {text.footer.tagline}
      </p>
      <nav aria-label={text.footer.label} className="flex flex-wrap gap-x-7">
        <Link href="/demo" className={link}>
          {text.nav.customer}
        </Link>
        <Link href="/usta" prefetch={false} className={link}>
          {text.nav.maker}
        </Link>
      </nav>
    </footer>
  );
}
