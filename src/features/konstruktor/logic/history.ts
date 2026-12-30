/** Undo and redo. Every state is kept whole, so going back gives exactly what was there. */
export interface History<T> {
  past: T[];
  present: T;
  future: T[];
  /** Steps with the same tag in a row, e.g. one drag, are undone together. */
  tag: string | null;
}

const LONGEST = 100;

export const startHistory = <T>(present: T): History<T> => ({ past: [], present, future: [], tag: null });

export function commit<T>(history: History<T>, next: T, tag: string | null = null): History<T> {
  if (Object.is(next, history.present)) return history;
  if (tag !== null && tag === history.tag) return { ...history, present: next, future: [] };
  return { past: [...history.past, history.present].slice(-LONGEST), present: next, future: [], tag };
}

/** The gesture is over: the next step is undone on its own even with the same tag. */
export const settle = <T>(history: History<T>): History<T> => (history.tag === null ? history : { ...history, tag: null });

export function undo<T>({ past, present, future }: History<T>): History<T> {
  if (past.length === 0) return { past, present, future, tag: null };
  return { past: past.slice(0, -1), present: past.at(-1)!, future: [present, ...future], tag: null };
}

export function redo<T>({ past, present, future }: History<T>): History<T> {
  if (future.length === 0) return { past, present, future, tag: null };
  return { past: [...past, present], present: future[0]!, future: future.slice(1), tag: null };
}
