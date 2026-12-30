import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ButtonLink } from "@/components/ui";
import { Constructor } from "@/features/konstruktor";
import { FURNITURE_KINDS, KIND_SLUGS, kindFromSlug } from "@/lib/contracts";
import { readyKinds } from "@/lib/engine";
import { t } from "@/lib/i18n";

const text = t.konstruktor;
interface PageProps {
  params: Promise<{ tur: string }>;
}

export const dynamicParams = false;
export const generateStaticParams = () => FURNITURE_KINDS.map((kind) => ({ tur: KIND_SLUGS[kind] }));

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const kind = kindFromSlug((await params).tur);
  if (!kind) return {};
  return { title: text.metaTitle(text.kinds[kind]), ...(!readyKinds.includes(kind) && { robots: { index: false } }) };
}

export default async function Page({ params }: PageProps) {
  const kind = kindFromSlug((await params).tur);
  if (!kind) notFound();
  if (kind === "wardrobe" && readyKinds.includes(kind)) return <Constructor claude={Boolean(process.env.ANTHROPIC_API_KEY)} />;
  return (
    <main id="main" className="mx-auto grid min-h-svh max-w-2xl content-center justify-items-start gap-6 px-5 py-16">
      <h1 className="text-title">{text.soon.title(text.kinds[kind])}</h1>
      <p className="max-w-xl text-lg text-graphite-soft">{text.soon.text}</p>
      <ButtonLink href={`/konstruktor/${KIND_SLUGS.wardrobe}`}>{text.soon.action}</ButtonLink>
    </main>
  );
}
