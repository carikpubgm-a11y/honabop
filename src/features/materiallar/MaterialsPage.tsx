import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site";
import { ButtonLink } from "@/components/ui";
import { BACK_MATERIAL, FRONT_MATERIALS, WORKTOP_MATERIALS, type MaterialText } from "@/content/materials";
import { NO_FILTER, writeFilter } from "@/features/katalog/filter";
import { COLORS } from "@/features/katalog/facts";
import { findSample } from "@/content/samples";
import { cx } from "@/lib/cx";
import { t } from "@/lib/i18n";
import { Compare, type MaterialRow } from "./Compare";
import { DoorCorner, SEEN_IN, Surface, Swatch } from "./Swatch";
import { YARDSTICK, wardrobePrice } from "./facts";
import { whereUsed } from "./words";

const text = t.katalog.materials;
const names = t.engine.materials;
const link = "inline-flex min-h-11 items-center font-semibold underline decoration-line decoration-2 underline-offset-4 hover:decoration-graphite";

/** Big and small by turns, so that eight boards do not become eight equal cards. */
const PLACES = [
  "col-span-2 md:col-span-7 aspect-[4/3] md:aspect-auto md:h-[34rem]",
  "md:col-span-5 aspect-[4/5] md:aspect-auto md:h-[34rem]",
  "md:col-span-4 aspect-[4/5] md:aspect-[3/4]",
  "md:col-span-4 aspect-[4/5] md:aspect-[3/4]",
  "md:col-span-4 aspect-[4/5] md:aspect-[3/4]",
  "col-span-2 md:col-span-3 aspect-[4/3] md:aspect-auto md:h-[28rem]",
  "md:col-span-5 aspect-[4/5] md:aspect-auto md:h-[28rem]",
  "md:col-span-4 aspect-[4/5] md:aspect-auto md:h-[28rem]",
];

export function MaterialsPage() {
  const rows: MaterialRow[] = FRONT_MATERIALS.map((item) => ({ ...item, used: whereUsed(item.id), price: wardrobePrice(item.id) }));
  const pictures = Object.fromEntries(rows.map(({ id }) => [id, <DoorCorner key={id} id={id} sizes="(min-width: 768px) 60vw, 70vw" priority />]));
  const { width, height, depth } = YARDSTICK;
  return (
    <>
      <SiteHeader />
      <main id="main">
        <div className="page-x grid items-end gap-x-12 gap-y-4 pb-8 pt-6 md:grid-cols-[1.6fr_1fr] md:pb-12 md:pt-8">
          <h1 className="text-poster">{text.title}</h1>
          <p className="max-w-[44ch] pb-1 text-lg">{text.intro}</p>
        </div>
        <Compare rows={rows} pictures={pictures} priceNote={`${text.priceNote(t.katalog.size(width, height, depth))}. ${text.wholeSheet}`} />

        <section aria-labelledby="fronts" className="page-x pb-16 md:pb-28">
          <h2 id="fronts" className="text-poster">
            {text.fronts}
          </h2>
          <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 md:mt-12 md:gap-x-6 md:grid-cols-12 md:gap-y-14">
            {FRONT_MATERIALS.map((item, i) => {
              const words = PLACES[i]!.split(" ");
              const seen = findSample(SEEN_IN[item.id] ?? "");
              const spans = (word: string) => word.includes("col-span");
              return (
                <li key={item.id} className={cx("flex flex-col", words.filter(spans).join(" "))}>
                  <div className={cx("overflow-hidden rounded-sm", words.filter((word) => !spans(word)).join(" "))}>
                    {i === 0 ? <Swatch id={item.id} sizes="(min-width: 768px) 55vw, 92vw" /> : <Surface id={item.id} sizes="(min-width: 768px) 60vw, 92vw" />}
                  </div>
                  <h3 className="mt-4 text-xl leading-tight md:text-2xl">{names[item.id]}</h3>
                  <p className="mt-1 text-graphite-soft">{whereUsed(item.id)}</p>
                  <p className="mt-2 max-w-[52ch]">{item.good}</p>
                  {seen ? <p className="mt-2 text-sm text-graphite-soft">{text.seenIn(seen.title)}</p> : null}
                  <p className="mt-1 flex flex-wrap gap-x-6">
                    <Link href={`/materiallar?a=${item.id}&b=${item.id === "ldsp-white" ? "mdf-painted" : "ldsp-white"}#solishtirish`} prefetch={false} className={link}>
                      {text.choose}
                      <span className="sr-only">: {names[item.id]}</span>
                    </Link>
                    <Link href={`/namunalar${writeFilter({ ...NO_FILTER, color: COLORS[item.id] })}`} prefetch={false} className={link}>
                      {text.samples}
                      <span className="sr-only">: {names[item.id]}</span>
                    </Link>
                  </p>
                </li>
              );
            })}
          </ul>
        </section>

        <section aria-labelledby="worktops" className="bg-graphite-deep text-paper">
          <div className="page-x py-16 md:py-24">
            <h2 id="worktops" className="text-poster">
              {text.worktops}
            </h2>
            <p className="mt-3 max-w-[46ch] text-lg">{text.worktopsText}</p>
            <div className="mt-10 grid gap-x-10 gap-y-12 md:grid-cols-[1fr_1fr]">
              {WORKTOP_MATERIALS.map((item) => (
                <Worktop key={item.id} item={item} />
              ))}
            </div>
          </div>
        </section>

        <section aria-labelledby="back" className="page-x grid gap-x-12 gap-y-6 py-16 md:grid-cols-[1fr_1.4fr] md:items-center md:py-24">
          <p aria-hidden className="display text-mega">
            {text.thickness}
          </p>
          <div>
            <h2 id="back" className="text-head">
              {text.back}: {names[BACK_MATERIAL.id]}
            </h2>
            <p className="mt-3 max-w-[52ch] text-lg">{BACK_MATERIAL.text}</p>
            <p className="mt-8 max-w-[56ch] border-t border-line pt-5 text-graphite-soft">{text.general}</p>
          </div>
        </section>

        <section aria-labelledby="try" className="bg-paper-deep">
          <div className="page-x flex flex-wrap items-end justify-between gap-x-12 gap-y-6 py-14 md:py-20">
            <div>
              <h2 id="try" className="text-poster">
                {text.tryIt.title}
              </h2>
              <p className="mt-3 max-w-[46ch] text-lg">{text.tryIt.text}</p>
            </div>
            <ButtonLink href="/konstruktor/shkaf" className="px-8 py-4 text-lg">
              {text.tryIt.action}
            </ButtonLink>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

function Worktop({ item }: { item: MaterialText }) {
  return (
    <article>
      <div className="aspect-[3/2] overflow-hidden rounded-sm">
        <Swatch id={item.id} sizes="(min-width: 768px) 46vw, 92vw" />
      </div>
      <h3 className="mt-4 text-2xl">{names[item.id]}</h3>
      <p className="mt-2 max-w-[52ch]">{item.what}</p>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-5 gap-y-1.5">
        {([[text.rows.bad, item.bad], [text.rows.wet, item.wet], [text.rows.scratch, item.scratch]] as const).map(([name, value]) => (
          <div key={name} className="contents">
            <dt className="text-paper/70">{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </article>
  );
}
