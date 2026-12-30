import { z } from "zod";
import { isWardrobe, kindOf, sectionKindSchema, type AssistantReply, type FurnitureSpec, type Issue } from "@/lib/contracts";
import { place, setSectionKind, splitSection, removeSection, addShelf, attempt, type Outcome } from "@/features/konstruktor/logic/edit";
import { formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";

const text = t.konstruktor.assistant;

/**
 * What an assistant may ask for. Never a spec and never a price: every wish
 * goes through the same functions as the visitor's own finger, and the engine
 * decides what comes out.
 */
export const proposalSchema = z.object({
  width: z.number().int().nullable(),
  height: z.number().int().nullable(),
  depth: z.number().int().nullable(),
  mount: z.enum(["freestanding", "wall-to-wall"]).nullable(),
  doors: z.boolean().nullable(),
  /** The whole inside, left to right. Wardrobes only. */
  sections: z.array(sectionKindSchema).min(1).max(6).nullable(),
  /** Single steps, 1 is the leftmost section. */
  steps: z
    .array(z.object({ action: z.enum(["shelves", "rail", "drawers", "split", "remove", "add-shelf"]), section: z.number().int().min(1).max(6) }))
    .max(6),
});
export type Proposal = z.infer<typeof proposalSchema>;

export const NOTHING: Proposal = { width: null, height: null, depth: null, mount: null, doors: null, sections: null, steps: [] };

/** Carries out a proposal as far as the engine allows. */
export function carryOut(start: FurnitureSpec, wish: Proposal): Outcome {
  let spec = start;
  let reason: Issue | null = null;
  const take = (outcome: Outcome) => {
    spec = outcome.spec;
    reason ??= outcome.reason;
  };
  const sizes = () => {
    for (const axis of ["width", "height", "depth"] as const) if (wish[axis] !== null) take(place(spec, { type: "size", axis }, wish[axis]));
  };
  if (isWardrobe(spec) && wish.sections) {
    // New sections and a new width may only work together, so they are tried as one.
    const { interior: _, ...plain } = spec;
    const together = { ...plain, sections: wish.sections, width: wish.width ?? spec.width };
    const outcome = attempt(spec, together);
    if (outcome.reason) {
      sizes();
      const { interior: __, ...sized } = spec;
      take(attempt(spec, { ...sized, sections: wish.sections }));
    } else spec = outcome.spec;
  }
  sizes();
  for (const { action, section } of isWardrobe(spec) ? wish.steps : []) {
    if (!isWardrobe(spec)) break;
    const at = section - 1;
    if (at >= spec.sections.length) continue;
    if (action === "split") take(splitSection(spec, at));
    else if (action === "remove") take(removeSection(spec, at));
    else if (action === "add-shelf") take(addShelf(spec, at));
    else take(setSectionKind(spec, at, action));
  }
  if (wish.mount && wish.mount !== spec.mount) take(attempt(spec, { ...spec, mount: wish.mount }));
  if (wish.doors !== null && isWardrobe(spec) && wish.doors !== spec.doors) take(attempt(spec, { ...spec, doors: wish.doors }));
  return { spec, reason };
}

/** What was built, in the engine's numbers, with its reason when it is not what was asked. */
export function describe(before: FurnitureSpec, { spec, reason }: Outcome): string {
  if (spec === before && !reason) return text.same;
  const lines = reason ? [text.limited, `${reason.message}.`, ...(reason.fix ? [`${reason.fix}.`] : [])] : [text.done];
  lines.push(text.now(formatNumber(spec.width), formatNumber(spec.height), formatNumber(spec.depth)));
  // Only when it is news: the picture may have its doors on.
  if (isWardrobe(spec) && !(isWardrobe(before) && before.sections.join() === spec.sections.join()))
    lines.push(text.inside(spec.sections.map((kind) => t.konstruktor.inside.kinds[kind].toLowerCase()).join(", ")));
  return lines.join(" ");
}

export function replyFor(before: FurnitureSpec, wish: Proposal, question?: AssistantReply["question"]): AssistantReply {
  const outcome = carryOut(before, wish);
  return { text: describe(before, outcome), ...(outcome.spec !== before && { spec: outcome.spec }), ...(question && { question }) };
}

/** The words for "not understood", with what can be asked for in this kind. */
export const lost = (spec: FurnitureSpec) => (isWardrobe(spec) ? `${text.unclear} ${text.onlyFurniture}` : text.onlySizes);

export const kindName = (spec: FurnitureSpec) => t.konstruktor.kinds[kindOf(spec)].toLowerCase();
