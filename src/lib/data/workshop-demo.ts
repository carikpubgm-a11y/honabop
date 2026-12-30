import { z } from "zod";
import {
  DataError,
  calendarEventSchema,
  demoRequestSchema,
  makerSiteSchema,
  remnantSchema,
  type WorkshopRepository,
} from "@/lib/contracts";
import { t } from "@/lib/i18n";
import { DEMO_MAKER_SLUG } from "@/lib/site";
import { createDemoRepository } from "./demo";
import { newId } from "./random";
import { toPublicMaker } from "./rules";
import { byNewest, byTime, parseDemoRequest, parseDemoStatus, parseEvent, parseRemnant, parseSite } from "./workshop-rules";

const text = t.ustalar.data;
const notFound = () => new DataError("not-found", text.notFound);

const KEYS = {
  remnants: "xonabop.demo.remnants",
  events: "xonabop.demo.events",
  site: "xonabop.demo.site",
  requests: "xonabop.demo.requests",
} as const;

/** Everything lives in this browser, next to the demo orders. Every call reads storage again. */
export function createDemoWorkshop(getStorage: () => Storage): WorkshopRepository {
  function read(key: string): unknown {
    try {
      return JSON.parse(getStorage().getItem(key) ?? "null");
    } catch {
      return null;
    }
  }

  function write(key: string, value: unknown) {
    let storage: Storage;
    try {
      storage = getStorage();
    } catch {
      throw new DataError("storage-full", t.maker.data.storageBlocked);
    }
    try {
      storage.setItem(key, JSON.stringify(value));
    } catch {
      throw new DataError("storage-full", text.storageFull);
    }
  }

  /** Records that no longer match the schema are kept, but not shown. */
  function collection<T extends { id: string }>(key: string, schema: z.ZodType<T>) {
    const load = () => {
      const raw = read(key);
      const items: T[] = [];
      const unreadable: unknown[] = [];
      for (const item of Array.isArray(raw) ? raw : []) {
        const result = schema.safeParse(item);
        if (result.success) items.push(result.data);
        else unreadable.push(item);
      }
      return { items, unreadable };
    };
    return {
      list: () => load().items,
      add(item: T): T {
        const { items, unreadable } = load();
        write(key, [item, ...items, ...unreadable]);
        return item;
      },
      change(id: string, patch: Partial<T>): T {
        const { items, unreadable } = load();
        const index = items.findIndex((item) => item.id === id);
        const current = items[index];
        if (!current) throw notFound();
        const next = { ...current, ...patch };
        write(key, [...items.with(index, next), ...unreadable]);
        return next;
      },
      remove(id: string) {
        const { items, unreadable } = load();
        if (items.some((item) => item.id === id)) write(key, [...items.filter((item) => item.id !== id), ...unreadable]);
      },
    };
  }

  const remnants = collection(KEYS.remnants, remnantSchema);
  const events = collection(KEYS.events, calendarEventSchema);
  const requests = collection(KEYS.requests, demoRequestSchema);

  return {
    async listRemnants() {
      return remnants.list().sort(byNewest);
    },
    async saveRemnant({ id, ...input }) {
      const remnant = parseRemnant(input);
      return id === undefined
        ? remnants.add({ ...remnant, id: newId(), createdAt: new Date().toISOString() })
        : remnants.change(id, remnant);
    },
    async deleteRemnant(id) {
      remnants.remove(id);
    },

    async listEvents(from, to) {
      return events.list().filter(({ date }) => date >= from && date <= to).sort(byTime);
    },
    async saveEvent({ id, ...input }) {
      const event = parseEvent(input);
      return id === undefined ? events.add({ ...event, id: newId() }) : events.change(id, event);
    },
    async deleteEvent(id) {
      events.remove(id);
    },

    async getSite(slug) {
      const maker = await createDemoRepository(getStorage).getCurrentMaker();
      if (slug !== DEMO_MAKER_SLUG && slug !== maker?.slug) return null;
      return makerSiteSchema.safeParse(read(KEYS.site)).data ?? null;
    },
    async saveSite(input) {
      const site = parseSite(input);
      write(KEYS.site, site);
      return site;
    },

    async createDemoRequest(input) {
      const request = parseDemoRequest(input);
      const same = requests
        .list()
        .some((r) => r.status === "new" && r.phone === request.phone && r.name === request.name && r.city === request.city && r.note === request.note);
      if (!same) requests.add({ ...request, id: newId(), createdAt: new Date().toISOString(), status: "new" });
    },
    async listMakers() {
      const maker = await createDemoRepository(getStorage).getCurrentMaker();
      return maker ? [{ ...toPublicMaker(maker), createdAt: null }] : [];
    },
    async listDemoRequests() {
      return requests.list().sort(byNewest);
    },
    async setDemoRequestStatus(id, status) {
      requests.change(id, { status: parseDemoStatus(status) });
    },
  };
}
