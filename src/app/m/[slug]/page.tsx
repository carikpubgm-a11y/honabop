import type { Metadata } from "next";
import { Configurator } from "@/features/configurator";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t.common.titles.maker };

export default async function Page({ params }: PageProps<"/m/[slug]">) {
  const { slug } = await params;
  return <Configurator slug={slug} />;
}
