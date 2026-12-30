import Link from "next/link";
import { findRender } from "@/content/renders";
import { findSample, sampleRender } from "@/content/samples";
import { buildFurniture, quote, samplePriceList, specForSelection } from "@/lib/engine";
import { formatNumber, formatSom } from "@/lib/format";
import { t } from "@/lib/i18n";
import { designPath } from "@/lib/share";
import { PAGES } from "@/lib/site-map";
import { Rooms, type Room } from "./Rooms";

const text = t.hero.samples;
/** Four rooms that look nothing like each other. */
const SLUGS = ["eman-oshxona-tosh-usti", "devordan-devorgacha-oq", "shisha-eshikli-garderob", "kichik-kiyim-burchagi"] as const;

export function Samples() {
  const rooms = SLUGS.flatMap((slug): Room[] => {
    const sample = findSample(slug);
    const render = sampleRender(slug).room;
    if (!sample || !findRender(render)) return [];
    const offer = quote(buildFurniture(specForSelection(sample.spec, sample.selection)), samplePriceList(), sample.selection);
    const { width, height, depth } = sample.spec;
    const size = `${formatNumber(width)} × ${formatNumber(height)} × ${formatNumber(depth)} mm`;
    return [{ slug, name: text.names[slug], title: sample.title, render, size, price: formatSom(offer.total), isSample: offer.isSample, href: designPath(sample) }];
  });
  return (
    <section aria-labelledby="namuna" className="bg-paper">
      <div className="page-x flex flex-wrap items-end justify-between gap-x-12 gap-y-1 pb-7 pt-16 md:pt-24">
        <h2 id="namuna" className="text-title">
          {text.title}
        </h2>
        {PAGES.samples.ready ? (
          <Link href={PAGES.samples.href} className="inline-flex min-h-11 items-center text-lg font-semibold underline underline-offset-4">
            {text.all}
          </Link>
        ) : null}
      </div>
      <Rooms rooms={rooms} />
    </section>
  );
}
