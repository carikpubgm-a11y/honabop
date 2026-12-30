import { VARIANTS, type CutItem, type MaterialId, type TierSelection, type WardrobeSpec } from "@/lib/contracts";
import { formatMm, formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";

/* Short Uzbek names for things that come from the contracts. */

export const sizeText = ({ width, height, depth }: Pick<WardrobeSpec, "width" | "height" | "depth">) =>
  `${formatNumber(width)} × ${formatNumber(height)} × ${formatMm(depth)}`;

export function variantName({ tier, variant }: TierSelection): string {
  const { door } = VARIANTS[tier][variant];
  return door ? t.engine.materials[door] : t.maker.noDoors;
}

export const selectionName = (selection: TierSelection) => `${t.maker.tiers[selection.tier]}, ${variantName(selection)}`;

export function materialOf(role: CutItem["role"], { tier, variant }: TierSelection): MaterialId {
  const materials = VARIANTS[tier][variant];
  if (role === "back") return "hdf";
  return role === "door" ? (materials.door ?? materials.front) : materials[role];
}

/** "+998901234567" -> "+998 90 123 45 67" */
export const formatPhone = (phone: string) =>
  phone.replace(/^\+998(\d{2})(\d{3})(\d{2})(\d{2})$/, "+998\u00A0$1\u00A0$2\u00A0$3\u00A0$4");

/** Up to one decimal, with a comma as people write it here. */
export const formatDecimal = (value: number) => String(Math.round(value * 10) / 10).replace(".", ",");
