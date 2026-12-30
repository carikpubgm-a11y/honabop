import Link from "next/link";
import { findRender } from "@/content/renders";
import { MATERIALS, TIERS, VARIANTS, type MaterialId, type Tier } from "@/lib/contracts";
import { t } from "@/lib/i18n";
import { PAGES } from "@/lib/site-map";
import s from "./materials.module.css";

const text = t.hero.materials;

/** What fronts are made of, cheapest first. Mirror and glass belong to the materials page. */
const FRONTS = (Object.keys(text.text) as (keyof typeof text.text)[]).map((id) => ({
  id,
  name: t.engine.materials[id],
  text: text.text[id],
  tier: tierOf(id),
}));

function tierOf(id: MaterialId): Tier {
  return TIERS.find((tier) => Object.values(VARIANTS[tier]).some((variant) => variant.door === id))!;
}

/** The boards themselves, from wall to wall. */
export function Materials() {
  return (
    <section aria-labelledby="yuza" className="bg-paper">
      <div className="page-x flex flex-wrap items-end justify-between gap-x-10 gap-y-4 pb-8">
        <h2 id="yuza" className="text-poster">
          {text.title}
        </h2>
        {PAGES.materials.ready ? (
          <Link href={PAGES.materials.href} className="inline-flex min-h-11 items-center text-lg font-semibold underline underline-offset-4">
            {text.all}
          </Link>
        ) : null}
      </div>
      <ul className={s.boards}>
        {FRONTS.map(({ id, name, text: about, tier }) => {
          const render = findRender(`material-${id}`);
          const { color } = MATERIALS[id];
          return (
            <li
              key={id}
              tabIndex={0}
              data-dark={id === "mdf-painted" || id === "veneer-oak"}
              style={{ backgroundColor: color, backgroundImage: render ? `url(/render/${render.id}/${render.widths.at(-1)}.webp)` : undefined }}
            >
              <div className={s.words}>
                <h3 className="display text-head">{name}</h3>
                <p className={s.about}>{about}</p>
                <p className="mt-2 font-medium">{t.configurator.budget.tiers[tier].title}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
