import { SiteFooter, SiteHeader } from "@/components/site";
import { findSample, samples } from "@/content/samples";
import { cardOf, factsOf } from "@/features/katalog/facts";
import { FrontDrawing } from "@/features/katalog/FrontDrawing";
import { KindTabs } from "@/features/katalog/KindTabs";
import { Gallery } from "@/features/katalog/Gallery";
import { SamplePicture, hasRender, pictureLabel } from "@/features/katalog/SamplePicture";
import { t } from "@/lib/i18n";
import { mixKinds, withWide } from "./order";

const text = t.katalog.gallery;
/** Wide pieces that may carry a row of their own, best first. Only those with a picture do, and four are enough. */
const WIDE = ["past-tv-tumba", "eman-oshxona-tosh-usti", "katta-kabinet-stoli", "yashil-oshxona", "kichik-oq-oshxona", "tokchali-tv-devor", "ish-stoli-tortmali"];

export function GalleryPage() {
  const wide = WIDE.map((slug) => findSample(slug)!).filter(hasRender).slice(0, 4);
  const mixed = mixKinds(samples).filter((sample) => !wide.includes(sample));
  const list = [...withWide(wide, mixed.filter(hasRender)), ...mixed.filter((sample) => !hasRender(sample))];
  const isWide = new Set(wide.map(({ slug }) => slug));
  const pictures = Object.fromEntries(
    list.map((sample, i) => [sample.slug, <SamplePicture key={sample.slug} sample={sample} ratio={factsOf(sample).ratio} priority={i < 3} sizes={isWide.has(sample.slug) ? "(min-width: 768px) 65vw, 92vw" : "(min-width: 768px) 38vw, 60vw"} />]),
  );
  const featured = Object.fromEntries(
    list.filter(({ slug }) => isWide.has(slug)).map((sample) => [sample.slug, <FrontDrawing key={sample.slug} build={factsOf(sample).build} selection={sample.selection} />]),
  );
  return (
    <>
      <SiteHeader />
      <main id="main">
        <KindTabs current="all" />
        <div className="page-x grid items-end gap-x-12 gap-y-5 pb-3 pt-6 md:grid-cols-[1.6fr_1fr] md:pt-7">
          <h1 className="text-poster">{text.title(list.length)}</h1>
          <p className="max-w-[44ch] pb-1 text-lg">{text.intro}</p>
        </div>
        <Gallery cards={list.map(cardOf)} pictures={pictures} labels={Object.fromEntries(list.map((sample) => [sample.slug, pictureLabel(sample)]))} featured={featured} note={text.sheets} />
      </main>
      <SiteFooter />
    </>
  );
}
