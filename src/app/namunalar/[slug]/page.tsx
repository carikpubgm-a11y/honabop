import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { findSample, samples } from "@/content/samples";
import { factsOf } from "@/features/katalog/facts";
import { shareImage } from "@/features/katalog/share-image";
import { SamplePage } from "@/features/namunalar/SamplePage";
import { formatSom } from "@/lib/format";
import { t } from "@/lib/i18n";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export const generateStaticParams = () => samples.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const sample = findSample((await params).slug);
  if (!sample) return { title: t.katalog.missing.sample.title, robots: { index: false } };
  const { width, height, depth } = sample.spec;
  const words = t.katalog.sample;
  const title = words.metaTitle(sample.title);
  const description = words.metaDescription(sample.text, t.katalog.size(width, height, depth), `${formatSom(factsOf(sample).quote.total)} (${t.common.samplePrice})`);
  return {
    title,
    description,
    alternates: { canonical: `/namunalar/${sample.slug}` },
    openGraph: { title, description, type: "article", locale: "uz_UZ", images: shareImage(sample) },
  };
}

export default async function Page({ params }: PageProps) {
  const sample = findSample((await params).slug);
  if (!sample) notFound();
  return <SamplePage sample={sample} />;
}
