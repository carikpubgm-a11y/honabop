import type { Metadata } from "next";
import { Configurator } from "@/features/configurator";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t.common.titles.maker };

/** The order form of a maker whose /m/[slug] is a shop. Works for every maker. */
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <Configurator slug={slug} />;
}
