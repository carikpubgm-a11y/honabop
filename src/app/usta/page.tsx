import type { Metadata } from "next";
import { MakerDesk } from "@/features/maker";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t.maker.shell.nav.today };

export default function Page() {
  return <MakerDesk />;
}
