import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminPage } from "@/features/admin";
import { adminAccess } from "@/features/admin/access";
import { dataMode } from "@/lib/data/mode";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function Page() {
  const access = adminAccess(dataMode, process.env.NODE_ENV);
  if (access === "closed") notFound();
  return <AdminPage check={access === "check"} />;
}
