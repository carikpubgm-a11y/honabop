import type { FurnitureBuild, Part } from "@/lib/contracts";
import { t } from "@/lib/i18n";

const text = t.explode;

type Key = "unit" | "section" | "drawer" | "level" | "side" | "depth";
/** Fewest words first: the first set that tells the groups apart is used. */
const WAYS: Key[][] = [[], ["side"], ["depth"], ["section"], ["level"], ["drawer"], ["section", "side"], ["section", "level"], ["drawer", "side"], ["section", "drawer"], ["section", "drawer", "side"], ["section", "level", "side"], ["section", "depth"], ["depth", "side"], ["level", "depth"], ["drawer", "depth"], ["section", "level", "depth", "side"]];

export interface Zone {
  by: "unit" | "section";
  /** As in "7-korpus" and "2-boʻlim". */
  no: number;
  parts: Part[];
  /** A section of one of several cabinets: its number must not be taken for that of a cabinet. */
  inner: boolean;
}
/** What the lists count by: the cabinets of a kitchen, the sections of one carcass, or both when a cabinet has several. */
export function zonesOf(build: FurnitureBuild): Zone[] {
  const units = [...new Set(build.parts.flatMap((p) => (p.unit === undefined ? [] : [p.unit])))];
  const sectionsIn = (parts: Part[], inner: boolean): Zone[] => {
    const found = [...new Set(parts.flatMap((p) => (p.section === undefined ? [] : [p.section])))].sort((a, b) => a - b);
    return found.length < 2 ? [] : found.map((own) => ({ by: "section", no: own + 1, inner, parts: parts.filter((p) => p.section === own) }));
  };
  if (units.length < 2) return sectionsIn(build.parts, false);
  const cabinets = units.map((unit) => build.parts.filter((p) => p.unit === unit));
  return [...cabinets.map((parts, i): Zone => ({ by: "unit", no: i + 1, inner: false, parts })), ...cabinets.flatMap((parts) => sectionsIn(parts, true))];
}
/** What the numbers in squares are, in words. Empty when there are none. */
export function zonesNote(build: FurnitureBuild): string {
  const zones = zonesOf(build);
  if (zones.length === 0) return "";
  return zones.some((own) => own.inner) ? t.explode.general.zones.both : t.explode.general.zones[zones[0]!.by];
}

/** Where each group of boards of one number stands: "1, 3-korpus, chap". Empty words when nothing tells them apart. */
export function whereabouts(build: FurnitureBuild, groups: readonly (readonly string[])[], { unit = true } = {}): string[] {
  const units = [...new Set(build.parts.flatMap((p) => (p.unit === undefined ? [] : [p.unit])))];
  const byId = new Map(build.parts.map((p) => [p.id, p]));
  const found = groups.map((ids) => ids.map((id) => spotOf(byId.get(id)!, build.parts, units)));
  const base: Key[] = unit && units.length > 1 ? ["unit"] : [];
  const key = (own: Record<Key, string>, way: Key[]) => way.map((k) => own[k]).join("/");
  const way = WAYS.map((own) => [...base, ...own]).find((own) => {
    const owner = new Map<string, number>();
    return found.every((spots, i) => spots.every((spot) => (owner.has(key(spot, own)) ? owner.get(key(spot, own)) === i : owner.set(key(spot, own), i))));
  });
  if (!way) return groups.map(() => "");
  return found.map((spots) => {
    // "1-korpus, chap" and "3-korpus, chap" are one line: the first word is a list.
    const [first, ...rest] = way;
    if (!first) return "";
    const [last, ...between] = [...rest].reverse();
    const middle = (spot: Record<Key, string>) => [...between].reverse().map((k) => word(k, [spot[k]])).filter(Boolean).join(", ");
    const group = <T>(items: T[], of: (item: T) => string, value: (item: T) => string) => {
      const out = new Map<string, Set<string>>();
      for (const item of items) out.set(of(item), (out.get(of(item)) ?? new Set()).add(value(item)));
      return [...out].map(([name, values]) => ({ name, values: [...values] }));
    };
    const tails = group(spots, (spot) => JSON.stringify([middle(spot), last ? spot[last] : ""]), (spot) => spot[first]).map(({ name, values }) => {
      const [mid, end] = JSON.parse(name) as [string, string];
      return { head: [word(first, values), mid].filter(Boolean).join(", "), end };
    });
    return group(tails, ({ head }) => head, ({ end }) => end)
      .map(({ name, values }) => [name, last ? word(last, values) : ""].filter(Boolean).join(", "))
      .join("; ");
  });
}

function word(key: Key, values: string[]): string {
  const list = values.filter(Boolean);
  if (list.length === 0) return "";
  const numbers = list.map(Number).sort((a, b) => a - b).join(", ");
  if (key === "unit") return text.inUnit(numbers);
  if (key === "section") return text.inSection(numbers);
  if (key === "drawer") return text.inDrawer(numbers);
  if (key === "level") return text.fromBelow(numbers);
  const places = list.map((own) => own.match(/^chapdan (\d+)$/)?.[1]);
  return places.every(Boolean) && list.length > 1 ? text.fromLeft([...places].sort().join(", ")) : list.join(", ");
}

function spotOf(part: Part, all: Part[], units: string[]): Record<Key, string> {
  const same = all.filter((p) => p.name === part.name && p.unit === part.unit);
  const near = same.filter((p) => p.section === part.section && p.drawer === part.drawer);
  const order = (own: Part[], of: (p: Part) => number) => [...new Set(own.map((p) => Math.round(of(p))))].sort((a, b) => a - b);
  const [columns, levels] = [order(near, (p) => p.x), order(near, (p) => p.y)];
  const column = columns.indexOf(Math.round(part.x));
  const depths = order(near, (p) => p.z);
  const at = depths.indexOf(Math.round(part.z));
  return {
    unit: part.unit === undefined ? "" : String(units.indexOf(part.unit) + 1),
    section: part.section === undefined ? "" : String(part.section + 1),
    drawer: part.drawer === undefined ? "" : String(part.drawer + 1),
    level: levels.length < 2 ? "" : String(levels.indexOf(Math.round(part.y)) + 1),
    depth: depths.length < 2 ? "" : at === 0 ? text.drawing.ends.back : at === depths.length - 1 ? text.drawing.ends.front : text.middle,
    side: columns.length < 2 ? "" : columns.length === 2 ? (column === 0 ? text.ends.left : text.ends.right) : text.fromLeft(String(column + 1)),
  };
}
