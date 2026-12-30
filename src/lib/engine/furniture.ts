import {
  FURNITURE_KINDS,
  kindOf,
  type FurnitureBuild,
  type FurnitureKind,
  type FurnitureSpec,
  type HardwareRules,
  type SpecOf,
} from "@/lib/contracts";
import { t } from "@/lib/i18n";
import { buildBookcase } from "./kinds/bookcase";
import { buildChest } from "./kinds/chest";
import { buildDesk } from "./kinds/desk";
import { buildKitchen } from "./kinds/kitchen";
import { buildTv } from "./kinds/tv";
import { buildWalkIn } from "./kinds/walk-in";
import { buildWardrobe } from "./kinds/wardrobe";
import { rejected } from "./panels";

type Builder<K extends FurnitureKind> = (spec: SpecOf<K>, rules?: HardwareRules) => FurnitureBuild;

/** null: not finished. A kind gets its builder only after its 10 000 random orders pass. */
const BUILDERS: { [K in FurnitureKind]: Builder<K> | null } = {
  wardrobe: buildWardrobe,
  "walk-in": buildWalkIn,
  chest: buildChest,
  tv: buildTv,
  bookcase: buildBookcase,
  desk: buildDesk,
  kitchen: buildKitchen,
};

export const readyKinds: readonly FurnitureKind[] = FURNITURE_KINDS.filter((kind) => BUILDERS[kind] !== null);

export function buildFurniture(spec: FurnitureSpec, rules?: HardwareRules): FurnitureBuild {
  // Broken input goes to the wardrobe builder, which explains it instead of throwing.
  const kind = spec && Object.hasOwn(BUILDERS, kindOf(spec)) ? kindOf(spec) : "wardrobe";
  const build = BUILDERS[kind] as Builder<FurnitureKind> | null;
  if (build) return build(spec, rules);
  return rejected(spec, [{ code: "kind-not-ready", ...t.engine.issues.kindNotReady }]);
}
