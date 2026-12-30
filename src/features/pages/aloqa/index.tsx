import { SiteFooter, SiteHeader } from "@/components/site";
import { RenderImage } from "@/components/ui";
import { t } from "@/lib/i18n";
import { Routes } from "./Routes";

const text = t.pages.aloqa;

/** A sheet of paper on a workshop table: the three people who write to us, each with their own shortest way. */
export function ContactPage() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="relative bg-paper-deep md:min-h-[56vw]">
        <div className="relative h-60 md:absolute md:inset-0 md:h-auto">
          <RenderImage id="aloqa-stol" phoneId="aloqa-stol-telefon" alt={text.alt} sizes="100vw" priority cover className="!absolute inset-0 [&_img]:object-top max-md:[&_figcaption]:bottom-14" />
        </div>
        <div className="relative px-3 pb-10 max-md:-mt-10 md:px-6 md:pb-28 md:pt-20">
          <div className="mx-auto max-w-2xl rounded-sm bg-paper px-5 pb-8 pt-9 shadow-[0_1px_2px_rgb(35_38_42/0.3),0_18px_40px_-12px_rgb(35_38_42/0.45)] md:px-12 md:pb-10 md:pt-14">
            <h1 className="text-title">{text.title}</h1>
            <Routes />
            <p className="mt-8 text-graphite-soft">{text.missing}</p>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
