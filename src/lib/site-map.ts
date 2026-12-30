import { t } from "@/lib/i18n";
import { ORDER_PATH } from "@/lib/site";

const nav = t.common.nav;

interface PageLink {
  href: string;
  label: string;
  /** false: not built yet. Such a page is in no menu, no footer and no sitemap. */
  ready: boolean;
}

/** Every public page. The one list behind the header, the footer and sitemap.xml. */
export const PAGES = {
  catalog: { href: "/katalog", label: nav.catalog, ready: false },
  samples: { href: "/namunalar", label: nav.samples, ready: false },
  materials: { href: "/materiallar", label: nav.materials, ready: false },
  room: { href: "/xona", label: nav.room, ready: false },
  measure: { href: "/olchash", label: nav.measure, ready: false },
  makers: { href: "/ustalar", label: nav.makers, ready: false },
  questions: { href: "/savollar", label: nav.questions, ready: false },
  contact: { href: "/aloqa", label: nav.contact, ready: false },
  privacy: { href: "/maxfiylik", label: nav.privacy, ready: false },
  terms: { href: "/shartlar", label: nav.terms, ready: false },
  account: { href: "/hisobim", label: nav.account, ready: false },
  build: { href: ORDER_PATH, label: nav.build, ready: true },
  cabinet: { href: "/usta", label: nav.cabinet, ready: true },
} satisfies Record<string, PageLink>;
export type PageKey = keyof typeof PAGES;

const ready = (...keys: PageKey[]): PageLink[] => keys.map((key) => PAGES[key]).filter((page) => page.ready);

export const HEADER_LINKS = ready("catalog", "samples", "materials", "room", "makers");
export const FOOTER_GROUPS = [
  { title: nav.groups.customers, links: ready("build", "catalog", "samples", "materials", "room", "measure", "account") },
  { title: nav.groups.makers, links: ready("makers", "cabinet") },
  { title: nav.groups.about, links: ready("questions", "contact", "privacy", "terms") },
].filter((group) => group.links.length > 0);
