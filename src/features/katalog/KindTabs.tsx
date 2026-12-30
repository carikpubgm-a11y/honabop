import Link from "next/link";
import { FURNITURE_KINDS, KIND_SLUGS, type FurnitureKind } from "@/lib/contracts";
import { readyKinds } from "@/lib/engine";
import { cx } from "@/lib/cx";
import { t } from "@/lib/i18n";

/** The same row on every page of the catalogue: everything, then each kind. */
export function KindTabs({ current }: { current: FurnitureKind | "all" | null }) {
  const text = t.katalog;
  const tabs = [
    { key: "all", href: "/namunalar", name: text.kindPage.all },
    ...FURNITURE_KINDS.filter((kind) => readyKinds.includes(kind)).map((kind) => ({ key: kind, href: `/katalog/${KIND_SLUGS[kind]}`, name: text.kinds[kind].short })),
  ];
  return (
    <nav aria-label={text.kindPage.others} className="overflow-x-auto border-b border-line">
      <ul className="page-x flex w-max gap-7 md:w-full">
        {tabs.map(({ key, href, name }) => (
          <li key={key}>
            <Link
              href={href}
              aria-current={key === current ? "page" : undefined}
              className={cx("inline-flex min-h-12 items-center border-b-3 whitespace-nowrap", key === current ? "border-graphite font-semibold" : "border-transparent text-graphite-soft hover:text-graphite")}
            >
              {name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
