import {
  DataError,
  calendarEventSchema,
  demoRequestSchema,
  makerSiteSchema,
  remnantSchema,
  type CalendarEvent,
  type DemoRequest,
  type MakerSite,
  type Remnant,
} from "@/lib/contracts";
import { t } from "@/lib/i18n";
import type { z } from "zod";

/* What both storages must agree on. Pure, runs in the browser and on the server. */

const text = t.ustalar.data;

/** In characters of the data: URL, about 200 kB. The logo travels with every visit to the shop. */
export const LOGO_MAX_CHARS = 270_000;
const LOGO_URL = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

export type RemnantInput = Omit<Remnant, "id" | "createdAt">;
export type EventInput = Omit<CalendarEvent, "id">;
export type DemoRequestInput = Pick<DemoRequest, "name" | "phone" | "city" | "note">;

const remnantInput = remnantSchema.omit({ id: true, createdAt: true });
const eventInput = calendarEventSchema.omit({ id: true });
const demoRequestInput = demoRequestSchema.pick({ name: true, phone: true, city: true, note: true });

function parse<S extends z.ZodType>(schema: S, input: unknown, messages: Record<string, string>): z.output<S> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  throw new DataError("invalid", messages[String(result.error.issues[0]?.path[0])] ?? text.badInput);
}

export const parseRemnant = (input: unknown): RemnantInput =>
  parse(remnantInput, input, { material: text.badMaterial, a: text.badRemnantSize, b: text.badRemnantSize, qty: text.badQty, note: text.badNote });

export const parseEvent = (input: unknown): EventInput =>
  parse(eventInput, input, { date: text.badDate, time: text.badTime, title: text.badTitle, note: text.badNote });

export const parseDemoRequest = (input: unknown): DemoRequestInput =>
  parse(demoRequestInput, input, { name: text.badName, phone: text.badPhone, city: text.badCity, note: text.badNote });

export const parseDemoStatus = (input: unknown): DemoRequest["status"] => parse(demoRequestSchema.shape.status, input, {});

/** "@akmal", "t.me/akmal" or "https://t.me/akmal" -> "akmal". null when it cannot be a Telegram name. */
export function telegramName(raw: string): string | null {
  const name = raw.trim().replace(/^(?:https?:\/\/)?(?:t\.me|telegram\.me)\//i, "").replace(/^@/, "").replace(/\/$/, "");
  return /^[a-z]\w{3,31}$/i.test(name) ? name : null;
}

/** Colour, logo and links end up on a public page, so nothing but the expected shape gets through. */
export function parseSite(input: unknown): MakerSite {
  const site = parse(makerSiteSchema, input, {
    headline: text.badHeadline,
    about: text.badAbout,
    accent: text.badAccent,
    logo: text.badLogo,
    samples: text.badSamples,
    workHours: text.badHours,
    telegram: text.badTelegram,
  });
  const telegram = site.telegram === "" ? "" : telegramName(site.telegram);
  if (telegram === null) throw new DataError("invalid", text.badTelegram);
  if (site.logo && (site.logo.url.length > LOGO_MAX_CHARS || !LOGO_URL.test(site.logo.url))) throw new DataError("invalid", text.badLogo);
  if (!site.samples.every((slug) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug))) throw new DataError("invalid", text.badSamples);
  return { ...site, telegram, samples: [...new Set(site.samples)] };
}

/** By day, then all-day events, then by the clock. */
export const byTime = (a: CalendarEvent, b: CalendarEvent) =>
  a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? "") || a.title.localeCompare(b.title);

export const byNewest = (a: { createdAt: string }, b: { createdAt: string }) => b.createdAt.localeCompare(a.createdAt);
