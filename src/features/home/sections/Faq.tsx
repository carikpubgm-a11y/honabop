import Link from "next/link";
import { ButtonLink } from "@/components/ui";
import { orderKindNames } from "@/features/pages/kinds";
import { LEAD_DAYS } from "@/lib/contracts";
import { dataMode } from "@/lib/data/mode";
import { t } from "@/lib/i18n";
import { PAGES } from "@/lib/site-map";

const text = t.hero.faq;

export function Faq() {
  const items = text.items({ kinds: orderKindNames, days: [LEAD_DAYS.economy, LEAD_DAYS.medium, LEAD_DAYS.premium], demo: dataMode === "demo" });
  return (
    <section aria-labelledby="savol" className="bg-paper-deep">
      <div className="page-x grid gap-x-16 gap-y-8 py-20 md:py-28 lg:grid-cols-[1fr_1.6fr]">
        <div className="lg:sticky lg:top-10 lg:self-start">
          <h2 id="savol" className="text-title">
            {text.title}
          </h2>
          {PAGES.questions.ready ? (
            <Link href={PAGES.questions.href} className="mt-4 inline-flex min-h-11 items-center text-lg font-semibold underline underline-offset-4">
              {text.all}
            </Link>
          ) : null}
        </div>
        <div>
          {items.map((item, i) => (
            <details key={item.q} open={i === 0} className="group border-t border-graphite/25 last:border-b">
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
    </section>
  );
}

/** The last thing on the page: one question, one button. */
export function Final() {
  return (
    <section className="bg-clay-pale">
      <div className="page-x flex flex-wrap items-center justify-between gap-x-12 gap-y-6 py-16 md:py-24">
        <p className="display text-[clamp(3.25rem,8vw,7.5rem)]">{t.hero.final.title}</p>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <ButtonLink href={PAGES.build.href} className="min-h-14 px-8 text-lg">
            {t.hero.story.first.cta}
          </ButtonLink>
          {PAGES.measure.ready ? (
            <Link href={PAGES.measure.href} className="inline-flex min-h-11 items-center text-lg font-semibold underline underline-offset-4">
              {t.hero.final.measure}
            </Link>
          ) : null}
        </div>
      </div>
    </section>
  );
}
