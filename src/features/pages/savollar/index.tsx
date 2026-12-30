import { SiteFooter, SiteHeader } from "@/components/site";
import { Finder } from "./Finder";
import { Boards, Visual } from "./Visuals";

export function QuestionsPage() {
  return (
    <>
      <SiteHeader />
      <main id="main">
        <Finder visuals={{ price: <Visual id="price" />, days: <Visual id="days" />, sheet: <Visual id="sheet" />, edge: <Visual id="edge" />, kinds: <Visual id="kinds" /> }} boards={<Boards />} />
      </main>
      <SiteFooter />
    </>
  );
}
