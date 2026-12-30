import { RenderImage } from "@/components/ui";
import { findRender } from "@/content/renders";
import { MATERIALS, type MaterialId } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { t } from "@/lib/i18n";

const TEXTURES = new Set<MaterialId>(["ldsp-oak", "mdf-film-oak", "veneer-oak", "worktop-oak", "worktop-stone"]);

/** Fills its parent: the close-up render, or the flat surface at its real pattern until there is one. */
/** Seen through or into: these need the whole scene around them. */
const CLEAR = new Set<MaterialId>(["mirror", "glass-alu"]);

export function Swatch({ id, sizes, priority, close, className }: { id: MaterialId; sizes: string; priority?: boolean; /** Nearer: grain and the cut edge. */ close?: boolean; className?: string }) {
  const name = t.engine.materials[id];
  const render = `material-${id}`;
  if (findRender(render)) return <RenderImage id={render} alt={t.katalog.materials.pictureAlt(name)} sizes={sizes} priority={priority} cover className={cx("h-full w-full overflow-hidden", close && !CLEAR.has(id) && "[&_img]:origin-[22%_100%] [&_img]:scale-[1.7]", className)} />;
  const { color, accent, look } = MATERIALS[id];
  return (
    <div
      role="img"
      aria-label={name}
      className={cx("h-full w-full bg-cover", className)}
      style={{
        backgroundColor: color,
        backgroundImage: TEXTURES.has(id) ? `url(/textures/${id}.webp)` : look === "mirror" || look === "glass" ? `linear-gradient(120deg, ${color}, #f2f5f5 45%, ${accent})` : undefined,
      }}
    />
  );
}
