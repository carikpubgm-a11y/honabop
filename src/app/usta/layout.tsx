import type { Metadata } from "next";
import { MakerShell } from "@/features/maker";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t.common.titles.cabinet, robots: { index: false } };

export default function Layout({ children }: LayoutProps<"/usta">) {
  return <MakerShell>{children}</MakerShell>;
}
