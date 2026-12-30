import { VARIANTS, isWardrobe, type FurnitureSpec, type TierSelection } from "@/lib/contracts";
import { formatMm, formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";

/* Short Uzbek names for things that come from the contracts. */

export const sizeText = ({ width, height, depth }: Pick<FurnitureSpec, "width" | "height" | "depth">) =>
  `${formatNumber(width)} × ${formatNumber(height)} × ${formatMm(depth)}`;

export function variantName({ tier, variant }: TierSelection): string {
  const { door } = VARIANTS[tier][variant];
  return door ? t.engine.materials[door] : t.maker.noDoors;
}

export const selectionName = (selection: TierSelection) => `${t.maker.tiers[selection.tier]}, ${variantName(selection)}`;

/** What is inside, in the words of the customer's order. Only wardrobes and walk-ins have named sections. */
export const insideText = (spec: FurnitureSpec) =>
  "sections" in spec
    ? // From left to right. Two alike next to each other are said once: "tokcha × 2".
      spec.sections
        .reduce<{ kind: (typeof spec.sections)[number]; count: number }[]>((runs, kind) => (runs.at(-1)?.kind === kind ? runs.with(-1, { kind, count: runs.at(-1)!.count + 1 }) : [...runs, { kind, count: 1 }]), [])
        .map(({ kind, count }) => (count > 1 ? `${t.maker.sections[kind]} × ${count}` : t.maker.sections[kind]))
        .join(", ")
    : t.engine.kinds[spec.kind];

export const hasDoors = (spec: FurnitureSpec) => (isWardrobe(spec) ? spec.doors : "columns" in spec || spec.kind === "kitchen");

/** "+998901234567" -> "+998 90 123 45 67" */
export const formatPhone = (phone: string) =>
  phone.replace(/^\+998(\d{2})(\d{3})(\d{2})(\d{2})$/, "+998\u00A0$1\u00A0$2\u00A0$3\u00A0$4");

/** Up to one decimal, with a comma as people write it here. */
export const formatDecimal = (value: number) => String(Math.round(value * 10) / 10).replace(".", ",");
