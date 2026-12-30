import type { FurnitureBuild, HardwareItem, HardwarePlace, HardwareType, Part, Vec3 } from "@/lib/contracts";

/**
 * Stand-in fasteners for tests of the explode plan alone: put where boards of
 * the build really touch, in the shape of `HardwareItem`. Real ones come from
 * the engine and replace these as soon as a build has any.
 */
export function withHardware(build: FurnitureBuild): FurnitureBuild {
  if (build.hardwareItems.length > 0 || !build.ok) return build;
  const items = new Map<string, HardwareItem>();
  const add = (type: HardwareType, size: string, diameter: number, length: number, place: Omit<HardwarePlace, "id" | "box"> & { box?: HardwarePlace["box"] }) => {
    const key = `${type}/${size}`;
    const item = items.get(key) ?? { key, type, size, diameter, length, qty: 0, places: [], rules: [] };
    const id = `${type}-${item.places.length + 1}`;
    const r = diameter / 2;
    const ends = [0, 1, 2].map((i) => [Math.min(0, place.axis[i]! * length) - (place.axis[i] ? 0 : r), Math.max(0, place.axis[i]! * length) + (place.axis[i] ? 0 : r)] as const);
    const box = place.box ?? {
      x: place.at[0] + ends[0]![0], y: place.at[1] + ends[1]![0], z: place.at[2] + ends[2]![0],
      w: ends[0]![1] - ends[0]![0], h: ends[1]![1] - ends[1]![0], d: ends[2]![1] - ends[2]![0],
    };
    item.places.push({ id, ...place, box });
    item.qty = item.places.length;
    items.set(key, item);
    return id;
  };
  const min = (p: Part): Vec3 => [p.x, p.y, p.z];
  const max = (p: Part): Vec3 => [p.x + p.w, p.y + p.h, p.z + p.d];
  for (const a of build.parts)
    for (const b of build.parts) {
      if (a === b || a.role === "metal" || b.role === "metal" || a.name === "door" || b.name === "door") continue;
      for (const i of [0, 1, 2] as const) {
        const size: Vec3 = [a.w, a.h, a.d];
        if (size[i] > 16) continue;
        const sign = max(a)[i] === min(b)[i] ? 1 : max(b)[i] === min(a)[i] ? -1 : 0;
        const [u, v] = [0, 1, 2].filter((k) => k !== i) as [number, number];
        const span = (k: number) => [Math.max(min(a)[k]!, min(b)[k]!), Math.min(max(a)[k]!, max(b)[k]!)] as const;
        const [su, sv] = [span(u), span(v)];
        if (sign === 0 || su[1] <= su[0] || sv[1] <= sv[0]) continue;
        const along = su[1] - su[0] > sv[1] - sv[0] ? u : v;
        const range = along === u ? su : sv;
        const other = along === u ? sv : su;
        if (range[1] - range[0] < 120) continue;
        for (const share of [0.15, 0.85]) {
          const at = [0, 0, 0];
          at[i] = sign === 1 ? min(a)[i]! : max(a)[i]!;
          at[along] = range[0] + share * (range[1] - range[0]);
          at[along === u ? v : u] = (other[0] + other[1]) / 2;
          const axis = [0, 0, 0];
          axis[i] = sign;
          const place = { joins: [{ kind: "part", id: a.id }, { kind: "part", id: b.id }] as const, at: at as unknown as Vec3, axis: axis as unknown as Vec3, section: b.section, drawer: b.drawer };
          if (a.role === "back") add("back-nail", "2×25", 2, 25, place);
          else if (b.name === "shelf") add("shelf-pin", "Ø5", 5, 16, { ...place, joins: [place.joins[1], place.joins[0]], axis: place.axis.map((k) => -k || 0) as unknown as Vec3, at: place.at.map((k, j) => (j === i ? k + sign * 16 : j === 1 ? b.y - 3 : k)) as unknown as Vec3 });
          else add("confirmat", "7×50", 7, 50, place);
        }
      }
    }
  for (const door of build.parts.filter((p) => p.name === "door")) {
    const x = door.hinge === "left" ? door.x + 20 : door.x + door.w - 20;
    const wall = build.parts.filter((p) => p.name === "side" || p.name === "divider").sort((a, b) => Math.abs(a.x + 8 - x) - Math.abs(b.x + 8 - x))[0]!;
    for (const y of [door.y + 100, door.y + door.h - 100]) {
      const id = add("hinge", "110°", 35, 50, { joins: [{ kind: "part", id: door.id }, { kind: "part", id: wall.id }], at: [x, y, door.z], axis: [0, 0, 1], box: { x: x - 17, y: y - 25, z: door.z - 50, w: 34, h: 50, d: 50 } });
      for (const dy of [-16, 16]) add("hinge-screw", "3,5×16", 3.5, 14, { joins: [{ kind: "place", id }, { kind: "part", id: door.id }], at: [x, y + dy, door.z], axis: [0, 0, 1] });
    }
  }
  for (const front of build.parts.filter((p) => p.name === "door" || p.name === "drawer-front")) {
    const flat = front.name === "drawer-front";
    const [cx, cy, cz] = [flat ? front.x + front.w / 2 : front.hinge === "left" ? front.x + front.w - 40 : front.x + 40, flat ? front.y + front.h / 2 : front.y + front.h / 2, front.z + front.d];
    const id = add("handle", "128 mm", 12, 128, { joins: [{ kind: "part", id: front.id }, { kind: "part", id: front.id }], at: [cx, cy, cz], axis: [0, 0, -1], box: flat ? { x: cx - 70, y: cy - 6, z: cz, w: 140, h: 12, d: 28 } : { x: cx - 6, y: cy - 70, z: cz, w: 12, h: 140, d: 28 } });
    for (const k of [-64, 64]) add("handle-screw", "4×22", 4, 16, { joins: [{ kind: "part", id: front.id }, { kind: "place", id }], at: flat ? [cx + k, cy, front.z] : [cx, cy + k, front.z], axis: [0, 0, 1] });
  }
  for (const right of build.parts.filter((p) => p.name === "drawer-side")) {
    const left = build.parts.find((p) => p.name === "drawer-side" && p.section === right.section && p.drawer === right.drawer && p.x < right.x);
    if (!left) continue;
    const wall = build.parts.filter((p) => ["side", "divider", "drawer-liner"].includes(p.name) && p.x + p.w <= left.x).sort((a, b) => b.x - a.x)[0]!;
    const box = { x: left.x - 13, y: left.y + 45, z: left.z, w: right.x + 16 - left.x + 26, h: 45, d: left.d };
    const id = add("slide-pair", `${left.d} mm`, 45, left.d, { joins: [{ kind: "part", id: wall.id }, { kind: "part", id: left.id }], at: [box.x, box.y + 22, box.z + box.d / 2], axis: [1, 0, 0], box, section: left.section, drawer: left.drawer });
    for (const z of [40, 240]) add("slide-screw", "3,5×16", 3.5, 14, { joins: [{ kind: "place", id }, { kind: "part", id: wall.id }], at: [box.x, box.y + 22, box.z + z], axis: [-1, 0, 0] });
  }
  return { ...build, hardwareItems: [...items.values()] };
}
