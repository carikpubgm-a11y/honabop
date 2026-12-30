import type { MetadataRoute } from "next";
import { samples } from "@/content/samples";
import { KIND_SLUGS } from "@/lib/contracts";
import { readyKinds } from "@/lib/engine";
import { siteUrl } from "@/lib/site";
import { PAGES } from "@/lib/site-map";

/** Finished public pages only. The cabinet and the account are nobody's search result. */
export default function sitemap(): MetadataRoute.Sitemap {
  const pages = Object.entries(PAGES)
    .filter(([key, page]) => page.ready && key !== "cabinet" && key !== "account")
    .map(([, page]) => page.href);
  const kinds = PAGES.catalog.ready ? readyKinds.map((kind) => `/katalog/${KIND_SLUGS[kind]}`) : [];
  const designs = PAGES.samples.ready ? samples.map(({ slug }) => `/namunalar/${slug}`) : [];
  return ["/", ...pages, ...kinds, ...designs].map((path) => ({ url: `${siteUrl()}${path === "/" ? "" : path}` }));
}
