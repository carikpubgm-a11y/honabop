"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ButtonLink, Sheet } from "@/components/ui";
import { cx } from "@/lib/cx";
import { t } from "@/lib/i18n";
import { FOOTER_GROUPS, HEADER_LINKS, PAGES } from "@/lib/site-map";

const text = t.common.nav;

const isIn = (path: string, href: string) => path === href || path.startsWith(`${href}/`);

interface SiteHeaderProps {
  /** Colour of what lies under it: "dark" gives light letters. */
  over?: "light" | "dark";
  /** Lie on top of the first scene instead of above it. */
  floating?: boolean;
}

/**
 * The header of every public page. Links come from `@/lib/site-map`: a page that is not ready is not here.
 * Once it scrolls away, a slim bar with the same links takes its place, so the way out is always on screen.
 */
export function SiteHeader({ over = "light", floating = false }: SiteHeaderProps) {
  const path = usePathname();
  const [openOn, setOpenOn] = useState<string | null>(null);
  const [past, setPast] = useState(false);
  const top = useRef<HTMLElement>(null);
  useEffect(() => {
    const watcher = new IntersectionObserver(([entry]) => setPast(!entry!.isIntersecting));
    if (top.current) watcher.observe(top.current);
    return () => watcher.disconnect();
  }, []);
  // On its own page the main button only says where one is. The first screen of the home page has a main button of its own.
  const here = path === PAGES.build.href;
  const dark = over === "dark";
  const link = "inline-flex min-h-11 items-center underline-offset-8 decoration-2 hover:underline aria-[current=page]:underline";
  // Without catalogue pages yet, the two finished places are offered directly.
  const links = HEADER_LINKS.length > 0 ? HEADER_LINKS : [PAGES.cabinet];
  const menu = (
    <>
      {links.map(({ href, label }) => (
        <Link key={href} href={href} prefetch={false} aria-current={isIn(path, href) || (href === PAGES.catalog.href && isIn(path, PAGES.samples.href)) ? "page" : undefined} className={link}>
          {label}
        </Link>
      ))}
      {PAGES.account.ready ? (
        <Link href={PAGES.account.href} prefetch={false} aria-current={path === PAGES.account.href ? "page" : undefined} className={link}>
          {PAGES.account.label}
        </Link>
      ) : null}
    </>
  );
  const menuButton = (tone: string) => (
    <button type="button" aria-haspopup="dialog" onClick={() => setOpenOn(path)} className={cx("min-h-11 rounded-md border px-4 font-semibold lg:hidden", tone)}>
      {text.menu}
    </button>
  );
  return (
    <header ref={top} className={cx(floating ? "absolute inset-x-0 top-0 z-20" : "relative z-20", dark ? "text-paper" : "text-graphite")}>
      <div className="page-x flex min-h-18 items-center justify-between gap-6">
        <Link href="/" className="display inline-flex min-h-11 items-center text-[2rem]">
          {t.common.brand}
        </Link>
        <nav aria-label={text.label} className="hidden items-center gap-8 font-medium lg:flex">
          {menu}
          <ButtonLink href={PAGES.build.href} tone={here || (path === "/" && !dark) ? "secondary" : dark ? "light" : "primary"} aria-current={here ? "page" : undefined}>
            {PAGES.build.label}
          </ButtonLink>
        </nav>
        {menuButton(dark ? "border-paper/70 focus-visible:outline-paper" : "border-graphite")}
      </div>
      {past ? (
        <div className="slide-down fixed inset-x-0 top-0 z-30 border-b border-line bg-paper text-graphite print:hidden">
          <div className="page-x flex min-h-15 items-center gap-3 lg:gap-8">
            <Link href="/" className="display mr-auto inline-flex min-h-11 items-center text-[1.75rem]">
              {t.common.brand}
            </Link>
            <nav aria-label={text.quick} className="hidden items-center gap-8 font-medium lg:flex">
              {menu}
            </nav>
            <ButtonLink href={PAGES.build.href} tone={here ? "secondary" : "primary"} aria-current={here ? "page" : undefined} className="max-sm:px-4">
              {PAGES.build.label}
            </ButtonLink>
            {menuButton("border-graphite")}
          </div>
        </div>
      ) : null}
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
