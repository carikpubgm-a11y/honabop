"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Issue, RoomStyle, SavedProject, TierSelection, WardrobeSpec } from "@/lib/contracts";
import { defaultSpec } from "@/lib/engine";
import { t } from "@/lib/i18n";
import { decodeDesign } from "@/lib/share";
import { place, type Outcome, type Target } from "./logic/edit";
import { commit, redo, settle, startHistory, undo, type History } from "./logic/history";
import { loadProjects, loadWork, MAX_PROJECTS, newProject, sameDesign, saveProjects, saveWork, usable, type Work } from "./logic/store";

export type Edit = (change: (spec: WardrobeSpec) => Outcome<WardrobeSpec>, tag?: string) => void;
/** Why the page did not open what the address asked for, or what it did with the earlier work. */
export type Arrival = "bad-link" | "shared" | null;

interface State {
  history: History<Work>;
  /** The engine's words when the last change stopped short. */
  reason: Issue | null;
}

const START: Work = { spec: defaultSpec("wardrobe", { width: 1800 }) as WardrobeSpec, selection: { tier: "economy", variant: 2 } };
const SLUG = /^[a-z0-9-]{1,60}$/;

/** The furniture being made: undo, redo, saving and what came with the address. */
export function useDesign() {
  const [{ history, reason }, setState] = useState<State>(() => ({ history: startHistory(START), reason: null }));
  const [room, setRoom] = useState<RoomStyle>("sage");
  const [projects, setProjects] = useState<SavedProject[]>([]);
  const [arrival, setArrival] = useState<Arrival>(null);
  const [maker, setMaker] = useState<string | null>(null);
  const [restored, setRestored] = useState(false);
  const [saved, setSaved] = useState(true);
  const opened = useRef(false);

  // Before the next paint, but after React has matched the server's HTML.
  useLayoutEffect(() => {
    if (opened.current) return;
    opened.current = true;
    queueMicrotask(() => {
      const address = new URL(window.location.href);
      const link = address.searchParams.get("d");
      const wanted = address.searchParams.get("usta");
      const mine = loadWork();
      const list = loadProjects();
      const sent = usable(decodeDesign(link));
      if (mine.room) setRoom(mine.room);
      if (wanted && SLUG.test(wanted)) setMaker(wanted);
      let next = mine.work;
      if (link !== null) {
        if (sent === null) setArrival("bad-link");
        else {
          next = sent;
          // Someone else's design must not wipe out one's own.
          if (mine.work && !sameDesign(mine.work, sent) && !sameDesign(mine.work, START)) {
            const known = list.some((project) => sameDesign(project, mine.work!));
            if (!known && list.length < MAX_PROJECTS) list.push(newProject(t.konstruktor.shared.kept, mine.work));
            saveProjects(list);
            setArrival("shared");
          }
        }
        // From now on a reload opens the work as it is, not the link again.
        address.searchParams.delete("d");
        window.history.replaceState(window.history.state, "", address);
      }
      setProjects(list);
      if (next) setState({ history: startHistory(next), reason: null });
      setRestored(true);
    });
  }, []);

  const work = history.present;
  // Written at once, not after a pause: a phone may close the page at any moment.
  useEffect(() => {
    if (!restored) return;
    const ok = saveWork(work, room);
    queueMicrotask(() => setSaved(ok));
  }, [work, room, restored]);

  const edit = useCallback<Edit>((change, tag) => {
    setState((old) => {
      const { spec, reason } = change(old.history.present.spec);
      if (spec === old.history.present.spec) return old.reason === reason ? old : { ...old, reason };
      return { history: commit(old.history, { ...old.history.present, spec }, tag ?? null), reason };
    });
  }, []);
  const move = useCallback((target: Target, value: number, tag?: string) => edit((spec) => place(spec, target, value), tag), [edit]);
  const open = useCallback((next: Work) => setState((old) => ({ history: commit(old.history, next), reason: null })), []);
  const select = useCallback(
    (selection: TierSelection) => setState((old) => ({ history: commit(old.history, { ...old.history.present, selection }), reason: null })),
    [],
  );
  const step = useCallback((go: typeof undo) => setState((old) => ({ history: go(old.history), reason: null })), []);

  const keep = (next: SavedProject[]): boolean => {
    const ok = saveProjects(next);
    if (ok) setProjects(next);
    return ok;
  };

  return {
    ...work,
    reason,
    edit,
    /** The one way to a new value, for the finger, the keys and the number alike. */
    move,
    open,
    select,
    settle: useCallback(() => setState((old) => ({ ...old, history: settle(old.history) })), []),
    undo: useCallback(() => step(undo), [step]),
    redo: useCallback(() => step(redo), [step]),
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    room,
    setRoom,
    projects,
    keep,
    arrival,
    dismiss: () => setArrival(null),
    /** Set by ?usta=, otherwise the maker of the site. */
    maker,
    restored,
    saved,
  };
}
export type DesignState = ReturnType<typeof useDesign>;
