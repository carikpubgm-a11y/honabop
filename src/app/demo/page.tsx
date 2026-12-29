import type { Metadata } from "next";
import { Configurator } from "@/features/configurator";
import { DEMO_MAKER_SLUG } from "@/lib/site";

export const metadata: Metadata = { title: "Shkaf oʻlchamini kiritish" };

export default function Page() {
  return <Configurator slug={DEMO_MAKER_SLUG} />;
}
