import { designSchema, isWardrobe, roomStyleSchema, savedProjectSchema, type Design, type RoomStyle, type SavedProject, type WardrobeSpec } from "@/lib/contracts";
import { newId } from "@/lib/data/random";
import { buildOf } from "./edit";

/** What the constructor works on today: a wardrobe and its material. */
export interface Work extends Design {
  spec: WardrobeSpec;
}

const WORK_KEY = "xonabop.konstruktor.v1.wardrobe";
/** Shared with /hisobim: every saved piece of every kind. */
export const PROJECTS_KEY = "xonabop.projects.v2";
export const MAX_PROJECTS = 12;

/** Storage may be missing, blocked or full: reading then gives null, writing false. */
function read(key: string): unknown {
  try {
    return JSON.parse(window.localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}
function write(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/** Only what the engine still builds: rules may have changed since it was saved or sent. */
export function usable(design: Design | null | undefined): Work | null {
  if (!design || !isWardrobe(design.spec) || !buildOf(design.spec).ok) return null;
  return { spec: design.spec, selection: design.selection };
}

export function loadWork(): { work: Work | null; room: RoomStyle | null } {
  const raw = read(WORK_KEY);
  return {
    work: usable(designSchema.safeParse(raw).data),
    room: roomStyleSchema.safeParse((raw as { room?: unknown } | null)?.room).data ?? null,
  };
}
export const saveWork = (work: Work, room: RoomStyle) => write(WORK_KEY, { ...work, room });

/** One damaged entry does not take the others with it. */
export function loadProjects(): SavedProject[] {
  const raw = read(PROJECTS_KEY);
  return Array.isArray(raw) ? raw.flatMap((item) => savedProjectSchema.safeParse(item).data ?? []) : [];
}
export const saveProjects = (projects: SavedProject[]) => write(PROJECTS_KEY, projects);

export function newProject(name: string, { spec, selection }: Work, now = new Date().toISOString()): SavedProject {
  return { id: newId(), name, spec, selection, createdAt: now, updatedAt: now };
}

export const sameDesign = (a: Design, b: Design) => JSON.stringify([a.spec, a.selection]) === JSON.stringify([b.spec, b.selection]);
