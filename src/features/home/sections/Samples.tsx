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
  /** Where it stands in its column; on a phone every second one leaves one edge free. */
  place: string;
  ratio: string;
  sizes: string;
}

/** Two uneven columns: no two pictures of one size, no two in one line. */
const COLUMNS: { className: string; places: Place[] }[] = [
  {
    className: "md:w-[58%]",
    places: [
      { slug: "eman-oshxona-tosh-usti", place: "max-md:-mx-5", ratio: "aspect-[3/2]", sizes: "(max-width: 767px) 100vw, 56vw" },
      { slug: "ish-stoli-tortmali", place: "max-md:-ml-5 max-md:mr-12 md:mr-[24%]", ratio: "aspect-[5/4]", sizes: "(max-width: 767px) 85vw, 42vw" },
    ],
  },
  {
    className: "md:w-[42%]",
    places: [
      { slug: "kichik-kiyim-burchagi", place: "max-md:-mr-5 max-md:ml-12", ratio: "aspect-[4/5]", sizes: "(max-width: 767px) 85vw, 40vw" },
      { slug: "tokchali-tv-devor", place: "max-md:-mx-5", ratio: "aspect-[16/11]", sizes: "(max-width: 767px) 100vw, 40vw" },
    ],
  },
];

export function Samples() {
  return (
    <section aria-labelledby="namuna" className="bg-paper">
      <div className="page-x py-20 md:py-32">
        <div className="flex flex-col gap-x-10 gap-y-14 md:flex-row">
          {COLUMNS.map(({ className, places }, i) => (
            <div key={i} className={className}>
              {i === 0 ? (
                <div className="mb-10 md:mb-16">
                  <h2 id="namuna" className="text-title">
                    {text.title}
                  </h2>
                  <p className="mt-4 max-w-[44ch] text-lg md:text-xl">{text.text}</p>
                </div>
              ) : null}
              <ul className="flex flex-col gap-y-14 md:gap-y-20">
                {places.map((place) => (
                  <Sample key={place.slug} {...place} />
                ))}
              </ul>
            </div>
          ))}
        </div>
        {PAGES.samples.ready ? (
          <Link href={PAGES.samples.href} className="mt-12 inline-flex min-h-11 items-center text-xl font-semibold underline underline-offset-4">
            {text.all}
          </Link>
        ) : null}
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
    <li className={place}>
      <Link href={designPath(sample)} prefetch={false} className="group block">
        <span className={cx("relative block overflow-hidden", ratio)}>
          <RenderImage id={render} alt={text.alt(sample.title, size)} sizes={sizes} cover className="!absolute inset-0 transition-transform duration-700 ease-out-soft group-hover:scale-[1.03]" />
        </span>
        <span className="mt-4 block max-md:pl-5">
          <span className="display block text-head">{sample.title}</span>
          <span className="mt-1.5 block">{size}</span>
          <span className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="text-lg font-semibold">{formatSom(offer.total)}</span>
            {offer.isSample ? <SamplePriceTag /> : null}
          </span>
          <span className="mt-1 inline-flex min-h-11 items-center font-semibold underline decoration-line decoration-2 underline-offset-4 group-hover:decoration-graphite">{text.open}</span>
        </span>
      </Link>
    </li>
  );
}
