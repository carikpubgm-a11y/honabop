import { findRender } from "@/content/renders";
import { TALL, tallId } from "./files";

const files = (id: string, widths: number[], type: "avif" | "webp") => widths.map((w) => `/render/${id}/${w}.${type} ${w}w`).join(", ");

/** One scene as a still picture. The shape follows the screen, as the frames do, not its width. */
export function StoryPicture({ id, alt, priority }: { id: string; alt: string; priority?: boolean }) {
  const [wide, tall] = [findRender(id), findRender(tallId(id))];
  if (!wide || !tall) return null;
  // The picture is wider than a narrow screen when the screen is taller than it.
  const [wideSizes, tallSizes] = ["max(100vw, 178vh)", "max(100vw, 50vh)"];
  return (
    <picture>
      {(["avif", "webp"] as const).map((type) => (
        <source key={type} media={TALL} type={`image/${type}`} srcSet={files(tall.id, tall.widths, type)} sizes={tallSizes} width={tall.width} height={tall.height} />
      ))}
      <source type="image/avif" srcSet={files(id, wide.widths, "avif")} sizes={wideSizes} />
      <img
        src={`/render/${id}/${wide.widths.at(-1)}.webp`}
        srcSet={files(id, wide.widths, "webp")}
        sizes={wideSizes}
        width={wide.width}
        height={wide.height}
        alt={alt}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding="async"
        style={{ backgroundColor: wide.color }}
      />
    </picture>
  );
}
