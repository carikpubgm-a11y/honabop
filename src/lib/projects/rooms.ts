import { z } from "zod";
import { roomPlanSchema, type Design } from "@/lib/contracts";
import { buildFurniture } from "@/lib/engine";
import { readJson, writeJson } from "./storage";

/**
 * Room plans of this browser. A plan is a `RoomPlan` of the contracts plus two
 * things the contract does not know yet, so any reader of the contract still
 * understands it: how a door opens, and places taken by the customer's own
 * things (a bed, a sofa), which nobody here makes or prices.
 */
const mm = z.number().int();

/** Seen from inside: hinges on the left, on the right, or the door opens out of the room. */
export const swingSchema = z.enum(["left", "right", "out"]);
export type Swing = z.infer<typeof swingSchema>;

export const openingSchema = roomPlanSchema.shape.openings.element.extend({ swing: swingSchema.optional() });
export type Opening = z.infer<typeof openingSchema>;

export const TAKEN_LIMITS = { width: { min: 200, max: 5000 }, depth: { min: 200, max: 5000 }, height: { min: 50, max: 3000 } } as const;
const within = ({ min, max }: { min: number; max: number }) => mm.min(min).max(max);
export const takenSchema = z.object({
  id: z.string().min(1).max(60),
  name: z.string().trim().min(1).max(80),
  /** Middle on the floor, like an item. */
  x: mm,
  y: mm,
  /** As it lies in the plan: `width` along the far wall, `depth` along the side walls. */
  width: within(TAKEN_LIMITS.width),
  depth: within(TAKEN_LIMITS.depth),
  height: within(TAKEN_LIMITS.height),
});
export type Taken = z.infer<typeof takenSchema>;

export const planSchema = roomPlanSchema.extend({
  openings: z.array(openingSchema).max(12),
  taken: z.array(takenSchema).max(20).default([]),
});
export type Plan = z.infer<typeof planSchema>;
export type PlanItem = Plan["items"][number];

/** Under "projects", so the privacy page counts and deletes it with the customer's furniture. */
export const ROOMS_KEY = "xonabop.projects.rooms.v1";
const AWAY_KEY = "xonabop.projects.rooms.away.v1";
export const MAX_ROOMS = 8;

function parse(): { plans: Plan[]; unreadable: unknown[] } {
  const raw = readJson(ROOMS_KEY);
  const plans: Plan[] = [];
  const unreadable: unknown[] = [];
  for (const entry of Array.isArray(raw) ? raw : []) {
    const plan = planSchema.safeParse(entry).data;
    if (plan) plans.push(plan);
    else unreadable.push(entry);
  }
  return { plans, unreadable };
}

/** The last changed first. A damaged entry stays in storage and does not hide the others. */
export const loadRooms = (): Plan[] => parse().plans.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

export function saveRoom(plan: Plan): boolean {
  const { plans, unreadable } = parse();
  const known = plans.some(({ id }) => id === plan.id);
  if (!known && plans.length >= MAX_ROOMS) return false;
  return writeJson(ROOMS_KEY, [...(known ? plans.map((old) => (old.id === plan.id ? plan : old)) : [...plans, plan]), ...unreadable]);
}

export function removeRoom(id: string): boolean {
  const { plans, unreadable } = parse();
  return writeJson(ROOMS_KEY, [...plans.filter((plan) => plan.id !== id), ...unreadable]);
}

/** Rules may have changed since it was saved: what the engine no longer builds cannot be drawn. */
export function split(plan: Plan): { plan: Plan; lost: PlanItem[] } {
  const lost = plan.items.filter(({ spec }) => !buildFurniture(spec).ok);
  return lost.length === 0 ? { plan, lost } : { plan: { ...plan, items: plan.items.filter((item) => !lost.includes(item)) }, lost };
}

/** Which piece was opened in the constructor, so that its new shape comes back into the room. For this tab only. */
const awaySchema = z.object({ plan: z.string(), item: z.string() });
export type Away = z.infer<typeof awaySchema>;
export function setAway(away: Away | null) {
  try {
    if (away) window.sessionStorage.setItem(AWAY_KEY, JSON.stringify(away));
    else window.sessionStorage.removeItem(AWAY_KEY);
  } catch {
    // Then the piece simply stays as it was.
  }
}
export function loadAway(): Away | null {
  try {
    return awaySchema.safeParse(JSON.parse(window.sessionStorage.getItem(AWAY_KEY) ?? "null")).data ?? null;
  } catch {
    return null;
  }
}

export const designOf = ({ spec, selection }: Design): Design => ({ spec, selection });
