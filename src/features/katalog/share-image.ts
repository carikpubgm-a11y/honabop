import type { Sample } from "@/lib/contracts";
import { t } from "@/lib/i18n";

export const SHARE_SIZE = { width: 1200, height: 630 } as const;

/** Picture for a link sent in Telegram and the like. A JPEG, made at build time by `rasm.jpg/route.ts`. */
export function shareImage(sample: Sample | null) {
  if (!sample) return [];
  const { width, height, depth } = sample.spec;
  return [{ url: `/namunalar/${sample.slug}/rasm.jpg`, ...SHARE_SIZE, alt: `${t.katalog.pictureAlt(sample.title, width, height, depth)}. ${t.common.render}` }];
}
