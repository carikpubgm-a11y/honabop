import type { Metadata } from "next";
import { MakerRules } from "@/features/maker";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t.maker.rules.title };

export default function Page() {
  return <MakerRules />;
}
