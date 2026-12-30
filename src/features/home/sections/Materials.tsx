import Link from "next/link";
import { findRender } from "@/content/renders";
import { MATERIALS, TIERS, VARIANTS, type MaterialId, type TierSelection } from "@/lib/contracts";
import { t } from "@/lib/i18n";
import { designPath } from "@/lib/share";
import { PAGES } from "@/lib/site-map";
import { storyDesign } from "../story/scenes";
import s from "./materials.module.css";

const text = t.hero.materials;

/** What fronts are made of, cheapest first. Mirror and glass belong to the materials page. */
const FRONTS = (Object.keys(text.text) as (keyof typeof text.text)[]).map((id) => ({
  id,
  name: t.engine.materials[id],
  text: text.text[id],
  selection: selectionOf(id),
}));

/** The variant whose doors are of this board. */
function selectionOf(id: MaterialId): TierSelection {
  for (const tier of TIERS) for (const variant of [1, 2, 3] as const) if (VARIANTS[tier][variant].door === id) return { tier, variant };
  throw new Error(`no doors of ${id}`);
}

/** The boards themselves, from wall to wall. */
export function Materials() {
  return (
    <section aria-labelledby="yuza" className="bg-paper">
      <div className="page-x flex flex-wrap items-end justify-between gap-x-10 gap-y-4 pb-8">
        <h2 id="yuza" className="text-title">
          {text.title}
        </h2>
        {PAGES.materials.ready ? (
          <Link href={PAGES.materials.href} className="inline-flex min-h-11 items-center text-lg font-semibold underline underline-offset-4">
            {text.all}
          </Link>
        ) : null}
      </div>
      <ul className={s.boards}>
        {FRONTS.map(({ id, name, text: about, selection }) => {
          const render = findRender(`material-${id}`);
          const { color } = MATERIALS[id];
          return (
            <li
              key={id}
                            style={{ backgroundColor: color, backgroundImage: render ? `url(/render/${render.id}/${render.widths.at(-1)}.webp)` : undefined }}
            >
              <Link href={designPath({ spec: storyDesign.spec, selection })} prefetch={false} className={s.words}>
                <h3 className="display text-head">{name}</h3>
                <p className={s.about}>{about}</p>
                <p className={s.pick}>
                  <span>{t.configurator.budget.tiers[selection.tier].title}</span>
                  <span className="font-semibold underline decoration-line decoration-2 underline-offset-4">{text.pick}</span>
                </p>
              </Link>
              {render ? <p className={s.tag}>{t.common.render}</p> : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
