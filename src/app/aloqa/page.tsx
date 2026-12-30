import type { Metadata } from "next";
import { ContactPage } from "@/features/pages/aloqa";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t.pages.aloqa.meta.title, description: t.pages.aloqa.meta.description };

export default function Page() {
  return <ContactPage />;
}
