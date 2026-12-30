import type { DataMode } from "@/lib/contracts";

/**
 * Who may even ask for /admin. "closed": 404 for everybody. "sample": the demo
 * data of this browser, only while developing. "check": a real login decides,
 * and the database gives nothing to anybody who is not in site_owners.
 */
export function adminAccess(mode: DataMode, nodeEnv: string | undefined): "closed" | "sample" | "check" {
  if (mode === "supabase") return "check";
  return nodeEnv === "development" ? "sample" : "closed";
}
