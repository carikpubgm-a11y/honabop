import type { Metadata } from "next";
import { MakerReport } from "@/features/maker";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t.maker.report.title };

export default function Page() {
  return <MakerReport />;
}
