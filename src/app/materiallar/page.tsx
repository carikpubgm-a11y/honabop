import type { Metadata } from "next";
import { findSample, samples } from "@/content/samples";
import { shareImage } from "@/features/katalog/share-image";
import { MaterialsPage } from "@/features/materiallar/MaterialsPage";
import { t } from "@/lib/i18n";

const { metaTitle: title, metaDescription: description } = t.katalog.materials;

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/materiallar" },
  openGraph: { title, description, type: "website", locale: "uz_UZ", images: shareImage(findSample("shpon-kechki-shkaf") ?? samples[0] ?? null) },
};

export default async function Page({ searchParams }: { searchParams: Promise<unknown> }) {
  await searchParams;
  return <MaterialsPage />;
}
