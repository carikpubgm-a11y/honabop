import Link from "next/link";
import { dataMode } from "@/lib/data/mode";
import { t } from "@/lib/i18n";
import { FOOTER_GROUPS } from "@/lib/site-map";

/** The footer of every public page. */
export function SiteFooter() {
  return (
    <footer className="bg-graphite-deep text-paper print:hidden">
      <div className="page-x grid gap-x-12 gap-y-12 py-16 md:grid-cols-[1.4fr_2fr] md:py-24">
        <div>
          <p className="display text-poster">{t.common.brand}</p>
          <p className="mt-4 text-lg">{t.common.tagline}</p>
          {dataMode === "demo" ? <p className="mt-6 max-w-[34ch] text-paper/75">{t.common.demoMode}</p> : null}
        </div>
        <nav aria-label={t.common.nav.footer} className="grid grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-3">
          {FOOTER_GROUPS.map((group) => (
            <div key={group.title} className="max-sm:first:row-span-2">
              <p className="mb-2 font-semibold">{group.title}</p>
              <ul>
                {group.links.map(({ href, label }) => (
                  <li key={href}>
                    <Link
                      href={href}
                      prefetch={false}
                      className="inline-flex min-h-11 items-center text-paper/80 underline-offset-4 hover:text-paper hover:underline focus-visible:outline-paper"
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
    </footer>
  );
}
