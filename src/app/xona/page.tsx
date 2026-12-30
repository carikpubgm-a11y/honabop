import type { Metadata } from "next";
import { Planner } from "@/features/xona";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t.xona.metaTitle, description: t.xona.metaDescription };

export default function Page() {
  return <Planner />;
}
