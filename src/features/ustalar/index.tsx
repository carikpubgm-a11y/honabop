import { SiteFooter, SiteHeader } from "@/components/site";
import { ButtonLink, RenderImage } from "@/components/ui";
import { dataMode } from "@/lib/data/mode";
import { readyKinds } from "@/lib/engine";
import { cx } from "@/lib/cx";
import { MATERIALS } from "@/lib/contracts";
import { t } from "@/lib/i18n";
import { PAGES } from "@/lib/site-map";
import { CabinetSlot } from "./CabinetSlot";
import { DemoForm } from "./DemoForm";
import { Savings } from "./Savings";
import { SheetMap } from "./SheetMap";
import { FIRST_CHOICE, savingsOf } from "./logic/savings";

const text = t.ustalar;
const demo = dataMode === "demo";

export function MakersPage() {
  return (
    <>
      <SiteHeader over="dark" floating />
      <main id="main">
        <Hero />
        <section id="hisob" className="page-x py-20 md:py-32">
          <h2 className="text-title md:max-w-[18ch]">{text.savings.title}</h2>
          <p className="mt-5 max-w-[56ch] text-balance text-lg">{text.savings.text}</p>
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
              <p className="mt-6 max-w-[40ch] text-lg">{demo ? text.form.textDemo : text.form.text}</p>
              <ButtonLink href={PAGES.cabinet.href} tone="light" className="mt-7 min-h-13 px-7 text-lg">
                {text.hero.cabinet}
              </ButtonLink>
              <BusiestSheet />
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
          {/* In demo mode nobody answers a request, so the cabinet comes first. */}
          <ButtonLink href={PAGES.cabinet.href} tone={demo ? "light" : "ghost"} className="min-h-13 px-7 text-lg max-sm:w-full">
            {text.hero.cabinet}
          </ButtonLink>
          <ButtonLink href="#demo" tone={demo ? "ghost" : "light"} className={cx("min-h-13 px-7 text-lg max-sm:w-full", !demo && "-order-1")}>
            {text.hero.demo}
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
            <div key={topic} className="grid gap-x-10 gap-y-2 border-t border-graphite py-6 md:grid-cols-[1.1fr_1fr_1.5fr] md:items-baseline md:py-8">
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
      <dl className="mt-10 gap-x-20 gap-y-9 md:mt-14 md:grid md:grid-cols-2 max-md:space-y-9">
        {text.questions.items.map(({ q, a }) => (
          <div key={q}>
            <dt className="text-xl font-semibold">{q}</dt>
            <dd className="mt-2 max-w-[52ch] text-lg">{typeof a === "string" ? a : a(kinds, demo)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** The shared sheet that serves the most orders, large enough to read. */
function BusiestSheet() {
  const sheets = savingsOf(FIRST_CHOICE).together.flatMap(({ material, nest }) =>
    nest.sheets.map(({ placements }) => ({ material, sheet: nest.sheet, placements, orders: [...new Set(placements.map((p) => p.orderRef))].sort() })),
  );
  const most = Math.max(...sheets.map(({ orders }) => orders.length));
  const index = sheets.findIndex(({ orders }) => orders.length === most);
  const { material, sheet, placements, orders } = sheets[index]!;
  const list = orders.join(", ");
  return (
    <figure className="mt-12 max-md:hidden">
      <SheetMap sheet={sheet} placements={placements} grain={MATERIALS[material].grain} label={text.savings.sheet(index + 1, t.engine.materials[material], list)} />
      <figcaption className="mt-3 text-paper/75">{text.form.sheetCaption(index + 1, list)}</figcaption>
    </figure>
  );
}
