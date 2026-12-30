"use client";

import { Button } from "@/components/ui";
import { t } from "@/lib/i18n";
import type { Patch } from "./Builder";
import { workingSections, type Plan } from "./logic/plan";

/** One tap out of "too few" or "too many sections for this width". */
export function SectionFix({ plan, patch, focusId }: { plan: Plan; patch: Patch; focusId: string }) {
  const sections = workingSections(plan);
  if (!sections) return null;
  return (
    <Button
      className="mt-3"
      onClick={() => {
        patch({ sections });
        // The button disappears with the problem.
        requestAnimationFrame(() => document.getElementById(focusId)?.focus({ preventScroll: true }));
      }}
    >
      {t.configurator.inside.makeCount(sections.length)}
    </Button>
  );
}
