import type { Metadata } from "next";
import { MakerRemnants } from "@/features/maker";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t.maker.remnants.title };

export default function Page() {
  return <MakerRemnants />;
}
