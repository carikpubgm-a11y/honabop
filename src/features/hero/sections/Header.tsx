import Link from "next/link";
import { t } from "@/lib/i18n";

const link = "inline-flex min-h-11 items-center underline-offset-4 hover:underline";

/** Lies on top of the first scene and scrolls away with the page. */
export function Header() {
  return (
    <header className="absolute inset-x-0 top-0 z-10">
      <div className="mx-auto flex max-w-[88rem] items-center justify-between gap-4 px-5 pt-3 md:px-12 md:pt-4">
        <Link href="/" className="inline-flex min-h-11 items-center text-xl font-bold tracking-tight">
          {t.common.brand}
        </Link>
        <nav aria-label={t.hero.nav.label} className="flex gap-4 font-medium sm:gap-7">
          <Link href="/demo" className={link}>
            {t.hero.nav.customer}
          </Link>
          <Link href="/usta" prefetch={false} className={link}>
            {t.hero.nav.maker}
          </Link>
        </nav>
      </div>
    </header>
  );
}
