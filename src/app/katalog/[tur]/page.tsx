import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { faceOf } from "@/features/katalog/CatalogPage";
import { KindPage } from "@/features/katalog/KindPage";
import { cheapestOf, samplesOf } from "@/features/katalog/facts";
import { shareImage } from "@/features/katalog/share-image";
import { KIND_SLUGS, kindFromSlug } from "@/lib/contracts";
import { readyKinds } from "@/lib/engine";
import { formatSom } from "@/lib/format";
import { t } from "@/lib/i18n";

interface PageProps {
  params: Promise<{ tur: string }>;
  searchParams: Promise<unknown>;
}

const kindOfPage = async ({ params }: Pick<PageProps, "params">) => {
  const kind = kindFromSlug((await params).tur);
  return kind && readyKinds.includes(kind) ? kind : null;
};

export async function generateMetadata(props: PageProps): Promise<Metadata> {
  const kind = await kindOfPage(props);
  const cheapest = kind && cheapestOf(kind);
  if (!kind || !cheapest) return { title: t.katalog.missing.kind.title, robots: { index: false } };
  const words = t.katalog.kindPage;
  const name = t.katalog.kinds[kind].short;
  const title = words.metaTitle(name);
  const description = words.metaDescription(name, samplesOf(kind).length, formatSom(cheapest.quote.total));
  return {
    title,
    description,
    alternates: { canonical: `/katalog/${KIND_SLUGS[kind]}` },
    openGraph: { title, description, type: "website", locale: "uz_UZ", images: shareImage(faceOf(kind)) },
  };
}

export default async function Page(props: PageProps) {
  const kind = await kindOfPage(props);
  if (!kind) notFound();
  // The filter is in the address: the first picture of the page is already the filtered one.
  await props.searchParams;
  return <KindPage kind={kind} />;
}
