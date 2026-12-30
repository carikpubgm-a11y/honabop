import type { Metadata } from "next";
import { MakerSitePage } from "@/features/maker";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t.maker.site.title };

export default function Page() {
  return <MakerSitePage />;
}
