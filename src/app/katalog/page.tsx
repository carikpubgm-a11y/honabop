import type { Metadata } from "next";
import { CatalogPage } from "@/features/katalog/CatalogPage";
import { faceOf } from "@/features/katalog/faces";
import { shareImage } from "@/features/katalog/share-image";
import { t } from "@/lib/i18n";

const { metaTitle: title, metaDescription: description } = t.katalog.index;

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/katalog" },
  openGraph: { title, description, type: "website", locale: "uz_UZ", images: shareImage(faceOf("wardrobe")) },
};

export default function Page() {
  return <CatalogPage />;
}
