import list from "./renders.json";

/** One picture rendered by scripts/render from an engine design. The list is written by that script. */
export interface RenderEntry {
  /** Folder in public/render. */
  id: string;
  width: number;
  height: number;
  /** Files are `/render/{id}/{width}.avif` and `.webp`. Ascending. */
  widths: number[];
  /** Average colour, shown until the picture arrives. */
  color: string;
}

const renders = new Map((list as RenderEntry[]).map((entry) => [entry.id, entry]));
export const findRender = (id: string): RenderEntry | null => renders.get(id) ?? null;
