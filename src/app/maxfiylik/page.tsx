import type { Metadata } from "next";
import { PrivacyPage } from "@/features/pages/huquqiy/Privacy";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t.pages.maxfiylik.meta.title, description: t.pages.maxfiylik.meta.description };

export default function Page() {
  return <PrivacyPage />;
}
