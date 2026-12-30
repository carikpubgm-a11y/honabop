import type { HardwareItem, HardwarePlace, HardwareType } from "@/lib/contracts";

type Box = HardwarePlace["box"];

/** Turned and driven in along its axis. Everything else is a fitting drawn as its box. */
const ROUND = new Set<HardwareType>([
  "confirmat", "dowel", "cam", "shelf-pin", "hinge-screw", "slide-screw", "handle-screw", "rail-holder-screw", "back-nail", "leg-screw", "wall-bracket-screw", "unit-bolt", "worktop-screw", "board-screw",
]);
export const isRound = (type: HardwareType) => ROUND.has(type);

/** A runner is this thick: the space the engine leaves beside a drawer. */
const RUNNER = 13;

/** The room of one place. A pair of runners is two boxes, one on each side of its drawer. */
export function boxesOf(item: Pick<HardwareItem, "type">, { box }: Pick<HardwarePlace, "box">): Box[] {
  if (item.type !== "slide-pair" || box.w <= RUNNER * 2) return [box];
  return [
    { ...box, w: RUNNER },
    { ...box, x: box.x + box.w - RUNNER, w: RUNNER },
  ];
}

/** Without I, O and Q: they look like 1 and 0. */
const LETTERS = "ABCDEFGHJKLMNPRSTUVWXYZ";
/** Letters of the fastener list: A, B, C, ... the same on screen and on paper. */
export const letterOf = (index: number) => LETTERS[index % LETTERS.length]! + (index >= LETTERS.length ? String(Math.floor(index / LETTERS.length)) : "");
