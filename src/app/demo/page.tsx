import type { Metadata } from "next";
import { Configurator } from "@/features/configurator";
import { DEMO_MAKER_SLUG } from "@/lib/site";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t.common.titles.demo };

export default function Page() {
  return <Configurator slug={DEMO_MAKER_SLUG} />;
}
