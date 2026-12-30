import { SiteFooter, SiteHeader } from "@/components/site";
import { findSample, samples } from "@/content/samples";
import { cardOf, factsOf } from "@/features/katalog/facts";
import { FrontDrawing } from "@/features/katalog/FrontDrawing";
import { Gallery } from "@/features/katalog/Gallery";
import { SamplePicture, pictureLabel } from "@/features/katalog/SamplePicture";
import { t } from "@/lib/i18n";
import { mixKinds } from "./order";

const text = t.katalog.gallery;
/** Wide pieces that carry a row of their own between the smaller ones. The first opens the page. */
const FEATURED = ["past-tv-tumba", "kichik-oq-oshxona", "katta-kabinet-stoli"];

export function GalleryPage() {
  const lead = findSample(FEATURED[0]!)!;
  const list = [lead, ...mixKinds(samples).filter(({ slug }) => slug !== lead.slug)];
  const pictures = Object.fromEntries(
    list.map((sample, i) => [sample.slug, <SamplePicture key={sample.slug} sample={sample} ratio={factsOf(sample).ratio} priority={i < 3} sizes={FEATURED.includes(sample.slug) ? "(min-width: 768px) 65vw, 92vw" : "(min-width: 768px) 38vw, 60vw"} />]),
  );
  const featured = Object.fromEntries(
    list.filter(({ slug }) => FEATURED.includes(slug)).map((sample) => [sample.slug, <FrontDrawing key={sample.slug} build={factsOf(sample).build} selection={sample.selection} />]),
  );
  return (
    <>
      <SiteHeader />
      <main id="main">
        <div className="page-x grid items-end gap-x-12 gap-y-5 pt-6 md:grid-cols-[1.6fr_1fr] md:pt-8">
          <h1 className="text-poster">{text.title(list.length)}</h1>
          <p className="max-w-[44ch] pb-1 text-lg">{text.intro}</p>
        </div>
        <Gallery cards={list.map(cardOf)} pictures={pictures} labels={Object.fromEntries(list.map((sample) => [sample.slug, pictureLabel(sample)]))} featured={featured} note={text.sheets} />
      </main>
      <SiteFooter />
    </>
  );
}
