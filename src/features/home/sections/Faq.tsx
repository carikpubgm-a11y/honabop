import Link from "next/link";
import { ButtonLink, RenderImage } from "@/components/ui";
import { orderKindNames } from "@/features/pages/kinds";
import { LEAD_DAYS } from "@/lib/contracts";
import { dataMode } from "@/lib/data/mode";
import { t } from "@/lib/i18n";
import { PAGES } from "@/lib/site-map";

const text = t.hero.faq;

export function Faq() {
  const items = text.items({ kinds: orderKindNames, days: [LEAD_DAYS.economy, LEAD_DAYS.medium, LEAD_DAYS.premium], demo: dataMode === "demo" });
  return (
    <section aria-labelledby="savol" className="bg-paper">
      <div className="page-x grid gap-x-16 gap-y-8 py-20 md:py-28 lg:grid-cols-[1fr_1.6fr]">
        <div className="max-lg:contents lg:sticky lg:top-24 lg:self-start">
          <h2 id="savol" className="text-title">
            {text.title}
          </h2>
          {PAGES.questions.ready ? (
            <Link href={PAGES.questions.href} className="inline-flex min-h-11 max-lg:order-last lg:mt-4 items-center text-lg font-semibold underline underline-offset-4">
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
/** One more finished room, and the way to begin. */
export function Final() {
  return (
    <section className="grid bg-clay-pale lg:grid-cols-2">
      <div className="flex flex-col justify-center gap-y-6 px-5 py-12 md:px-8 md:py-16 lg:pl-[clamp(1.25rem,4vw,4rem)]">
        <p className="display text-[clamp(2.75rem,6vw,6.25rem)]">{t.hero.final.title}</p>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <ButtonLink href={PAGES.build.href} className="min-h-14 px-8 text-lg">
            {PAGES.build.label}
          </ButtonLink>
          {PAGES.measure.ready ? (
            <Link href={PAGES.measure.href} className="inline-flex min-h-11 items-center text-lg font-semibold underline underline-offset-4">
              {t.hero.final.measure}
            </Link>
          ) : null}
        </div>
      </div>
      <div className="relative aspect-[3/2] overflow-hidden lg:aspect-[16/9]">
        <RenderImage id="namuna-kozguli-yolak-shkafi" alt="" sizes="(max-width: 1023px) 100vw, 50vw" cover className="!absolute inset-0" />
      </div>
    </section>
  );
}
