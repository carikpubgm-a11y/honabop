import type { DataMode } from "@/lib/contracts";

// Written out in full: Next.js inlines NEXT_PUBLIC_ values by their exact text.
export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
export const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "";

export const dataMode: DataMode = supabaseUrl && supabasePublishableKey ? "supabase" : "demo";
