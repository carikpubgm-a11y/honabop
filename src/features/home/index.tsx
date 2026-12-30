import { SiteFooter, SiteHeader } from "@/components/site";
import { HeroStory } from "./story/HeroStory";
import { copies, kinds, labels, sizes } from "./story/Words";
import { Faq, Final } from "./sections/Faq";
import { Kinds } from "./sections/Kinds";
import { LiveWidth } from "./sections/LiveWidth";
import { Makers } from "./sections/Makers";
import { Samples } from "./sections/Samples";
import { Steps } from "./sections/Steps";
import s from "./home.module.css";

export function HomePage() {
  return (
    <div className={s.page}>
      <SiteHeader floating />
      <main id="main">
        <HeroStory copies={copies} labels={labels} sizes={sizes} kinds={kinds} />
        <Kinds />
        <LiveWidth />
        <Steps />
        <Samples />
        <Makers />
        <Faq />
        <Final />
      </main>
      <SiteFooter />
    </div>
  );
}
