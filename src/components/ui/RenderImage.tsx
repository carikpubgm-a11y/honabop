import type { ReactNode } from "react";
import { findRender } from "@/content/renders";
import { cx } from "@/lib/cx";
import { t } from "@/lib/i18n";

interface RenderImageProps {
  /** Render for wide screens, see `@/content/renders`. */
  id: string;
  /** Another crop of the same scene for phones. */
  phoneId?: string;
  alt: string;
  /** Like `sizes` of <img>: how wide the picture is on the page. */
  sizes: string;
  /** The first big picture of a page. */
  priority?: boolean;
  /** Fill the parent and crop, instead of keeping the shape of the picture. */
  cover?: boolean;
  /** "corner": the label lies on the picture. "below": under it. */
  label?: "corner" | "below";
  caption?: ReactNode;
  className?: string;
}

const files = (id: string, widths: number[], type: "avif" | "webp") => widths.map((w) => `/render/${id}/${w}.${type} ${w}w`).join(", ");

/** Every rendered picture goes through here, so "3D tasvir" can never be forgotten. */
export function RenderImage({ id, phoneId, alt, sizes, priority, cover, label = "corner", caption, className }: RenderImageProps) {
  const wide = findRender(id);
  if (!wide) return null;
  const phone = phoneId ? findRender(phoneId) : null;
  const image = (
    <picture>
      {phone
        ? (["avif", "webp"] as const).map((type) => (
            <source
              key={type}
              media="(max-width: 767px)"
              type={`image/${type}`}
              srcSet={files(phone.id, phone.widths, type)}
              sizes={sizes}
              width={phone.width}
              height={phone.height}
            />
          ))
        : null}
      <source type="image/avif" srcSet={files(id, wide.widths, "avif")} sizes={sizes} />
      {/* The files are already made in every size and format. */}
      <img
        src={`/render/${id}/${wide.widths.at(-1)}.webp`}
        srcSet={files(id, wide.widths, "webp")}
        sizes={sizes}
        width={wide.width}
        height={wide.height}
        alt={alt}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding="async"
        style={{ backgroundColor: wide.color }}
        className={cover ? "absolute inset-0 h-full w-full object-cover" : "h-auto w-full"}
      />
    </picture>
  );
  return (
    <figure className={cx("relative", className)}>
      {image}
      <figcaption
        className={
          label === "corner"
            ? "absolute bottom-2 right-2 rounded-sm bg-graphite-deep/70 px-2 py-0.5 text-sm text-paper"
            : "mt-2 flex flex-wrap justify-between gap-x-4 text-sm text-graphite-soft"
        }
      >
        {caption}
        <span>{t.common.render}</span>
      </figcaption>
    </figure>
  );
}
