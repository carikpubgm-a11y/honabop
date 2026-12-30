import type { WorkshopRepository } from "@/lib/contracts";
import { dataMode } from "./mode";
import { supabase } from "./supabase";
import { createDemoWorkshop } from "./workshop-demo";
import { createSupabaseWorkshop } from "./workshop-supabase";

let workshop: WorkshopRepository | undefined;

/** Remnants, calendar, the maker's shop and demo requests. Call it in the browser, from an effect or an event handler. */
export function getWorkshop(): WorkshopRepository {
  workshop ??= dataMode === "supabase" ? createSupabaseWorkshop(supabase) : createDemoWorkshop(() => window.localStorage);
  return workshop;
}
