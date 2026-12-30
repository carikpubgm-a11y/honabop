import { SiteFooter, SiteHeader } from "@/components/site";
import { samples } from "@/content/samples";
import { cardOf, factsOf } from "@/features/katalog/facts";
import { Gallery } from "@/features/katalog/Gallery";
import { SamplePicture } from "@/features/katalog/SamplePicture";
import { t } from "@/lib/i18n";
import { mixKinds } from "./order";

const text = t.katalog.gallery;

export function GalleryPage() {
  const list = mixKinds(samples);
  const pictures = Object.fromEntries(
    list.map((sample, i) => [sample.slug, <SamplePicture key={sample.slug} sample={sample} ratio={factsOf(sample).ratio} priority={i < 3} sizes="(min-width: 768px) 38vw, 92vw" />]),
  );
  return (
    <>
      <SiteHeader />
      <main id="main">
        <div className="page-x grid items-end gap-x-12 gap-y-5 pt-6 md:grid-cols-[1.6fr_1fr] md:pt-8">
          <h1 className="text-poster">{text.title(list.length)}</h1>
          <p className="max-w-[44ch] pb-1 text-lg">{text.intro}</p>
        </div>
        <Gallery cards={list.map(cardOf)} pictures={pictures} />
      </main>
      <SiteFooter />
    </>
  );
}
