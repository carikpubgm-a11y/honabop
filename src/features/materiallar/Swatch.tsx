import { RenderImage } from "@/components/ui";
import { findRender } from "@/content/renders";
import { MATERIALS, type MaterialId } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { t } from "@/lib/i18n";
import { findSample } from "@/content/samples";
import { SamplePicture } from "@/features/katalog/SamplePicture";

const TEXTURES = new Set<MaterialId>(["ldsp-oak", "mdf-film-oak", "veneer-oak", "worktop-oak", "worktop-stone"]);

const GRAIN = new Set<MaterialId>(["ldsp-oak", "mdf-film-oak", "veneer-oak"]);
/** Mirror and glass are nothing by themselves. */
export const SEEN_IN: Partial<Record<MaterialId, string>> = { mirror: "kozguli-yolak-shkafi", "glass-alu": "shisha-eshikli-garderob" };
/** Seen through or into: these need the whole scene around them. */
const CLEAR = new Set<MaterialId>(["mirror", "glass-alu"]);

/** Fills its parent: the close-up render, or the flat surface at its real pattern until there is one. */
export function Swatch({ id, sizes, priority, close, className }: { id: MaterialId; sizes: string; priority?: boolean; /** Nearer: the sawn offcuts in front of the door. */ close?: boolean; className?: string }) {
  const name = t.engine.materials[id];
  const render = `material-${id}`;
  if (findRender(render)) return <RenderImage id={render} alt={t.katalog.materials.pictureAlt(name)} sizes={sizes} priority={priority} cover className={cx("h-full w-full overflow-hidden", "[&_img]:object-[45%_100%]", close && !CLEAR.has(id) && "[&_img]:origin-[42%_86%] [&_img]:scale-[1.7]", className)} />;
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

/**
 * A surface as near as one can get. Wood is its own grain, sharp at any size;
 * plain colours need light and an edge to be seen; mirror and glass are shown
 * on real furniture.
 */
export function Surface({ id, sizes, priority }: { id: MaterialId; sizes: string; priority?: boolean }) {
  const seen = findSample(SEEN_IN[id] ?? "");
  if (seen) return <SamplePicture sample={seen} sizes={sizes} priority={priority} />;
  if (!GRAIN.has(id)) return <Swatch id={id} sizes={sizes} priority={priority} close />;
  return (
    <figure className="relative h-full">
      <div role="img" aria-label={t.katalog.materials.pictureAlt(t.engine.materials[id])} className="h-full bg-size-[max(100%,30rem)_auto]" style={{ backgroundImage: `url(/textures/${id}.webp)`, backgroundColor: MATERIALS[id].color }} />
      <figcaption className="absolute bottom-2 right-2 rounded-sm bg-graphite-deep/70 px-2 py-0.5 text-sm text-paper">{t.common.render}</figcaption>
    </figure>
  );
}

/** For comparing: every material as the same door corner from the same place. Until that picture exists, the surface itself. */
export function DoorCorner({ id, sizes, priority }: { id: MaterialId; sizes: string; priority?: boolean }) {
  return findRender(`material-${id}`) ? <Swatch id={id} sizes={sizes} priority={priority} /> : <Surface id={id} sizes={sizes} priority={priority} />;
}
