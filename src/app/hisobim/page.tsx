import type { Metadata } from "next";
import { Account } from "@/features/hisobim";
import { t } from "@/lib/i18n";

/** One person's own things: nothing here for a search engine. */
export const metadata: Metadata = { title: t.hisobim.metaTitle, description: t.hisobim.metaDescription, robots: { index: false } };

export default function Page() {
  return <Account />;
}
