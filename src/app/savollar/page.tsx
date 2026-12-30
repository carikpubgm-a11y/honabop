import type { Metadata } from "next";
import { QuestionsPage } from "@/features/pages/savollar";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t.pages.savollar.meta.title, description: t.pages.savollar.meta.description };

export default function Page() {
  return <QuestionsPage />;
}
