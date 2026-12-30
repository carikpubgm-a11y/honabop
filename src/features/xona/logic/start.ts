import { findSample } from "@/content/samples";
import type { Plan } from "@/lib/projects";
import { newId } from "@/lib/data/random";
import { defaultSpec } from "@/lib/engine";
import { t } from "@/lib/i18n";
import { addItem, addTaken, moveTo, turnTo } from "./place";

const now = () => new Date().toISOString();

/** A usual bedroom with a door and a window, nothing in it. The customer writes the real sizes over it. */
export function emptyPlan(name: string): Plan {
  return {
    id: newId(),
    name,
    width: 4200,
    length: 3400,
    height: 2700,
    openings: [
      { id: newId(), kind: "window", wall: 0, offset: 1500, width: 1500, height: 1400, sill: 850 },
      { id: newId(), kind: "door", wall: 2, offset: 200, width: 800, height: 2000, sill: 0, swing: "right" },
    ],
    items: [],
    taken: [],
    updatedAt: now(),
  };
}

/** The same room furnished, to see what the page does. */
export function samplePlan(name: string): Plan {
  const { kinds } = t.konstruktor;
  let plan = emptyPlan(name);
  const wardrobe = findSample("eman-yotoqxona-shkafi")!;
  const put = (added: { plan: Plan; id: string } | null, turn: 0 | 90 | 180 | 270 | null, x: number, y: number) => {
    if (!added) return;
    plan = moveTo(turn === null ? added.plan : turnTo(added.plan, added.id, turn), added.id, { x, y });
  };
  put(addItem(plan, kinds.wardrobe, wardrobe), 270, 0, 0);
  put(addItem(plan, kinds.desk, { spec: defaultSpec("desk", { width: 1200, depth: 600 }), selection: { tier: "economy", variant: 2 } }), 180, 1500, 2800);
  put(addItem(plan, kinds.chest, { spec: defaultSpec("chest", { width: 900 }), selection: { tier: "medium", variant: 1 } }), 270, 0, 2400);
  put(addTaken(plan, t.xona.taken.kinds.bed, { width: 1600, depth: 2000, height: 500 }), null, 1450, 0);
  return plan;
}
