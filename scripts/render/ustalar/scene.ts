/** Writes what ustalar.py draws: the engine's cutting plan behind the first example of /ustalar. */
import { writeFileSync } from "node:fs";
import { FIRST_CHOICE, savingsOf } from "../../../src/features/ustalar/logic/savings";
import { MATERIALS } from "../../../src/lib/contracts";

const result = savingsOf(FIRST_CHOICE);
const sheet = result.together[0]!.nest.sheet;
writeFileSync(
  process.argv[2] ?? "scene.json",
  JSON.stringify({
    sheet,
    thickness: 16,
    // Bottom to top: white below, oak above.
    cut: result.together.flatMap(({ material, nest }) =>
      nest.sheets.map(({ placements }) => ({ material, pieces: placements.map(({ x, y, w, h }) => ({ x, y, w, h })) })),
    ),
    whole: result.rows.flatMap((row) => Array.from({ length: row.separately - row.together }, () => row.material)),
    colors: Object.fromEntries(Object.values(MATERIALS).map(({ id, color, accent }) => [id, { color, accent }])),
  }),
);
console.log(`${result.separately} separately, ${result.shared} together, ${result.saved} saved`);
