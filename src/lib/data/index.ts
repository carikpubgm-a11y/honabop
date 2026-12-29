import type { Repository } from "@/lib/contracts";
import { createDemoRepository } from "./demo";
import { dataMode } from "./mode";
import { createSupabaseRepository } from "./supabase";

let repository: Repository | undefined;

/** Call it in the browser, from an effect or an event handler. */
export function getRepository(): Repository {
  repository ??= dataMode === "supabase" ? createSupabaseRepository() : createDemoRepository(() => window.localStorage);
  return repository;
}
