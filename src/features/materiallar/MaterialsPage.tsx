import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site";
import { ButtonLink, SamplePriceTag } from "@/components/ui";
import { BACK_MATERIAL, FRONT_MATERIALS, WORKTOP_MATERIALS, frontTiersOf, type MaterialText } from "@/content/materials";
import { findSample } from "@/content/samples";
import { NO_FILTER, writeFilter } from "@/features/katalog/filter";
import { COLORS, cardOf } from "@/features/katalog/facts";
import { SamplePicture } from "@/features/katalog/SamplePicture";
import { TIERS } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { samplePriceList } from "@/lib/engine";
import { formatSom } from "@/lib/format";
import { t } from "@/lib/i18n";
import { Compare, type MaterialRow } from "./Compare";
import { Swatch } from "./Swatch";
import { YARDSTICK, wardrobePrice } from "./facts";
import { usedAsBody, whereUsed } from "./words";

const text = t.katalog.materials;
const names = t.engine.materials;
/** Boards are shown closer, down to their sawn edge; a mirror and glass have none. */
const hasCore = (id: MaterialText["id"]) => id !== "mirror" && id !== "glass-alu";
/** The one that stands large among its budget: its colour or its grain needs the room. */
const LARGE: Partial<Record<(typeof TIERS)[number], MaterialText["id"]>> = { medium: "mdf-film-matte", premium: "veneer-oak" };
const PRICES = samplePriceList();
/** The surface that stands large above, on a wardrobe in a room. */
const SEEN_ON = "mat-yashil-shkaf";
const link = "inline-flex min-h-11 items-center font-semibold underline decoration-line decoration-2 underline-offset-4 hover:decoration-graphite";

export function MaterialsPage() {
  const rows: MaterialRow[] = FRONT_MATERIALS.map((item) => ({ ...item, used: whereUsed(item.id), price: wardrobePrice(item.id) }));
  const pictures = Object.fromEntries(rows.map(({ id }) => [id, <Swatch key={id} id={id} sizes="(min-width: 768px) 60vw, 70vw" priority />]));
  const least = Math.min(...rows.flatMap(({ price }) => price ?? []));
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
          <p className="mt-3 max-w-[60ch] text-lg">{text.frontsText(t.katalog.size(width, height, depth))}</p>
          {/* One frame for all on purpose: the eye compares surfaces, not pictures. */}
          {TIERS.map((tier) => {
            const group = rows.filter(({ id }) => frontTiersOf(id)[0] === tier);
            // Of three, one stands large, and not on the same side twice.
            const big = group.find(({ id }) => id === LARGE[tier]);
            const last = tier === "medium";
            const others = group.filter((item) => item !== big);
            const ordered = !big ? group : last ? [...others, big] : [big, ...others];
            return (
              <div key={tier} className="mt-8 md:mt-14">
                <h3 className="display mb-4 text-head">{text.tier(t.configurator.budget.tiers[tier].title)}</h3>
                <ul className={cx("grid grid-cols-2 gap-x-4 gap-y-10 md:gap-x-6", group.length > 2 && "md:grid-cols-3", big && "md:grid-rows-[auto_auto]")}>
                  {ordered.map((item) => (
                    <li key={item.id} className={cx("group flex flex-col", group.length % 2 === 1 && "max-md:last:col-span-2", item === big && "md:col-span-2 md:row-span-2", item === big && last && "md:col-start-2 md:row-start-1")}>
                      <div className={cx("aspect-[6/5] overflow-hidden rounded-sm max-md:[&_figcaption]:hidden", group.length > 2 ? "max-md:group-last:aspect-[3/2]" : "md:aspect-[3/2]", item === big ? "md:aspect-auto md:min-h-0 md:flex-1" : "md:aspect-[3/2]")}>
                        <Swatch id={item.id} sizes="(min-width: 768px) 62vw, 60vw" className={hasCore(item.id) ? cx("[&_img]:origin-[45%_100%] [&_img]:scale-140", item !== big && "md:[&_img]:scale-130") : undefined} />
                      </div>
                      <p className="mt-1 text-sm text-graphite-soft md:hidden">{t.common.render}</p>
                      <h4 className="mt-1 md:mt-3 font-semibold text-lg leading-tight md:text-xl">{names[item.id]}</h4>
                      {item.price === null ? null : (
                        <p className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                          <span className="display text-[1.5rem]">{item.price === least ? text.cheapest(formatSom(least)) : text.dearer(formatSom(item.price - least))}</span>
                          <SamplePriceTag />
                        </p>
                      )}
                      <p className="mt-2 max-w-[40ch]">{item.good}</p>
                      {usedAsBody(item.id) ? <p className="mt-1 text-graphite-soft">{usedAsBody(item.id)}</p> : null}
                      <p className="mt-auto flex flex-wrap gap-x-6 pt-1">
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
                  ))}
                </ul>
              </div>
            );
          })}
        </section>

        <TryIt />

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

        <section aria-labelledby="back" className="page-x grid gap-x-12 gap-y-6 py-14 md:grid-cols-[1fr_1.4fr] md:items-center md:py-20">
          <div className="aspect-[3/2] overflow-hidden rounded-sm">
            <Swatch id={BACK_MATERIAL.id} sizes="(min-width: 768px) 40vw, 92vw" />
          </div>
          <div>
            <h2 id="back" className="text-title">
              {text.back}: {names[BACK_MATERIAL.id]}
            </h2>
            <p className="mt-3 max-w-[52ch] text-lg">{BACK_MATERIAL.text}</p>
            <p className="mt-8 max-w-[56ch] border-t border-line pt-5 text-graphite-soft">{text.general}</p>
          </div>
        </section>

      </main>
      <SiteFooter />
    </>
  );
}

/** After ten close-ups, one of these surfaces on real furniture. */
function TryIt() {
  const sample = findSample(SEEN_ON)!;
  return (
    <section aria-labelledby="try" className="bg-paper-deep md:grid md:grid-cols-[1.9fr_1fr]">
      <div className="aspect-[4/3] overflow-hidden md:aspect-[16/10]">
        <SamplePicture sample={sample} ratio={1.5} sizes="(min-width: 768px) 66vw, 100vw" />
      </div>
      <div className="flex flex-col items-start justify-end gap-4 px-5 pb-12 pt-7 md:py-12 md:pl-10 md:pr-[clamp(1.25rem,4vw,4rem)]">
        <h2 id="try" className="text-title lg:text-[clamp(3rem,4.6vw,4.6rem)]">
          {text.tryIt.title}
        </h2>
        <p className="max-w-[40ch] text-lg">{text.tryIt.text}</p>
        <ButtonLink href="/konstruktor/shkaf" className="mt-1 px-7 py-3.5 text-lg">
          {text.tryIt.action}
        </ButtonLink>
        <Link href={`/namunalar/${sample.slug}`} prefetch={false} className={link}>
          {text.tryIt.pictured(sample.title, names[cardOf(sample).front])}
        </Link>
      </div>
    </section>
  );
}

function Worktop({ item }: { item: MaterialText }) {
  return (
    <article>
      <div className="aspect-[3/2] overflow-hidden rounded-sm">
        <Swatch id={item.id} sizes="(min-width: 768px) 46vw, 92vw" />
      </div>
      <h3 className="mt-4 text-2xl">{names[item.id]}</h3>
      <p className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <span className="display text-[1.5rem]">{text.perMeter(formatSom(PRICES.materials[item.id].amount))}</span>
        <SamplePriceTag />
      </p>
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
