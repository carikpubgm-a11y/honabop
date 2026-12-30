import { findSample } from "../../src/content/samples";
import type { SavedProject } from "../../src/lib/contracts";
import { emptyPlan, samplePlan } from "../../src/features/xona/logic/start";
import { addItem, addTaken, moveTo } from "../../src/features/xona/logic/place";
import type { Plan } from "../../src/lib/projects";

const AT = "2026-12-28T10:00:00.000Z";

/** Furniture as the constructor saves it. */
export const saved = (list: [slug: string, name: string][]): SavedProject[] =>
  list.map(([slug, name], i) => {
    const { spec, selection } = findSample(slug)!;
    return { id: `p${i + 1}`, name, spec, selection, createdAt: AT, updatedAt: AT };
  });

export const PROJECTS = saved([
  ["eman-yotoqxona-shkafi", "Yotoqxona shkafi"],
  ["mat-yashil-shkaf", "Yashil variant"],
  ["sakkiz-tortmali-komod", "Komod"],
  ["ish-stoli-tortmali", "Yozuv stoli"],
  ["tokchali-tv-devor", "TV devor"],
]);

export function roomPlans(): Plan[] {
  const bedroom = { ...samplePlan("Yotoqxona"), id: "bedroom", updatedAt: AT };
  const hall = { ...emptyPlan("Mehmonxona"), id: "hall", width: 5200, length: 3600, updatedAt: "2026-12-27T10:00:00.000Z" };
  const { spec, selection } = PROJECTS[4]!;
  // Smaller ones than those on the wall of the account, so they have names of their own.
  bedroom.items = bedroom.items.map((item) => ({ ...item, name: { Komod: "Tumba", "Yozuv stoli": "Stol" }[item.name] ?? item.name }));
  const sofa = addTaken(addItem(hall, "TV devor", { spec, selection })!.plan, "Divan", { width: 900, depth: 2200, height: 850 })!;
  return [bedroom, moveTo(sofa.plan, sofa.id, { x: 2500, y: 700 })];
}

/** What the browser of a customer with work in it holds. */
export const storage = (projects: SavedProject[] = PROJECTS, plans: Plan[] = roomPlans()): Record<string, string> => ({
  "xonabop.projects.v2": JSON.stringify(projects),
  "xonabop.projects.rooms.v1": JSON.stringify(plans),
});
