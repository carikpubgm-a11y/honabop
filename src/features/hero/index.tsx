import { Faq, FinalCall, Footer, Makers, Sample, Steps } from "./sections";
import { Header } from "./sections/Header";
import { HeroStory } from "./story/HeroStory";
import { Sketch } from "./story/Sketch";

export function LandingPage() {
  return (
    <>
      <Header />
      <main id="main">
        <HeroStory sketch={<Sketch />} />
        <Steps />
        <Sample />
        <Makers />
        <Faq />
        <FinalCall />
      </main>
      <Footer />
    </>
  );
}
