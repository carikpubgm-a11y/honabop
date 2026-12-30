import Link from "next/link";
import { RenderImage, SamplePriceTag } from "@/components/ui";
import { findRender } from "@/content/renders";
import { findSample, sampleRender } from "@/content/samples";
import { buildFurniture, quote, samplePriceList, specForSelection } from "@/lib/engine";
import { cx } from "@/lib/cx";
import { formatNumber, formatSom } from "@/lib/format";
import { t } from "@/lib/i18n";
import { designPath } from "@/lib/share";
import { PAGES } from "@/lib/site-map";

const text = t.hero.samples;

/** No two pictures of one size, no two in one line. */
const PLACES = [
  { slug: "eman-oshxona-tosh-usti", place: "md:col-span-8 aspect-[3/2]", sizes: "(max-width: 767px) 100vw, 62vw" },
  { slug: "kichik-kiyim-burchagi", place: "md:col-span-4 md:mt-40 aspect-[4/5]", sizes: "(max-width: 767px) 100vw, 30vw" },
  { slug: "ish-stoli-tortmali", place: "md:col-span-5 md:-mt-6 aspect-square", sizes: "(max-width: 767px) 100vw, 38vw" },
  { slug: "tokchali-tv-devor", place: "md:col-span-7 md:mt-14 aspect-[16/10]", sizes: "(max-width: 767px) 100vw, 54vw" },
];

export function Samples() {
  const prices = samplePriceList();
  const items = PLACES.flatMap(({ slug, ...place }) => {
    const sample = findSample(slug);
    const render = sampleRender(slug).room;
    if (!sample || !findRender(render)) return [];
    const offer = quote(buildFurniture(specForSelection(sample.spec, sample.selection)), prices, sample.selection);
    const { width, height, depth } = sample.spec;
    return { ...place, sample, render, offer, size: `${formatNumber(width)} × ${formatNumber(height)} × ${formatNumber(depth)} mm` };
  });
  return (
    <section aria-labelledby="namuna" className="bg-paper">
      <div className="page-x py-20 md:py-32">
        <div className="grid gap-x-12 gap-y-4 md:grid-cols-[1.4fr_1fr] md:items-end">
          <h2 id="namuna" className="max-w-[12ch] text-poster">
            {text.title}
          </h2>
          <p className="max-w-[36ch] text-lg md:text-xl">{text.text}</p>
        </div>
        <ul className="mt-10 grid gap-x-8 gap-y-12 md:mt-14 md:grid-cols-12">
          {items.map(({ sample, render, offer, size, place, sizes }) => {
            const [span, ...ratio] = [place.split(" ").filter((word) => !word.startsWith("aspect")).join(" "), ...place.split(" ").filter((word) => word.startsWith("aspect"))];
            return (
              <li key={sample.slug} className={span}>
                <Link href={designPath(sample)} prefetch={false} className="group block max-md:-mx-5">
                  <span className={cx("relative block overflow-hidden", ...ratio)}>
                    <RenderImage id={render} alt={text.alt(sample.title, size)} sizes={sizes} cover className="!absolute inset-0 transition-transform duration-700 ease-out-soft group-hover:scale-[1.03]" />
                  </span>
                  <span className="mt-4 flex flex-col justify-between gap-x-6 gap-y-2 max-md:px-5 xl:flex-row">
                    <span>
                      <span className="display block text-head">{sample.title}</span>
                      <span className="mt-1.5 block tabular-nums">{size}</span>
                    </span>
                    <span className="xl:text-right">
                      <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1 tabular-nums">
                        {offer.isSample ? <SamplePriceTag /> : null}
                        <span className="text-lg font-semibold">{formatSom(offer.total)}</span>
                      </span>
                      <span className="mt-1 block font-semibold underline decoration-line decoration-2 underline-offset-4 group-hover:decoration-graphite">{text.open}</span>
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        {PAGES.samples.ready ? (
          <Link href={PAGES.samples.href} className="mt-12 inline-flex min-h-11 items-center text-xl font-semibold underline underline-offset-4">
            {text.all}
          </Link>
        ) : null}
      </div>
    </section>
  );
}
