// Temporary stand-in, deleted once wt/engine is merged.
import {
  DEFAULT_SHEET, LEAD_DAYS, MATERIALS, VARIANTS,
  type BuildResult, type CutItem, type Engine, type Part, type PriceEntry,
} from "@/lib/contracts";

const T = 16;
const bare = { a1: 0, a2: 0, b1: 0, b2: 0 };

export const buildWardrobe: Engine["buildWardrobe"] = (spec): BuildResult => {
  const n = spec.sections.length;
  const inner = Math.floor((spec.width - (n + 1) * T) / n);
  const ok = inner >= 200;
  const parts: Part[] = [];
  const cutList: CutItem[] = [];
  const add = (name: CutItem["name"], role: CutItem["role"], a: number, b: number, qty: number) =>
    cutList.push({ name, role, a, b, cutA: a, cutB: b, edges: { ...bare, a1: role === "back" ? 0 : 2 }, qty, partIds: [] });
  if (ok) {
    parts.push({ id: "side-1", name: "side", role: "body", x: 0, y: 0, z: 0, w: T, h: spec.height, d: spec.depth, grain: "y" });
    add("side", "body", spec.height, spec.depth, 2);
    add("top", "body", spec.width - 2 * T, spec.depth, 1);
    add("bottom", "body", spec.width - 2 * T, spec.depth, 1);
    if (n > 1) add("divider", "body", spec.height - 112, spec.depth, n - 1);
    add("shelf", "body", inner, spec.depth - 20, n * 4);
    add("back", "back", spec.height - 80, Math.min(spec.width, 1800), 1);
    if (spec.doors) add("door", "door", spec.height - 84, Math.floor((spec.width - (n + 1) * 3) / n), n);
  }
  return {
    spec, ok, parts, cutList,
    hardware: { hinges: spec.doors ? n * 4 : 0, slides: 0, handles: spec.doors ? n : 0, rails: 0 },
    edgeMm: { body: 20_000, front: 10_000 },
    sectionWidths: spec.sections.map(() => inner),
    errors: ok ? [] : [{ code: "section-too-narrow", message: "Boʻlim juda tor.", fix: "Boʻlimlar sonini kamaytiring." }],
    warnings: [],
  };
};

export const checkFit: Engine["checkFit"] = (room, spec) => ({
  errors:
    spec.width > Math.min(...room.widths) || spec.height > Math.min(...room.heights) || spec.depth > room.depth
      ? [{ code: "exceeds-room", message: "Shkaf joyga sigʻmaydi.", fix: "Oʻlchamni kichraytiring." }]
      : [],
  warnings: [],
});

export const specForSelection: Engine["specForSelection"] = (spec, s) =>
  VARIANTS[s.tier][s.variant].door === null ? { ...spec, doors: false } : spec;

export const nestSheets: Engine["nestSheets"] = (pieces, sheet) => {
  const sheets: { placements: { x: number; y: number; w: number; h: number; rotated: boolean; id: string; label: string; a: number; b: number; orderRef?: string }[] }[] = [];
  let x = sheet.trim, y = sheet.trim, row = 0;
  for (const p of [...pieces].sort((p, q) => q.b - p.b)) {
    if (x + p.a > sheet.length - sheet.trim) { x = sheet.trim; y += row + sheet.kerf; row = 0; }
    if (!sheets.length || y + p.b > sheet.width - sheet.trim) { sheets.push({ placements: [] }); x = sheet.trim; y = sheet.trim; row = 0; }
    sheets.at(-1)!.placements.push({ ...p, x, y, w: p.a, h: p.b, rotated: false });
    x += p.a + sheet.kerf;
    row = Math.max(row, p.b);
  }
  const used = pieces.reduce((s, p) => s + p.a * p.b, 0);
  return { sheet, sheets, unplaced: [], waste: sheets.length ? 1 - used / (sheets.length * sheet.length * sheet.width) : 0 };
};

export const planCutting: Engine["planCutting"] = (items, sheet = DEFAULT_SHEET) => {
  const byMaterial = new Map<keyof typeof MATERIALS, Parameters<Engine["nestSheets"]>[0]>();
  for (const item of items)
    for (const cut of item.cutList) {
      const v = VARIANTS[item.selection.tier][item.selection.variant];
      const material = cut.role === "back" ? "hdf" : v[cut.role];
      if (!material || MATERIALS[material].unit !== "sheet") continue;
      const list = byMaterial.get(material) ?? [];
      for (let i = 0; i < cut.qty; i++)
        list.push({ id: `${item.orderRef ?? ""}/${cut.name}-${cut.cutA}x${cut.cutB}-${i}`, label: cut.name, a: cut.cutA, b: cut.cutB, orderRef: item.orderRef });
      byMaterial.set(material, list);
    }
  return [...byMaterial].map(([material, pieces]) => ({ material, nest: nestSheets(pieces, sheet) }));
};

export const quote: Engine["quote"] = (build, prices, selection, queueDays = 0) => {
  const plans = planCutting([{ cutList: build.cutList, selection }]);
  const lines = plans.map((p) => ({
    key: "sheets" as const, material: p.material, qty: p.nest.sheets.length, unit: "sheet" as const,
    amount: p.nest.sheets.length * prices.materials[p.material].amount,
  }));
  const goods = lines.reduce((s, l) => s + l.amount, 0);
  const all = [
    ...lines,
    { key: "labor" as const, qty: prices.laborPercent, unit: "percent" as const, amount: Math.round((goods * prices.laborPercent) / 100) },
    { key: "delivery" as const, qty: 1, unit: "job" as const, amount: prices.delivery.amount },
    { key: "installation" as const, qty: 1, unit: "job" as const, amount: prices.installation.amount },
  ];
  return {
    selection, lines: all, total: all.reduce((s, l) => s + l.amount, 0),
    leadDays: LEAD_DAYS[selection.tier] + queueDays,
    sheetCount: plans.reduce((s, p) => s + p.nest.sheets.length, 0), isSample: !prices.confirmed,
  };
};

export const samplePriceList: Engine["samplePriceList"] = () => {
  const e = (amount: number): PriceEntry => ({ amount, updatedAt: null, supplier: "" });
  const hw = (k: number) => ({ hinge: e(9_000 * k), slidePair: e(45_000 * k), handle: e(15_000 * k) });
  return {
    materials: {
      "ldsp-white": e(420_000), "ldsp-oak": e(520_000), "mdf-film-matte": e(780_000), "mdf-film-oak": e(820_000),
      mirror: e(260_000), "mdf-painted": e(1_500_000), "veneer-oak": e(1_900_000), "glass-alu": e(900_000), hdf: e(35_000),
    },
    hardware: { economy: hw(1), medium: hw(2), premium: hw(4) },
    rail: e(40_000), edgeBody: e(3_000), edgeFront: e(8_000), cutting: e(60_000),
    laborPercent: 35, delivery: e(200_000), installation: e(300_000), confirmed: false,
  };
};
