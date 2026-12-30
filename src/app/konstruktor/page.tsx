import type { Metadata } from "next";
import { StartPage } from "@/features/konstruktor/StartPage";
import { t } from "@/lib/i18n";

const { metaTitle: title, metaDescription: description } = t.konstruktor.start;

export const metadata: Metadata = { title, description, alternates: { canonical: "/konstruktor" } };

export default function Page() {
  return <StartPage />;
}
