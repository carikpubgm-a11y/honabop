import { SiteFooter, SiteHeader } from "@/components/site";
import { HeroStory } from "./story/HeroStory";
import { copies, labels } from "./story/Words";
import { Drawing } from "./sections/Drawing";
import { Faq, Final } from "./sections/Faq";
import { Kinds } from "./sections/Kinds";
import { LiveWidth } from "./sections/LiveWidth";
import { Makers } from "./sections/Makers";
import { Materials } from "./sections/Materials";
import { Samples } from "./sections/Samples";

export function HomePage() {
  return (
    <>
      <SiteHeader floating />
      <main id="main">
        <HeroStory copies={copies} labels={labels} />
        <Kinds />
        <LiveWidth />
        <Drawing />
        <Materials />
        <Samples />
        <Makers />
        <Faq />
        <Final />
      </main>
      <SiteFooter />
    </>
  );
}
