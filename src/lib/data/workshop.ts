import type { SupabaseClient } from "@supabase/supabase-js";
import { DataError, type WorkshopRepository } from "@/lib/contracts";
import { t } from "@/lib/i18n";
import { dataMode, supabasePublishableKey, supabaseUrl } from "./mode";
import { createDemoWorkshop } from "./workshop-demo";
import { createSupabaseWorkshop } from "./workshop-supabase";

let workshop: WorkshopRepository | undefined;
let client: Promise<SupabaseClient> | undefined;

/**
 * The session is kept in localStorage, so a maker who signed in through
 * `./supabase` is signed in here too. One shared client would be better: that
 * needs `supabase()` exported from `./supabase`.
 */
function connect(): Promise<SupabaseClient> {
  client ??= import("@supabase/supabase-js").then(
    ({ createClient }) => createClient(supabaseUrl, supabasePublishableKey),
    () => {
      client = undefined;
      throw new DataError("network", t.maker.data.network);
    },
  );
  return client;
}

/** Remnants, calendar, the maker's shop and demo requests. Call it in the browser, from an effect or an event handler. */
export function getWorkshop(): WorkshopRepository {
  workshop ??= dataMode === "supabase" ? createSupabaseWorkshop(connect) : createDemoWorkshop(() => window.localStorage);
  return workshop;
}
