import { z } from "zod";
import { materialIdSchema, type MaterialId } from "./materials";
import { imageRefSchema, phoneSchema, type Customer, type Order, type OrderStatus } from "./order";

const mm = z.number().int().min(1).max(4000);

/** A usable piece left over from a sheet. */
export const remnantSchema = z.object({
  id: z.string(),
  material: materialIdSchema,
  /** `a` along the grain. */
  a: mm,
  b: mm,
  qty: z.number().int().min(1).max(100),
  note: z.string().trim().max(200),
  createdAt: z.iso.datetime(),
});
export type Remnant = z.infer<typeof remnantSchema>;

export const calendarEventSchema = z.object({
  id: z.string(),
  kind: z.enum(["measure", "delivery", "install", "other"]),
  /** YYYY-MM-DD, local. */
  date: z.iso.date(),
  /** HH:MM, or null for the whole day. */
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable(),
  orderId: z.string().nullable(),
  title: z.string().trim().min(1).max(120),
  note: z.string().trim().max(500),
  done: z.boolean(),
});
export type CalendarEvent = z.infer<typeof calendarEventSchema>;

/** The maker's own small shop, /m/[slug]. */
export const makerSiteSchema = z.object({
  headline: z.string().trim().max(80),
  about: z.string().trim().max(1000),
  /** Accent colour; text on it is chosen by contrast. */
  accent: z.string().regex(/^#[0-9a-f]{6}$/i),
  logo: imageRefSchema.nullable(),
  /** Slugs of samples to show, in order. */
  samples: z.array(z.string().max(80)).max(24),
  workHours: z.string().trim().max(80),
  telegram: z.string().trim().max(60),
});
export type MakerSite = z.infer<typeof makerSiteSchema>;

export const demoRequestSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(2).max(80),
  phone: phoneSchema,
  city: z.string().trim().max(80),
  note: z.string().trim().max(1000),
  createdAt: z.iso.datetime(),
  status: z.enum(["new", "called", "closed"]),
});
export type DemoRequest = z.infer<typeof demoRequestSchema>;

export const makerSummarySchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  city: z.string(),
  /** null: the sample maker of the demo. */
  createdAt: z.iso.datetime().nullable(),
});
export type MakerSummary = z.infer<typeof makerSummarySchema>;

/** Derived from orders, never stored: same phone is the same person. */
export interface CustomerRecord {
  phone: string;
  name: string;
  address: string;
  orders: { id: string; number: string; status: OrderStatus; total: number; createdAt: string }[];
  total: number;
}

/** Everything in the cabinet besides orders and prices. Same demo and server split as `Repository`. */
export interface WorkshopRepository {
  listRemnants(): Promise<Remnant[]>;
  saveRemnant(remnant: Omit<Remnant, "id" | "createdAt"> & { id?: string }): Promise<Remnant>;
  deleteRemnant(id: string): Promise<void>;
  listEvents(from: string, to: string): Promise<CalendarEvent[]>;
  saveEvent(event: Omit<CalendarEvent, "id"> & { id?: string }): Promise<CalendarEvent>;
  deleteEvent(id: string): Promise<void>;
  getSite(slug: string): Promise<MakerSite | null>;
  saveSite(site: MakerSite): Promise<MakerSite>;
  createDemoRequest(request: Pick<DemoRequest, "name" | "phone" | "city" | "note">): Promise<void>;
  /** Owner only: who uses the site, without prices or customers. */
  listMakers(): Promise<MakerSummary[]>;
  /** Owner only. */
  listDemoRequests(): Promise<DemoRequest[]>;
  setDemoRequestStatus(id: string, status: DemoRequest["status"]): Promise<void>;
}

export type { Customer, MaterialId, Order };
