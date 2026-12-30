import { findRender } from "@/content/renders";
import { sampleRender, samples } from "@/content/samples";
import { KIND_LIMITS, KIND_SLUGS, kindOf, LIMITS, type FurnitureKind } from "@/lib/contracts";
import { readyKinds } from "@/lib/engine";
import { formatMm } from "@/lib/format";
import { t } from "@/lib/i18n";

export interface KindItem {
  kind: FurnitureKind;
  name: string;
  /** "eni 2 740 mm gacha": the largest the engine will build. */
  size: string;
  href: string;
  render: string;
  phoneRender?: string;
}

/** Every kind that can be put together today, with a picture of one. A kind without a picture is left out. */
export const kindItems = (): KindItem[] =>
  readyKinds.flatMap((kind) => {
    const own = `tur-${KIND_SLUGS[kind]}`;
    const render = [own, ...samples.filter((sample) => kindOf(sample.spec) === kind).map((sample) => sampleRender(sample.slug).room)].find(findRender);
    if (!render) return [];
    const limits = kind === "wardrobe" ? LIMITS : KIND_LIMITS[kind];
    return {
      kind,
      name: t.engine.kinds[kind],
      size: t.hero.kinds.upTo(formatMm(limits.width.max)),
      href: `/konstruktor/${KIND_SLUGS[kind]}`,
      render,
      phoneRender: findRender(`${own}-telefon`) ? `${own}-telefon` : undefined,
    };
  });
