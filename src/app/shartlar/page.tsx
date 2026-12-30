import type { Metadata } from "next";
import { TermsPage } from "@/features/pages/huquqiy/Terms";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t.pages.shartlar.meta.title, description: t.pages.shartlar.meta.description };

export default function Page() {
  return <TermsPage />;
}
