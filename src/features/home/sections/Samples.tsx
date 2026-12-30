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

interface Place {
  slug: string;
  place: string;
  ratio: string;
  sizes: string;
}

/** One large, two small beside it. */
const PLACES: Place[] = [
  { slug: "eman-oshxona-tosh-usti", place: "lg:col-span-7 lg:row-span-2", ratio: "aspect-[3/2] lg:aspect-auto lg:min-h-0 lg:grow", sizes: "(max-width: 1023px) 100vw, 60vw" },
  { slug: "ish-stoli-tortmali", place: "lg:col-span-5", ratio: "aspect-[3/2] lg:aspect-[2/1]", sizes: "(max-width: 1023px) 100vw, 40vw" },
  { slug: "tokchali-tv-devor", place: "lg:col-span-5", ratio: "aspect-[3/2] lg:aspect-[2/1]", sizes: "(max-width: 1023px) 100vw, 40vw" },
];

export function Samples() {
  return (
    <section aria-labelledby="namuna" className="bg-paper">
      <div className="page-x py-16 md:py-24">
        <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-3">
          <div>
            <h2 id="namuna" className="text-title">
              {text.title}
            </h2>
            <p className="mt-3 max-w-[52ch] text-lg md:text-xl">{text.text}</p>
          </div>
          {PAGES.samples.ready ? (
            <Link href={PAGES.samples.href} className="inline-flex min-h-11 items-center text-lg font-semibold underline underline-offset-4">
              {text.all}
            </Link>
          ) : null}
        </div>
        <ul className="mt-8 grid gap-x-5 gap-y-10 md:mt-10 lg:grid-cols-12">
          {PLACES.map((place) => (
            <Sample key={place.slug} {...place} />
          ))}
        </ul>
      </div>
    </section>
  );
}

function Sample({ slug, place, ratio, sizes }: Place) {
  const sample = findSample(slug);
  const render = sampleRender(slug).room;
  if (!sample || !findRender(render)) return null;
  const offer = quote(buildFurniture(specForSelection(sample.spec, sample.selection)), samplePriceList(), sample.selection);
  const { width, height, depth } = sample.spec;
  const size = `${formatNumber(width)} × ${formatNumber(height)} × ${formatNumber(depth)} mm`;
  return (
    <li className={cx("flex", place)}>
      <Link href={designPath(sample)} prefetch={false} className="group flex w-full flex-col">
        <span className={cx("relative block overflow-hidden rounded-sm", ratio)}>
          <RenderImage id={render} alt={text.alt(sample.title, size)} sizes={sizes} cover className="!absolute inset-0 transition-transform duration-700 ease-out-soft group-hover:scale-[1.03]" />
        </span>
        <span className="mt-3 block">
          <span className="display block text-[1.75rem] lg:text-[2rem]">{sample.title}</span>
          <span className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="text-lg font-semibold">{formatSom(offer.total)}</span>
            {offer.isSample ? <SamplePriceTag /> : null}
            <span>{size}</span>
          </span>
          <span className="inline-flex min-h-11 items-center font-semibold underline decoration-line decoration-2 underline-offset-4 group-hover:decoration-graphite">{t.hero.adapt}</span>
        </span>
      </Link>
    </li>
  );
}
