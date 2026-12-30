import {
  LEAD_DAYS,
  MATERIALS,
  SAMPLE_FITTINGS,
  isWardrobe,
  type FurnitureBuild,
  type CutItem,
  type PriceEntry,
  type PriceList,
  type Quote,
  type QuoteLine,
  type TierSelection,
} from "@/lib/contracts";
import { buildForSelection, materialCutList, materialOf } from "./material";
import { planCutting } from "./plan";

const areaM2 = (items: CutItem[]) => items.reduce((sum, { a, b, qty }) => sum + a * b * qty, 0) / 1e6;

export function quote(build: FurnitureBuild, priceList: PriceList, selection: TierSelection, queueDays = 0): Quote {
  // One build may be quoted in all nine variants.
  const { ok, hardware, hardwareItems, spec } = buildForSelection(build, selection);
  const { cutList, edgeMm } = materialCutList(build, selection);
  const lines: QuoteLine[] = [];
  let sheetCount = 0;
  /** Entries V1 price lists did not have: the maker may have confirmed the list before they existed. */
  const used: PriceEntry[] = [];

  if (ok) {
    for (const { material, nest } of planCutting([{ cutList, selection, spec }])) {
      const qty = nest.sheets.length;
      sheetCount += qty;
      lines.push({ key: "sheets", material, qty, unit: "sheet", amount: qty * priceList.materials[material].amount });
    }

    for (const role of ["door", "worktop"] as const) {
      const material = materialOf(role, selection, spec);
      const pieces = cutList.filter((item) => item.role === role);
      if (material === null || MATERIALS[material].unit !== "area" || pieces.length === 0) continue;
      const qty = areaM2(pieces);
      const amount = Math.round(qty * priceList.materials[material].amount);
      lines.push({ key: "area", material, qty, unit: "m2", amount });
      if (role === "worktop") used.push(priceList.materials[material]);
    }

    const hdf = areaM2(cutList.filter((item) => item.role === "back"));
    lines.push({ key: "hdf", material: "hdf", qty: hdf, unit: "m2", amount: Math.round(hdf * priceList.materials.hdf.amount) });

    lines.push({
      key: "edge",
      qty: (edgeMm.body + edgeMm.front) / 1000,
      unit: "m",
      amount: Math.round((edgeMm.body * priceList.edgeBody.amount + edgeMm.front * priceList.edgeFront.amount) / 1000),
    });

    const prices = priceList.hardware[selection.tier];
    const pieces = hardware.hinges + hardware.slides + hardware.handles + hardware.rails;
    if (pieces > 0) {
      lines.push({
        key: "hardware",
        qty: pieces,
        unit: "piece",
        amount:
          hardware.hinges * prices.hinge.amount +
          hardware.slides * prices.slidePair.amount +
          hardware.handles * prices.handle.amount +
          hardware.rails * priceList.rail.amount,
      });
    }

    // A V1 wardrobe keeps its agreed price, so its brackets are listed but not priced.
    const fitting = (type: "leg" | "wall-bracket") =>
      isWardrobe(spec) ? 0 : hardwareItems.filter((item) => item.type === type).reduce((n, item) => n + item.qty, 0);
    const [legs, brackets] = [fitting("leg"), fitting("wall-bracket")];
    if (legs + brackets > 0) {
      const { leg, wallBracket } = priceList.fittings;
      used.push(...(legs ? [leg] : []), ...(brackets ? [wallBracket] : []));
      lines.push({ key: "fittings", qty: legs + brackets, unit: "piece", amount: legs * leg.amount + brackets * wallBracket.amount });
    }

    lines.push({ key: "cutting", qty: sheetCount, unit: "sheet", amount: sheetCount * priceList.cutting.amount });
    lines.push({
      key: "labor",
      qty: priceList.laborPercent,
      unit: "percent",
      amount: Math.round((sum(lines) * priceList.laborPercent) / 100),
    });
    lines.push({ key: "delivery", qty: 1, unit: "job", amount: priceList.delivery.amount });
    lines.push({ key: "installation", qty: 1, unit: "job", amount: priceList.installation.amount });
  }

  return {
    selection,
    lines,
    total: sum(lines),
    leadDays: LEAD_DAYS[selection.tier] + queueDays,
    sheetCount,
    isSample: !priceList.confirmed || used.some((entry) => entry.updatedAt === null),
  };
}

const sum = (lines: QuoteLine[]) => lines.reduce((total, line) => total + line.amount, 0);

export function addWorkingDays(from: string, days: number): string {
  const date = new Date(`${from.slice(0, 10)}T00:00:00Z`);
  for (let left = days; left > 0; ) {
    date.setUTCDate(date.getUTCDate() + 1);
    if (date.getUTCDay() !== 0) left--;
  }
  return date.toISOString().slice(0, 10);
}

const guess = (amount: number): PriceEntry => ({ amount, updatedAt: null, supplier: "" });

/** Rough guesses, not market data: shown as "namuna narx" until the maker confirms. */
export function samplePriceList(): PriceList {
  return {
    materials: {
      "ldsp-white": guess(480_000),
      "ldsp-oak": guess(540_000),
      "mdf-film-matte": guess(850_000),
      "mdf-film-oak": guess(900_000),
      mirror: guess(320_000),
      "mdf-painted": guess(1_600_000),
      "veneer-oak": guess(1_900_000),
      "glass-alu": guess(900_000),
      hdf: guess(35_000),
      "worktop-oak": guess(420_000),
      "worktop-stone": guess(1_400_000),
    },
    hardware: {
      economy: { hinge: guess(12_000), slidePair: guess(45_000), handle: guess(15_000) },
      medium: { hinge: guess(25_000), slidePair: guess(120_000), handle: guess(30_000) },
      premium: { hinge: guess(55_000), slidePair: guess(350_000), handle: guess(70_000) },
    },
    rail: guess(40_000),
    edgeBody: guess(4_000),
    edgeFront: guess(9_000),
    cutting: guess(60_000),
    laborPercent: 40,
    delivery: guess(250_000),
    installation: guess(350_000),
    fittings: structuredClone(SAMPLE_FITTINGS),
    confirmed: false,
  };
}
