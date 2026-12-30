import type { SupabaseClient } from "@supabase/supabase-js";
import { DataError, makerSiteSchema, type WorkshopRepository } from "@/lib/contracts";
import { t } from "@/lib/i18n";
import { errorFromBody } from "./api-error";
import { byNewest, byTime, parseDemoRequest, parseDemoStatus, parseEvent, parseRemnant, parseSite } from "./workshop-rules";
import { eventToRow, rowToDemoRequest, rowToEvent, rowToMakerSummary, rowToRemnant, rowToSite, siteToRow } from "./workshop-rows";

const text = t.ustalar.data;

function toDataError({ code }: { code?: string }): DataError {
  if (code?.startsWith("PGRST3") || code === "42501") return new DataError("unauthorized", t.maker.data.signInAgain);
  // Not one row: it was deleted, or it is not this maker's.
  if (code === "PGRST116") return new DataError("not-found", text.notFound);
  // A check, a foreign key or a malformed id: the input, not the connection.
  if (code?.startsWith("23") || code?.startsWith("22")) return new DataError("invalid", text.badInput);
  return new DataError("network", t.maker.data.network);
}

async function api(path: string, init?: RequestInit): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(path, init);
  } catch {
    throw new DataError("network", t.maker.data.network);
  }
  const body: unknown = await response.json().catch(() => undefined);
  if (!response.ok || body === undefined) throw errorFromBody(body);
  return body;
}

/**
 * Makers read and write their own rows through RLS: the database fills in whose
 * row it is and refuses anybody else's. Visitors go through our API routes.
 */
export function createSupabaseWorkshop(connect: () => Promise<SupabaseClient>): WorkshopRepository {
  function one<T>({ data, error }: { data: unknown; error: { code?: string } | null }, read: (row: unknown) => T | null): T {
    if (error) throw toDataError(error);
    const item = read(data);
    if (!item) throw new DataError("network", t.maker.data.network);
    return item;
  }

  function many<T>({ data, error }: { data: unknown[] | null; error: { code?: string } | null }, read: (row: unknown) => T | null): T[] {
    if (error) throw toDataError(error);
    return (data ?? []).flatMap((row) => read(row) ?? []);
  }

  const remove = async (name: string, id: string) => {
    const { error } = await (await connect()).from(name).delete().eq("id", id);
    if (error) throw toDataError(error);
  };

  return {
    async listRemnants() {
      return many(await (await connect()).from("remnants").select("*"), rowToRemnant).sort(byNewest);
    },
    async saveRemnant({ id, ...input }) {
      const row = parseRemnant(input);
      const remnants = (await connect()).from("remnants");
      return one(await (id === undefined ? remnants.insert(row) : remnants.update(row).eq("id", id)).select("*").single(), rowToRemnant);
    },
    deleteRemnant: (id) => remove("remnants", id),

    async listEvents(from, to) {
      return many(await (await connect()).from("calendar_events").select("*").gte("date", from).lte("date", to), rowToEvent).sort(byTime);
    },
    async saveEvent({ id, ...input }) {
      const row = eventToRow(parseEvent(input));
      const events = (await connect()).from("calendar_events");
      return one(await (id === undefined ? events.insert(row) : events.update(row).eq("id", id)).select("*").single(), rowToEvent);
    },
    deleteEvent: (id) => remove("calendar_events", id),

    async getSite(slug) {
      try {
        const site = await api(`/api/makers/${encodeURIComponent(slug)}/site`);
        return makerSiteSchema.safeParse(site).data ?? null;
      } catch (error) {
        if (error instanceof DataError && error.code === "not-found") return null;
        throw error;
      }
    },
    async saveSite(input) {
      const row = siteToRow(parseSite(input));
      return one(await (await connect()).from("maker_sites").upsert(row, { onConflict: "maker_id" }).select("*").single(), rowToSite);
    },

    async createDemoRequest(input) {
      await api("/api/demo-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parseDemoRequest(input)),
      });
    },
    async listMakers() {
      return many(await (await connect()).rpc("list_makers"), rowToMakerSummary);
    },
    async listDemoRequests() {
      return many(await (await connect()).from("demo_requests").select("*"), rowToDemoRequest).sort(byNewest);
    },
    async setDemoRequestStatus(id, status) {
      const change = { status: parseDemoStatus(status) };
      one(await (await connect()).from("demo_requests").update(change).eq("id", id).select("*").single(), rowToDemoRequest);
    },
  };
}
