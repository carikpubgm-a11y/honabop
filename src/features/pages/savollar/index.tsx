import { SiteFooter, SiteHeader } from "@/components/site";
import { Finder } from "./Finder";
import { Visual } from "./Visuals";

export function QuestionsPage() {
  return (
    <>
      <SiteHeader />
      <main id="main">
        <Finder visuals={{ price: <Visual id="price" />, days: <Visual id="days" />, sheet: <Visual id="sheet" />, cut: <Visual id="cut" /> }} />
      </main>
      <SiteFooter />
    </>
  );
}
