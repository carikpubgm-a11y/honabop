import { SiteFooter, SiteHeader } from "@/components/site";
import { Faq, FinalCall, Makers, Sample, Steps } from "./sections";
import { HeroStory } from "./story/HeroStory";
import { Sketch } from "./story/Sketch";

export function LandingPage() {
  return (
    <>
      <SiteHeader floating />
      <main id="main">
        <HeroStory sketch={<Sketch />} />
        <Steps />
        <Sample />
        <Makers />
        <Faq />
        <FinalCall />
      </main>
      <SiteFooter />
    </>
  );
}
