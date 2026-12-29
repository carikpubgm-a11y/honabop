import type { Metadata } from "next";
import { Configurator } from "@/features/configurator";

export const metadata: Metadata = { title: "Shkaf buyurtma berish" };

export default async function Page({ params }: PageProps<"/m/[slug]">) {
  const { slug } = await params;
  return <Configurator slug={slug} />;
}
