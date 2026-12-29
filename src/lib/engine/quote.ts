import {
  LEAD_DAYS,
  MATERIALS,
  VARIANTS,
  type BuildResult,
  type CutItem,
  type PriceEntry,
  type PriceList,
  type Quote,
  type QuoteLine,
  type TierSelection,
  type WardrobeSpec,
} from "@/lib/contracts";
import { bandingLength, buildWardrobe } from "./build";
import { planCutting } from "./plan";

export function specForSelection(spec: WardrobeSpec, selection: TierSelection): WardrobeSpec {
  return { ...spec, doors: spec.doors && VARIANTS[selection.tier][selection.variant].door !== null };
}

const areaM2 = (items: CutItem[]) => items.reduce((sum, { a, b, qty }) => sum + a * b * qty, 0) / 1e6;

export function quote(build: BuildResult, priceList: PriceList, selection: TierSelection, queueDays = 0): Quote {
  const { door } = VARIANTS[selection.tier][selection.variant];
  // One build may be quoted in all nine variants; an open one has to lose its doors first.
  const { ok, cutList, hardware } =
    build.ok && build.spec.doors && door === null ? buildWardrobe(specForSelection(build.spec, selection)) : build;
  const lines: QuoteLine[] = [];
  let sheetCount = 0;

  if (ok) {
    for (const { material, nest } of planCutting([{ cutList, selection }])) {
      const qty = nest.sheets.length;
      sheetCount += qty;
      lines.push({ key: "sheets", material, qty, unit: "sheet", amount: qty * priceList.materials[material].amount });
    }

    const boughtDoors = door !== null && MATERIALS[door].unit === "area";
    const doors = cutList.filter((item) => item.role === "door");
    if (boughtDoors && doors.length > 0) {
      const qty = areaM2(doors);
      const amount = Math.round(qty * priceList.materials[door].amount);
      lines.push({ key: "area", material: door, qty, unit: "m2", amount });
    }

    const hdf = areaM2(cutList.filter((item) => item.role === "back"));
    lines.push({ key: "hdf", material: "hdf", qty: hdf, unit: "m2", amount: Math.round(hdf * priceList.materials.hdf.amount) });

    const bodyEdge = bandingLength(cutList.filter((item) => item.role === "body"));
    const frontEdge = bandingLength(
      cutList.filter((item) => item.role === "front" || (item.role === "door" && !boughtDoors)),
    );
    lines.push({
      key: "edge",
      qty: (bodyEdge + frontEdge) / 1000,
      unit: "m",
      amount: Math.round((bodyEdge * priceList.edgeBody.amount + frontEdge * priceList.edgeFront.amount) / 1000),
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
    isSample: !priceList.confirmed,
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
    confirmed: false,
  };
}
