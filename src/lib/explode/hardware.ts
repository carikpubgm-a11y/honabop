import type { Anchor, FurnitureBuild, HardwareItem, HardwarePlace, Part } from "@/lib/contracts";
import type { Move } from "./parts";

/** Air between a fastener and the hole it came out of, mm. */
const CLEAR = 28;

type Shift = readonly [number, number, number];
interface Carrier {
  move: Move;
  /** Set for a fastener that sits on another fastener. */
  place?: HardwarePlace;
}

/**
 * A fastener slides out along its own hole and travels with the board the hole
 * is in: same window, so it stays in line with the hole the whole way.
 */
export function hardwareMoves(build: FurnitureBuild, parts: ReadonlyMap<string, Move>): Map<string, Move> {
  const partOf = new Map(build.parts.map((p) => [p.id, p]));
  const known = new Map<string, { item: HardwareItem; place: HardwarePlace }>();
  for (const item of build.hardwareItems) for (const place of item.places) known.set(place.id, { item, place });
  const moves = new Map<string, Move>();

  const carrierOf = (anchor: Anchor | undefined, trail: string[]): Carrier | null => {
    if (anchor?.kind === "part") {
      const move = parts.get(anchor.id);
      return move ? { move } : null;
    }
    if (anchor?.kind === "place" && known.has(anchor.id) && !trail.includes(anchor.id)) {
      return { move: moveOf(anchor.id, trail), place: known.get(anchor.id)!.place };
    }
    return null;
  };

  const moveOf = (id: string, trail: string[] = []): Move => {
    const done = moves.get(id);
    if (done) return done;
    const { item, place } = known.get(id)!;
    const next = [...trail, id];
    const [head, tip] = place.joins;
    const along = (mm: number): Shift => [-place.axis[0] * mm, -place.axis[1] * mm, -place.axis[2] * mm];
    const make = (carrier: Carrier | null, shift: Shift): Move => {
      const base = carrier?.move ?? { offset: [0, 0, 0] as [number, number, number], from: 0.26, to: 0.92 };
      return {
        offset: [Math.round(base.offset[0] + shift[0]), Math.round(base.offset[1] + shift[1]), Math.round(base.offset[2] + shift[2])],
        from: base.from,
        to: base.to,
      };
    };
    const joined = place.joins.flatMap((a) => (a.kind === "part" && partOf.has(a.id) ? [partOf.get(a.id)!] : []));
    const named = (...names: Part["name"][]) => joined.find((p) => names.includes(p.name));
    const onPart = (part: Part | undefined) => (part ? carrierOf({ kind: "part", id: part.id }, next) : null);
    const either = carrierOf(head, next) ?? carrierOf(tip, next);
    const length = item.length;

    const move = ((): Move => {
      switch (item.type) {
        // Half of it sits in each board. It stays with the edge it was glued into.
        case "dowel":
          return make(carrierOf(tip, next) ?? either, along(length / 2 + CLEAR));
        case "shelf-pin": {
          const wall = joined.find((p) => p.name !== "shelf");
          return make(onPart(wall) ?? either, along(length + CLEAR));
        }
        case "hinge": {
          const door = named("door");
          return make(onPart(door) ?? either, [0, 0, door ? -95 : 0]);
        }
        // Runners stay in front of the opening the drawer has left.
        case "slide-pair": {
          const drawer = named("drawer-side", "drawer-bottom", "drawer-front");
          const wall = joined.find((p) => p !== drawer);
          const from = onPart(wall);
          const own = drawer ? parts.get(drawer.id) : undefined;
          const depth = wall?.d ?? length;
          if (!own) return make(either, [0, 0, depth * 0.3]);
          const centre = drawer!.name === "drawer-side" ? centreOffset(build, drawer!, parts) : own.offset[0];
          return { offset: [centre, own.offset[1] - drawerDrop(drawer!), Math.round(depth * 0.32)], from: (from?.move ?? own).from, to: (from?.move ?? own).to };
        }
        // Off the end of the rail, with room for its screws in between.
        case "rail-holder":
          return make(onPart(named("rail")) ?? either, along(-2 * CLEAR));
        case "leg":
          return make(either, [0, -120, 0]);
        // Half way between the board and the leg, or the leg would hide it.
        case "leg-screw":
          return make(onPart(joined[0]) ?? either, [0, -(length + 45), 0]);
        // Drilled into the face of a board: out of that face, with its bolt.
        case "cam": {
          const board = joined[0];
          return make(either, board ? outOf(place.box, board, item.length / 2 + CLEAR) : along(length + CLEAR));
        }
        // In front of the face it is on, though its screws come from the board behind.
        case "handle":
          return make(onPart(named("door", "drawer-front")) ?? either, along(2 * CLEAR));
        case "wall-bracket":
          return make(either, along(120));
        default:
          return make(either, along((head.kind === "place" || tip.kind === "place" ? length * 0.4 : length) + CLEAR));
      }
    })();
    moves.set(id, move);
    return move;
  };

  for (const id of known.keys()) moveOf(id);
  return moves;
}

/** Straight out of the face of a board in which a flat thing lies. */
function outOf(box: HardwarePlace["box"], board: Part, clear: number): Shift {
  const thin = ([["w", 0], ["h", 1], ["d", 2]] as const).reduce((best, one) => (board[one[0]] < board[best[0]] ? one : best));
  const [size, axis] = thin;
  const at = (["x", "y", "z"] as const)[axis];
  const low = box[at] - board[at] < board[at] + board[size] - box[at] - box[size] + 0.01;
  const shift: [number, number, number] = [0, 0, 0];
  shift[axis] = (low ? -1 : 1) * (box[size] + clear);
  return shift;
}

/** Drawer sides also open to the left and right; the runner pair keeps the middle of its drawer. */
function centreOffset(build: FurnitureBuild, side: Part, moves: ReadonlyMap<string, Move>): number {
  const own = build.parts.filter((p) => p.name === "drawer-side" && p.section === side.section && p.drawer === side.drawer && p.unit === side.unit);
  return Math.round(own.reduce((sum, p) => sum + moves.get(p.id)!.offset[0], 0) / own.length);
}

/** Only the bottom board has a drop of its own inside a drawer. */
const drawerDrop = (part: Part) => (part.name === "drawer-bottom" ? -45 : 0);
