import { insideText, lookName } from "@/features/konstruktor/logic/words";
import { KIND_SLUGS, kindOf, type Design, type FurnitureKind, type PublicQuote, type SavedProject } from "@/lib/contracts";
import { defaultSpec, readyKinds } from "@/lib/engine";
import { buildOf } from "@/features/konstruktor/logic/edit";
import { formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";
import { MAX_PROJECTS, loadProjects, loadWork, newProject, sameDesign } from "@/lib/projects";

const text = t.hisobim;
export const KINDS = (Object.keys(KIND_SLUGS) as FurnitureKind[]).filter((kind) => readyKinds.includes(kind));
/** What the constructor starts with. */
export const startOf = (kind: FurnitureKind): Design => ({ spec: defaultSpec(kind), selection: { tier: "economy", variant: 2 } });

/** One thing on the wall: a saved piece, or work left in the constructor that nobody saved. */
export interface Piece {
  id: string;
  name: string;
  design: Design;
  project: SavedProject | null;
}

export function loadPieces(): { pieces: Piece[]; broken: SavedProject[] } {
  const projects = loadProjects();
  const good = projects.filter(({ spec }) => buildOf(spec).ok);
  const pieces: Piece[] = good.map((project) => ({ id: project.id, name: project.name, design: { spec: project.spec, selection: project.selection }, project }));
  for (const kind of KINDS) {
    const { work } = loadWork(kind);
    if (work && !sameDesign(work, startOf(kind)) && !projects.some((project) => sameDesign(project, work))) pieces.push({ id: kind, name: t.konstruktor.kinds[kind], design: work, project: null });
  }
  return { pieces, broken: projects.filter((project) => !good.includes(project)) };
}

/** Next to the original, so that both are seen together. null: there is no place left. */
export function copied(projects: SavedProject[], id: string): { projects: SavedProject[]; id: string } | null {
  const at = projects.findIndex((project) => project.id === id);
  const old = projects[at];
  if (!old || projects.length >= MAX_PROJECTS) return null;
  const copy = newProject(text.piece.copyName(old.name).slice(0, 80), old);
  return { projects: [...projects.slice(0, at + 1), copy, ...projects.slice(at + 1)], id: copy.id };
}
/** Back to where it stood. It may have been saved again from another tab meanwhile. */
export const putBack = (projects: SavedProject[], project: SavedProject, at: number): SavedProject[] =>
  projects.some(({ id }) => id === project.id) || projects.length >= MAX_PROJECTS ? projects : [...projects.slice(0, at), project, ...projects.slice(at)];

export const sizeOf = ({ spec }: Design) => [spec.width, spec.height, spec.depth].map(formatNumber).join(" × ");

/** "Ilgich, Tokcha, Ilgich" is said as "2 ta ilgich, tokcha". */
export function counted(list: string): string {
  const seen = new Map<string, number>();
  for (const word of list.split(", ")) seen.set(word.toLowerCase(), (seen.get(word.toLowerCase()) ?? 0) + 1);
  const said = [...seen].map(([word, n]) => (n > 1 ? text.compare.several(n, word) : word)).join(", ");
  return said.charAt(0).toUpperCase() + said.slice(1);
}

const COUNTED = [["rail", "rail"], ["shelf", "shelf"], ["drawer-front", "drawer"]] as const;
const boardsOf = (spec: Design["spec"]) => {
  const { parts } = buildOf(spec);
  return COUNTED.map(([part, word]) => [parts.filter(({ name }) => name === part).length, text.compare.parts[word]] as const);
};
/** Of two pieces of one kind: what this one has more of, "+2 tokcha, +4 tortma". */
function moreInside(one: Design["spec"], other: Design["spec"]): string | null {
  const than = boardsOf(other);
  return boardsOf(one).flatMap(([n, word], i) => (n > than[i]![0] ? [text.compare.plus(n - than[i]![0], word)] : [])).join(", ") || null;
}
/** What is inside, counted on the engine's own boards; of a desk, a kitchen or a bookcase the constructor's words say more. */
export function insideOf(spec: Design["spec"]): string {
  if (!["wardrobe", "walk-in", "chest", "tv"].includes(kindOf(spec))) return counted(insideText(spec));
  return boardsOf(spec).filter(([n]) => n > 0).map(([n, word]) => text.compare.several(n, word)).join(", ");
}

export interface Row {
  name: string;
  values: string[];
  /** Said under a value that is better than the others. */
  notes?: (string | null)[];
  /** The closed front is shown with it: a material is seen better than read. */
  fronts?: boolean;
}
/** Everything that is compared, in the constructor's own words and from the engine's own boards. */
export function rowsOf(designs: readonly Design[], quotes: readonly (PublicQuote | null)[]): Row[] {
  const { compare } = text;
  const days = quotes.map((quote) => quote?.leadDays ?? null);
  const fastest = Math.min(...days.map((value) => value ?? Infinity));
  const second = Math.min(...days.map((value) => (value === null || value === fastest ? Infinity : value)));
  const differ = new Set(days).size > 1 && !days.includes(null);
  // The difference is said only between two of one kind: a wardrobe is not "wider" than a desk.
  const pair = designs.length === 2 && kindOf(designs[0]!.spec) === kindOf(designs[1]!.spec) ? designs.map(({ spec }) => spec) : null;
  const versus = (say: (one: Design["spec"], other: Design["spec"]) => string | null) => (pair ? [say(pair[0]!, pair[1]!), say(pair[1]!, pair[0]!)] : undefined);
  const said = (spec: Design["spec"]) => ["wardrobe", "walk-in", "chest", "tv"].includes(kindOf(spec));
  return [
    { name: compare.size, values: designs.map(sizeOf), notes: versus((one, other) => [one.width > other.width ? compare.wider(formatNumber(one.width - other.width)) : "", one.height > other.height ? compare.taller(formatNumber(one.height - other.height)) : ""].filter(Boolean).join(", ") || null) },
    { name: compare.inside, values: designs.map(({ spec }) => insideOf(spec)), notes: versus((one, other) => (said(one) ? moreInside(one, other) : null)) },
    { name: compare.material, values: designs.map(({ spec, selection }) => lookName(spec, selection)), fronts: true },
    { name: compare.days, values: days.map((value) => (value === null ? "" : t.konstruktor.price.days(value))), notes: days.map((value) => (differ && value === fastest ? (designs.length > 2 ? compare.fastest : compare.faster(second - fastest)) : null)) },
  ];
}
