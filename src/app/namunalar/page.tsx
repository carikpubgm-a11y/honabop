import type { Metadata } from "next";
import { samples } from "@/content/samples";
import { shareImage } from "@/features/katalog/share-image";
import { GalleryPage } from "@/features/namunalar/GalleryPage";
import { t } from "@/lib/i18n";

const { metaTitle: title, metaDescription } = t.katalog.gallery;
const description = metaDescription(samples.length);

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/namunalar" },
  openGraph: { title, description, type: "website", locale: "uz_UZ", images: shareImage(samples[0] ?? null) },
};

export default async function Page({ searchParams }: { searchParams: Promise<unknown> }) {
  await searchParams;
  return <GalleryPage />;
}
