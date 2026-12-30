import { SiteFooter, SiteHeader } from "@/components/site";
import { ButtonLink, RenderImage } from "@/components/ui";
import { dataMode } from "@/lib/data/mode";
import { buildFurniture, fitToRoom, readyKinds } from "@/lib/engine";
import { cx } from "@/lib/cx";
import { partRows } from "@/features/maker/parts";
import { MATERIALS, ORDER_STATUSES, WALL_FIT_GAP_MM, type RoomInput } from "@/lib/contracts";
import { formatMm, formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";
import { PAGES } from "@/lib/site-map";
import { CabinetSlot } from "./CabinetSlot";
import { DemoForm } from "./DemoForm";
import { Savings } from "./Savings";
import { SheetMap } from "./SheetMap";
import { EXAMPLES, FIRST_CHOICE, savingsOf, SELECTION } from "./logic/savings";

const text = t.ustalar;
const demo = dataMode === "demo";
const PLACE: RoomInput = { widths: [0, 0, 0], heights: [2500, 2500, 2500], ceiling: 2700, depth: 600, mount: "wall-to-wall", sections: ["shelves"], doors: true };

export function MakersPage() {
  return (
    <>
      <SiteHeader over="dark" floating />
      <main id="main">
        <Hero />
        <section id="hisob" className="page-x py-20 md:py-32">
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
              <h2 className="text-title lg:text-poster lg:leading-[0.95]">{demo ? text.form.titleDemo : text.form.title}</h2>
              <p className="mt-6 max-w-[40ch] text-lg">{demo ? text.form.textDemo : text.form.text}</p>
              <ButtonLink href={PAGES.cabinet.href} tone={demo ? undefined : "light"} className="mt-7 min-h-13 px-7 text-lg">
                {text.hero.cabinet}
              </ButtonLink>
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
          <ButtonLink href={demo ? "#hisob" : "#demo"} tone={demo ? "ghost" : "light"} className={cx("min-h-13 px-7 text-lg max-sm:w-full", !demo && "-order-1")}>
            {demo ? text.hero.proof : text.hero.demo}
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
        className="!relative aspect-[10/9] md:aspect-[16/9] lg:!absolute lg:inset-0 lg:-z-10 lg:aspect-auto"
      />
      <p className="px-5 py-3 text-sm lg:absolute lg:bottom-2 lg:right-28 lg:px-2 lg:py-0.5">{text.hero.caption(shared, saved)}</p>
    </section>
  );
}

/** The status is a line in time and takes the whole width, the cutting plan is worth more room than its words. */
const ROW = { size: "md:grid-cols-[1.2fr_1fr]", parts: "md:grid-cols-[1.2fr_1fr]", sheet: "md:grid-cols-[1fr_2fr]", status: "md:gap-y-9" };

function Change() {
  return (
    <section className="page-x py-20 md:py-32">
      <h2 className="text-title lg:text-poster lg:leading-[0.95]">{text.change.title}</h2>
      <dl className="mt-10 md:mt-16">
        {text.change.rows.map(({ topic, now, then, proof }) => (
          <div key={topic} className={cx("grid gap-x-14 gap-y-6 border-t border-graphite py-8 md:py-10", ROW[proof])}>
            <div>
              <dt className="display text-head">{topic}</dt>
              <dd className="mt-4 text-lg text-graphite-soft">
                <span className="font-medium">{text.change.now}: </span>
                {now}
              </dd>
              <dd className="mt-1 max-w-[44ch] text-xl font-medium leading-snug">
                <span className="sr-only">{text.change.then}: </span>
                {then}
              </dd>
            </div>
            <dd className="self-center">
              <Proof kind={proof} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Questions() {
  const kinds = readyKinds.map((kind) => t.engine.kinds[kind].toLowerCase()).join(", ");
  return (
    <section className="bg-paper-deep">
      <div className="page-x grid gap-x-16 gap-y-10 py-20 md:grid-cols-[1fr_1.6fr] md:py-28">
        <h2 className="text-title md:sticky md:top-10 md:self-start">{text.questions.title}</h2>
        <dl className="divide-y divide-line">
          {text.questions.items.map(({ q, a }) => (
            <div key={q} className="py-6 first:pt-0 last:pb-0">
              <dt className="text-xl font-semibold">{q}</dt>
              <dd className="mt-2 max-w-[58ch] text-lg">{typeof a === "string" ? a : a(kinds, demo)}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

/** Not described but shown: every number here is read from the engine. */
function Proof({ kind }: { kind: (typeof text.change.rows)[number]["proof"] }) {
  const example = EXAMPLES[0];
  if (kind === "size") {
    // Any three readings, the engine takes the smallest one.
    const readings: [number, number, number] = [1858, 1851, 1846];
    const { width } = fitToRoom({ ...PLACE, widths: readings });
    const least = width + WALL_FIT_GAP_MM;
    return (
      <ul className="text-measure">
        {readings.map((mm) => (
          <li key={mm} className={cx("flex items-center gap-3 py-1.5", mm !== least && "opacity-75")}>
            <span aria-hidden className="flex items-center" style={{ width: `${(mm / readings[0]) * 52}%` }}>
              <span className="h-3 w-0.5 bg-current" />
              <span className="h-0.5 grow bg-current" />
              <span className="h-3 w-0.5 bg-current" />
            </span>
            <span className={cx("whitespace-nowrap text-lg", mm === least && "font-semibold")}>
              {formatMm(mm)}
              {mm === least ? `, ${text.proofs.taken}` : null}
            </span>
          </li>
        ))}
      </ul>
    );
  }
  if (kind === "parts")
    return (
      <div>
        <p className="pb-2 text-graphite-soft">{text.proofs.partsOf(example.id, formatMm(example.spec.width))}</p>
        <ul>
        {partRows(buildFurniture(example.spec), SELECTION).slice(0, 3).map(({ no, name, item }) => (
          <li key={no} className="grid grid-cols-[2rem_1fr_auto_4.5rem] gap-x-3 border-b border-line py-2.5 text-lg last:border-0">
            <span className="font-semibold">{no}</span>
            <span>{name}</span>
            <span className="font-semibold">
              {formatNumber(item.cutA)} × {formatNumber(item.cutB)}
            </span>
            <span className="text-right">{text.proofs.pieces(item.qty)}</span>
          </li>
        ))}
        </ul>
      </div>
    );
  if (kind === "sheet") return <BusySheet rank={0} />;
  const at = ORDER_STATUSES.indexOf("cut");
  return (
    <ol className="grid text-lg md:grid-cols-6">
      {ORDER_STATUSES.map((status, i) => (
        <li
          key={status}
          className={cx(
            "relative pb-6 pl-8 last:pb-0 md:pb-0 md:pl-0 md:pt-7",
            // The line to the next step.
            "before:absolute before:left-[7px] before:top-3 before:h-full before:w-0.5 last:before:hidden md:before:left-0 md:before:top-[7px] md:before:h-0.5 md:before:w-full",
            i < at ? "before:bg-graphite" : "before:bg-line",
            i > at && "text-graphite-soft",
            i === at && "font-semibold",
          )}
        >
          <span aria-hidden className={cx("absolute left-0 top-1.5 size-4 rounded-full border-2 md:top-0", i <= at ? "border-graphite" : "border-graphite-soft", i < at ? "bg-graphite" : i === at ? "bg-paper ring-4 ring-graphite" : "bg-paper")} />
          {t.configurator.status.statuses[status].title}
        </li>
      ))}
    </ol>
  );
}

/** Shared sheets that serve the most orders come first. Shown large enough to read. */
function BusySheet({ rank, className }: { rank: number; className?: string }) {
  const sheets = savingsOf(FIRST_CHOICE).together.flatMap(({ material, nest }) =>
    nest.sheets.map(({ placements }) => ({ material, sheet: nest.sheet, placements, orders: [...new Set(placements.map((p) => p.orderRef))].sort() })),
  );
  const chosen = [...sheets].sort((a, b) => b.orders.length - a.orders.length)[rank]!;
  const { material, sheet, placements } = chosen;
  const index = sheets.indexOf(chosen) + 1;
  const list = chosen.orders.join(", ");
  return (
    <figure className={className}>
      <SheetMap large sheet={sheet} placements={placements} grain={MATERIALS[material].grain} label={text.savings.sheet(index, t.engine.materials[material], list)} />
      <figcaption className="mt-3 text-base opacity-75">{text.form.sheetCaption(index, list)}</figcaption>
    </figure>
  );
}
