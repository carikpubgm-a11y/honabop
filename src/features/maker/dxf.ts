import type { NestPlacement } from "@/lib/contracts";
import type { PlanSheet } from "./order-work";

/*
 * DXF R12 in millimetres: the oldest and plainest kind, which every saw, router
 * and CAD program reads. Only Latin letters without marks: R12 knows no Unicode.
 */

type Pair = [code: number, value: string | number];

/** Layer names say what the lines are. The operator switches off what the machine must not cut. */
const LAYERS = { LIST: 8, DETAL: 7, QOLDIQ: 3, YOZUV: 5 } as const;
type Layer = keyof typeof LAYERS;

/** Air between two sheets in one file, mm. */
export const SHEET_GAP = 300;
/** Width of a letter of the plain DXF font, as a share of its height. */
const LETTER = 0.95;

const rectangle = (layer: Layer, x: number, y: number, w: number, h: number): Pair[] => [
  [0, "POLYLINE"], [8, layer], [66, 1], [10, 0], [20, 0], [30, 0], [70, 1],
  ...([[x, y], [x + w, y], [x + w, y + h], [x, y + h]] as const).flatMap(([px, py]): Pair[] => [[0, "VERTEX"], [8, layer], [10, px], [20, py], [30, 0]]),
  [0, "SEQEND"], [8, layer],
];

/** Centred in a box, along its longer side, as large as fits. */
function writing(value: string, x: number, y: number, w: number, h: number): Pair[] {
  const size = Math.max(4, Math.min(60, Math.min(w, h) * 0.5, (Math.max(w, h) * 0.9) / (value.length * LETTER)));
  const [cx, cy] = [x + w / 2, y + h / 2];
  return [
    [0, "TEXT"], [8, "YOZUV"], [10, cx], [20, cy], [30, 0], [40, Math.round(size * 10) / 10], [1, value], [50, h > w ? 90 : 0],
    [72, 1], [11, cx], [21, cy], [31, 0], [73, 2],
  ];
}

const plain = (value: string) => value.replaceAll("×", "x").replace(/[^\x20-\x7e]/g, "");

/**
 * Sheets side by side in one file, as on the screen: the grain runs along x.
 * The rectangles are the sawn sizes of the engine. Holes are not in it.
 */
export function sheetsDxf(sheets: PlanSheet[], labelOf: (piece: NestPlacement) => string): string {
  let left = 0;
  const entities = sheets.flatMap(({ sheet, placements, offcuts, material, index, shelf }): Pair[] => {
    const at = left;
    left += sheet.length + SHEET_GAP;
    // The screen counts down from the top edge, DXF up from the bottom one.
    const box = ({ x, y, w, h }: { x: number; y: number; w: number; h: number }) => [at + x, sheet.width - y - h, w, h] as const;
    return [
      ...rectangle("LIST", at, 0, sheet.length, sheet.width),
      ...writing(plain(`${material} ${shelf ? "QOLDIQ" : "LIST"} ${index}`), at, sheet.width + 40, sheet.length, 100),
      ...offcuts.flatMap((offcut) => rectangle("QOLDIQ", ...box(offcut))),
      ...placements.flatMap((piece) => [...rectangle("DETAL", ...box(piece)), ...writing(plain(`${labelOf(piece)}  ${piece.a}x${piece.b}`), ...box(piece))]),
    ];
  });
  const pairs: Pair[] = [
    [0, "SECTION"], [2, "HEADER"], [9, "$ACADVER"], [1, "AC1009"], [0, "ENDSEC"],
    [0, "SECTION"], [2, "TABLES"], [0, "TABLE"], [2, "LAYER"], [70, Object.keys(LAYERS).length],
    ...Object.entries(LAYERS).flatMap(([name, colour]): Pair[] => [[0, "LAYER"], [2, name], [70, 0], [62, colour], [6, "CONTINUOUS"]]),
    [0, "ENDTAB"], [0, "ENDSEC"],
    [0, "SECTION"], [2, "ENTITIES"], ...entities, [0, "ENDSEC"], [0, "EOF"],
  ];
  return pairs.map(([code, value]) => `${String(code).padStart(3)}\r\n${value}\r\n`).join("");
}
