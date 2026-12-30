import type { Metadata } from "next";
import { MeasurePage } from "@/features/pages/olchash";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t.pages.olchash.meta.title, description: t.pages.olchash.meta.description };

export default function Page() {
  return <MeasurePage />;
}
