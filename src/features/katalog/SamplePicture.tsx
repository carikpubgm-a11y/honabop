import { RenderImage } from "@/components/ui";
import { findRender } from "@/content/renders";
import { sampleRender } from "@/content/samples";
import { cx } from "@/lib/cx";
import { t } from "@/lib/i18n";
import { factsOf } from "./facts";
import { FrontDrawing } from "./FrontDrawing";
import type { Sample } from "@/lib/contracts";

interface SamplePictureProps {
  sample: Sample;
  sizes: string;
  /** Another picture of the same furniture, e.g. the one of its kind. */
  id?: string;
  phoneId?: string;
  ratio?: number;
  priority?: boolean;
  className?: string;
}

/** What the picture of a sample is, for places where the label stands beside it. */
export const pictureLabel = (sample: Sample) => (hasRender(sample) ? t.common.render : t.katalog.drawing);

export const hasRender = (sample: Sample) => findRender(sampleRender(sample.slug).room) !== null;

/** A drawing never stands before a picture: people look at pictures first. The order is kept otherwise. */
export const picturesFirst = (samples: readonly Sample[]) => [...samples].sort((a, b) => Number(hasRender(b)) - Number(hasRender(a)));

/**
 * Fills its parent. The rendered picture once it exists, until then the exact
 * drawing on a wall of the same colour. Each says what it is.
 */
export function SamplePicture({ sample, sizes, id, phoneId, ratio, priority, className }: SamplePictureProps) {
  const alt = t.katalog.pictureAlt(sample.title, sample.spec.width, sample.spec.height, sample.spec.depth);
  const render = [id, sampleRender(sample.slug).room].find((name) => name !== undefined && findRender(name));
  if (render) return <RenderImage id={render} phoneId={render === id ? phoneId : undefined} alt={alt} sizes={sizes} priority={priority} cover className={cx("h-full w-full overflow-hidden", className)} />;
  const { build } = factsOf(sample);
  return (
    <figure className={cx("relative h-full w-full overflow-hidden", className)}>
      <FrontDrawing build={build} selection={sample.selection} room={sample.room} ratio={ratio} label={alt} className="absolute inset-0 h-full w-full" />
      <figcaption className="absolute bottom-2 right-2 rounded-sm bg-graphite-deep/70 px-2 py-0.5 text-sm text-paper">{t.katalog.drawing}</figcaption>
    </figure>
  );
}
