"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ButtonLink, Sheet } from "@/components/ui";
import { cx } from "@/lib/cx";
import { t } from "@/lib/i18n";
import { FOOTER_GROUPS, HEADER_LINKS, PAGES } from "@/lib/site-map";

const text = t.common.nav;

interface SiteHeaderProps {
  /** Colour of what lies under it: "dark" gives light letters. */
  over?: "light" | "dark";
  /** Lie on top of the first scene instead of above it. */
  floating?: boolean;
}

/** The header of every public page. Links come from `@/lib/site-map`: a page that is not ready is not here. */
export function SiteHeader({ over = "light", floating = false }: SiteHeaderProps) {
  const path = usePathname();
  const [openOn, setOpenOn] = useState<string | null>(null);
  const dark = over === "dark";
  const link = "inline-flex min-h-11 items-center underline-offset-8 decoration-2 hover:underline aria-[current=page]:underline";
  // Without catalogue pages yet, the two finished places are offered directly.
  const links = HEADER_LINKS.length > 0 ? HEADER_LINKS : [PAGES.cabinet];
  return (
    <header className={cx(floating ? "absolute inset-x-0 top-0 z-20" : "relative z-20", dark ? "text-paper" : "text-graphite")}>
      <div className="page-x flex min-h-18 items-center justify-between gap-6">
        <Link href="/" className="display inline-flex min-h-11 items-center text-[2rem]">
          {t.common.brand}
        </Link>
        <nav aria-label={text.label} className="hidden items-center gap-8 font-medium lg:flex">
          {links.map(({ href, label }) => (
            <Link key={href} href={href} prefetch={false} aria-current={path === href || path.startsWith(`${href}/`) ? "page" : undefined} className={link}>
              {label}
            </Link>
          ))}
          {PAGES.account.ready ? (
            <Link href={PAGES.account.href} prefetch={false} aria-current={path === PAGES.account.href ? "page" : undefined} className={link}>
              {PAGES.account.label}
            </Link>
          ) : null}
          <ButtonLink href={PAGES.build.href} tone={dark ? "light" : "primary"}>
            {PAGES.build.label}
          </ButtonLink>
        </nav>
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => setOpenOn(path)}
          className={cx("min-h-11 rounded-md border px-4 font-semibold lg:hidden", dark ? "border-paper/70 focus-visible:outline-paper" : "border-graphite")}
        >
          {text.menu}
        </button>
      </div>
      {/* Tied to the address: following a link closes the menu. */}
      <Sheet open={openOn === path} onClose={() => setOpenOn(null)} title={text.menu} size="full" className="ember-stage text-paper">
        <nav aria-label={text.label} className="grid gap-9 px-5 pb-12 pt-4">
          {FOOTER_GROUPS.map((group) => (
            <div key={group.title}>
              <p className="mb-2">{group.title}</p>
              <ul>
                {group.links.map(({ href, label }) => (
                  <li key={href}>
                    <Link
                      href={href}
                      prefetch={false}
                      onClick={() => setOpenOn(null)}
                      className="display flex min-h-13 items-center text-[2.6rem] focus-visible:outline-paper"
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </Sheet>
    </header>
  );
}
