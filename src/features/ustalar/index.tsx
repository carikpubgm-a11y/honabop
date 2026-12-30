import { SiteFooter, SiteHeader } from "@/components/site";
import { ButtonLink, RenderImage } from "@/components/ui";
import { readyKinds } from "@/lib/engine";
import { t } from "@/lib/i18n";
import { PAGES } from "@/lib/site-map";
import { CabinetSlot } from "./CabinetSlot";
import { DemoForm } from "./DemoForm";
import { Savings } from "./Savings";
import { FIRST_CHOICE, savingsOf } from "./logic/savings";

const text = t.ustalar;

export function MakersPage() {
  return (
    <>
      <SiteHeader over="dark" floating />
      <main id="main">
        <Hero />
        <section id="hisob" className="page-x py-20 md:py-32">
          <h2 className="text-title md:max-w-[18ch]">{text.savings.title}</h2>
          <p className="mt-5 max-w-[56ch] text-lg">{text.savings.text}</p>
          <Savings />
        </section>
        <section className="bg-paper-deep py-20 md:py-32">
          <div className="page-x">
            <div className="grid items-end gap-x-14 gap-y-5 md:grid-cols-[1.5fr_1fr]">
              <h2 className="text-title">{text.live.title}</h2>
              <p className="text-lg">{text.live.text}</p>
            </div>
            <CabinetSlot />
          </div>
        </section>
        <Change />
        <Questions />
        <section id="demo" className="bg-graphite text-paper">
          <div className="page-x grid gap-x-16 gap-y-10 py-20 md:grid-cols-[1fr_1.3fr] md:py-32">
            <div>
              <h2 className="text-poster">{text.form.title}</h2>
              <p className="mt-6 max-w-[40ch] text-lg">{text.form.text}</p>
            </div>
            <DemoForm />
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

/** The numbers and the picture come from the same cutting plan. */
function Hero() {
  const { separately, shared, saved } = savingsOf(FIRST_CHOICE);
  const [first, second] = text.hero.title(separately, shared);
  return (
    <section className="relative isolate flex flex-col bg-[#211e1a] text-paper lg:min-h-[min(100svh,64rem)]">
      <div className="page-x flex flex-col justify-center pb-6 pt-28 lg:grow lg:pb-24 lg:pt-32">
        <h1 className="text-[clamp(4.25rem,9.4vw,9.5rem)] leading-[0.84]">
          <span className="block text-paper/60">{first}</span>
          <span className="block">{second}</span>
        </h1>
        <p className="mt-6 max-w-[31ch] text-lg md:mt-8 md:text-xl">{text.hero.text(FIRST_CHOICE.length)}</p>
        <div className="mt-7 flex flex-wrap gap-3 md:mt-9">
          <ButtonLink href="#demo" tone="light" className="min-h-13 px-7 text-lg">
            {text.hero.demo}
          </ButtonLink>
          <ButtonLink href={PAGES.cabinet.href} tone="ghost" className="min-h-13 px-7 text-lg">
            {text.hero.cabinet}
          </ButtonLink>
        </div>
      </div>
      <RenderImage
        id="ustalar-hero"
        phoneId="ustalar-hero-phone"
        alt={text.hero.alt(shared, saved)}
        sizes="100vw"
        priority
        cover
        className="!relative aspect-[10/11] md:aspect-[16/9] lg:!absolute lg:inset-0 lg:-z-10 lg:aspect-auto"
      />
      <p className="px-5 py-3 text-sm lg:absolute lg:bottom-2 lg:right-28 lg:px-2 lg:py-0.5">{text.hero.caption(shared, saved)}</p>
    </section>
  );
}

function Change() {
  return (
    <section className="page-x py-20 md:py-32">
      <h2 className="text-title">{text.change.title}</h2>
      <div className="mt-10 md:mt-16">
        <div aria-hidden className="hidden gap-x-10 pb-3 text-graphite-soft md:grid md:grid-cols-[1.1fr_1fr_1.5fr]">
          <span />
          <span>{text.change.now}</span>
          <span>{text.change.then}</span>
        </div>
        <dl>
          {text.change.rows.map(({ topic, now, then }) => (
            <div key={topic} className="grid gap-x-10 gap-y-2 border-t border-graphite py-6 md:grid-cols-[1.1fr_1fr_1.5fr] md:py-8">
              <dt className="display text-head md:text-title">{topic}</dt>
              <dd className="text-graphite-soft">
                <span className="font-medium md:sr-only">{text.change.now}: </span>
                {now}
              </dd>
              <dd className="text-xl font-medium leading-snug md:text-2xl">
                <span className="sr-only">{text.change.then}: </span>
                {then}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

function Questions() {
  const kinds = readyKinds.map((kind) => t.engine.kinds[kind].toLowerCase()).join(", ");
  return (
    <section className="page-x pb-20 md:pb-32">
      <h2 className="text-title">{text.questions.title}</h2>
      <dl className="mt-10 gap-x-20 md:mt-14 md:columns-2">
        {text.questions.items.map(({ q, a }) => (
          <div key={q} className="break-inside-avoid pb-9">
            <dt className="text-xl font-semibold">{q}</dt>
            <dd className="mt-2 max-w-[52ch] text-lg">{typeof a === "string" ? a : a(kinds)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
