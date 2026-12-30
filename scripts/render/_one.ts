import { writeFileSync } from "node:fs";
import { allShots } from "./shots";
for (const id of process.argv.slice(2)) writeFileSync(`/tmp/${id}.json`, JSON.stringify(allShots().find((s) => s.id === id)!.scene()));
