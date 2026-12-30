import type { Metadata } from "next";
import { MakerBoard } from "@/features/maker";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t.maker.shell.nav.orders };

export default function Page() {
  return <MakerBoard />;
}
