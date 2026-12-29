import { HeroStory } from "./story/HeroStory";
import { Sketch } from "./story/Sketch";

export function LandingPage() {
  return (
    <main id="main">
      <HeroStory sketch={<Sketch />} />
    </main>
  );
}
