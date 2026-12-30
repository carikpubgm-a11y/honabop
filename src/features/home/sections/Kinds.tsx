import { t } from "@/lib/i18n";
import { KindsView } from "./KindsView";
import { kindItems } from "./pictures";

/** All kinds as one large list of words beside one large picture. */
export function Kinds() {
  return (
    <section aria-labelledby="turlar" className="bg-graphite-deep text-paper">
      <KindsView items={kindItems()}>
        <h2 id="turlar" className="text-title">
          {t.hero.kinds.title}
        </h2>
      </KindsView>
    </section>
  );
}
