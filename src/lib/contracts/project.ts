import { z } from "zod";
import { furnitureSpecSchema } from "./furniture";
import { tierSelectionSchema } from "./materials";

/** One piece of furniture as the customer designed it: what a share link carries. */
export const designSchema = z.object({ spec: furnitureSpecSchema, selection: tierSelectionSchema });
export type Design = z.infer<typeof designSchema>;

/** Saved in this browser under /hisobim. */
export const savedProjectSchema = designSchema.extend({
  id: z.string().min(1).max(60),
  name: z.string().trim().min(1).max(80),
  /** Sample it was started from. */
  sample: z.string().max(80).optional(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type SavedProject = z.infer<typeof savedProjectSchema>;

const mm = z.number().int();

/** Walls of the plan: 0 far, 1 right, 2 near, 3 left. */
export const roomPlanSchema = z.object({
  id: z.string().min(1).max(60),
  name: z.string().trim().min(1).max(80),
  /** Inside, wall to wall. */
  width: mm.min(1000).max(12_000),
  length: mm.min(1000).max(12_000),
  height: mm.min(2000).max(4000),
  openings: z
    .array(
      z.object({
        id: z.string().max(60),
        kind: z.enum(["door", "window"]),
        wall: z.number().int().min(0).max(3),
        /** From the left end of the wall, seen from inside. */
        offset: mm.min(0).max(12_000),
        width: mm.min(400).max(4000),
        height: mm.min(400).max(3000),
        /** Floor to the lower edge. 0 for a door. */
        sill: mm.min(0).max(2000),
      }),
    )
    .max(12),
  items: z
    .array(
      designSchema.extend({
        id: z.string().max(60),
        name: z.string().max(80),
        /** Middle of the piece on the floor, from the far left corner. */
        x: mm,
        y: mm,
        turn: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]),
      }),
    )
    .max(20),
  updatedAt: z.iso.datetime(),
});
export type RoomPlan = z.infer<typeof roomPlanSchema>;

/** Look of the room around a piece, in the browser and in the renders. */
export const roomStyleSchema = z.enum(["light", "terracotta", "sage", "night", "loft"]);
export type RoomStyle = z.infer<typeof roomStyleSchema>;

/** A ready design built by the engine. The list is `@/content/samples`. */
export interface Sample extends Design {
  slug: string;
  title: string;
  /** What it is good for, one or two honest sentences. */
  text: string;
  room: RoomStyle;
  /** Filters of the catalogue. */
  style: "zamonaviy" | "sokin" | "klassik" | "loft";
}
