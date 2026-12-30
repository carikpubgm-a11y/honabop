import type { Metadata } from "next";
import { MakersPage } from "@/features/ustalar";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t.ustalar.meta.title, description: t.ustalar.meta.description };

export default function Page() {
  return <MakersPage />;
}
