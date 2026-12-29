import type { Metadata } from "next";
import { MakerShell } from "@/features/maker";

export const metadata: Metadata = { title: "Usta kabineti", robots: { index: false } };

export default function Layout({ children }: LayoutProps<"/usta">) {
  return <MakerShell>{children}</MakerShell>;
}
