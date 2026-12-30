import { KIND_SLUGS, type FurnitureKind } from "@/lib/contracts";
import { readyKinds } from "@/lib/engine";
import { t } from "@/lib/i18n";

export interface KindItem {
  kind: FurnitureKind;
  name: string;
  href: string;
  render: string;
}

/** The biggest jobs first: this is also the order of the pictures. */
const ORDER: FurnitureKind[] = ["wardrobe", "kitchen", "walk-in", "chest", "desk", "tv", "bookcase"];

/** Every kind that can be put together today. */
export const kindItems = (): KindItem[] =>
  ORDER.filter((kind) => readyKinds.includes(kind)).map((kind) => ({
    kind,
    name: t.engine.kinds[kind],
    href: `/konstruktor/${KIND_SLUGS[kind]}`,
    render: `tur-${KIND_SLUGS[kind]}`,
  }));
