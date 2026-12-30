import { z } from "zod";
import {
  calendarEventSchema,
  demoRequestSchema,
  makerSiteSchema,
  makerSummarySchema,
  remnantSchema,
  type CalendarEvent,
  type DemoRequest,
  type MakerSite,
  type MakerSummary,
  type Remnant,
} from "@/lib/contracts";
import type { EventInput } from "./workshop-rules";

/* Database rows as PostgREST returns them. A row that cannot be read is left out, not thrown. */

/** PostgREST writes "+00:00" where the contract wants "Z". */
const timestamp = z.union([z.string(), z.date()]).transform((v) => new Date(v).toISOString());

const remnantRow = remnantSchema.omit({ createdAt: true }).extend({ created_at: timestamp });
const eventRow = calendarEventSchema.omit({ orderId: true }).extend({ order_id: z.string().nullable() });
const requestRow = demoRequestSchema.omit({ createdAt: true }).extend({ created_at: timestamp });
const makerRow = makerSummarySchema.omit({ createdAt: true }).extend({ created_at: timestamp });
const siteRow = makerSiteSchema.omit({ workHours: true }).extend({ work_hours: z.string() });

export function rowToRemnant(row: unknown): Remnant | null {
  const { data } = remnantRow.safeParse(row);
  if (!data) return null;
  const { created_at, ...rest } = data;
  return remnantSchema.parse({ ...rest, createdAt: created_at });
}

export function rowToEvent(row: unknown): CalendarEvent | null {
  const { data } = eventRow.safeParse(row);
  if (!data) return null;
  const { order_id, ...rest } = data;
  return calendarEventSchema.parse({ ...rest, orderId: order_id });
}

export function rowToDemoRequest(row: unknown): DemoRequest | null {
  const { data } = requestRow.safeParse(row);
  if (!data) return null;
  const { created_at, ...rest } = data;
  return demoRequestSchema.parse({ ...rest, createdAt: created_at });
}

export function rowToMakerSummary(row: unknown): MakerSummary | null {
  const { data } = makerRow.safeParse(row);
  if (!data) return null;
  const { created_at, ...rest } = data;
  return { ...rest, createdAt: created_at };
}

export function rowToSite(row: unknown): MakerSite | null {
  const { data } = siteRow.safeParse(row);
  if (!data) return null;
  const { work_hours, ...rest } = data;
  return makerSiteSchema.parse({ ...rest, workHours: work_hours });
}

export const eventToRow = ({ orderId, ...rest }: EventInput) => ({ ...rest, order_id: orderId });
export const siteToRow = ({ workHours, ...rest }: MakerSite) => ({ ...rest, work_hours: workHours });
