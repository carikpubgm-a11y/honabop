import { RenderImage } from "@/components/ui";
import type { MaterialId } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { t } from "@/lib/i18n";

/**
 * A material as the same door corner with two sawn offcuts, always from the
 * same place: only the surface and the core change, so the difference shows.
 */
export function Swatch({ id, sizes, priority, className }: { id: MaterialId; sizes: string; priority?: boolean; className?: string }) {
  return <RenderImage id={`material-${id}`} alt={t.katalog.materials.pictureAlt(t.engine.materials[id])} sizes={sizes} priority={priority} cover className={cx("h-full w-full overflow-hidden [&_img]:object-[45%_100%]", id === "glass-alu" && "[&_img]:object-[45%_35%]", className)} />;
}
