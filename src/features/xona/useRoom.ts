"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { commit, redo, settle, startHistory, undo, type History } from "@/features/konstruktor/logic/history";
import { FURNITURE_KINDS, kindOf, type Design } from "@/lib/contracts";
import { formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";
import { MAX_ROOMS, loadAway, loadProjects, loadRooms, loadWork, sameDesign, saveRoom, setAway, split, type Plan } from "@/lib/projects";
import { problemsOf } from "./logic/issues";
import { addItem, replaceDesign } from "./logic/place";
import { emptyPlan, samplePlan } from "./logic/start";

const text = t.xona;
/** The same on the server and in the browser; gets its own ids on the first real start. */
function blank(): Plan {
  const plan = emptyPlan(text.newName);
  return { ...plan, id: "start", updatedAt: "", openings: plan.openings.map((one, i) => ({ ...one, id: `start-${i}` })) };
}

/** A saved piece by its id, or the unfinished work of a kind. */
function pieceOf(id: string | null): (Design & { name: string }) | null {
  if (id === null) return null;
  const project = loadProjects().find((one) => one.id === id);
  if (project) return project;
  const kind = FURNITURE_KINDS.find((one) => one === id);
  const work = kind && loadWork(kind).work;
  return work ? { ...work, name: t.konstruktor.kinds[kind] } : null;
}

export interface Note {
  text: string;
  /** The change it tells about can be taken back. */
  undo?: boolean;
}

/** The plan being drawn: undo, redo, saving, and what came back from the constructor. */
export function useRoom() {
  const [history, setHistory] = useState<History<Plan>>(() => startHistory(blank()));
  const [note, setNote] = useState<Note | null>(null);
  const [restored, setRestored] = useState(false);
  const [state, setState] = useState<"saved" | "full" | "blocked" | "untouched">("untouched");
  /** A piece sent here from the account. */
  const [arrived, setArrived] = useState<string | null>(null);
  const opened = useRef(false);
  /** Nothing is written until the customer has changed something, or opened a plan that is written already. */
  const mine = useRef(false);

  const comeBack = useCallback((plan: Plan): { plan: Plan; note: Note } | null => {
    const away = loadAway();
    setAway(null);
    const item = away?.plan === plan.id ? plan.items.find(({ id }) => id === away.item) : undefined;
    const work = item && loadWork(kindOf(item.spec)).work;
    if (!item || !work || sameDesign(work, item)) return null;
    const { width, height, depth } = work.spec;
    return { plan: replaceDesign(plan, item.id, work), note: { text: text.back.updated(item.name, `${[width, height, depth].map(formatNumber).join(" × ")} mm`), undo: true } };
  }, []);

  useLayoutEffect(() => {
    if (opened.current) return;
    opened.current = true;
    queueMicrotask(() => {
      const address = new URL(window.location.href);
      const wanted = address.searchParams.get("reja");
      const plans = loadRooms();
      const away = loadAway();
      const asked = wanted === null ? plans.find(({ id }) => id === away?.plan) : plans.find(({ id }) => id === wanted);
      const fresh = wanted === "yangi" || wanted === "namuna";
      const found = asked ?? (fresh ? undefined : plans[0]);
      const { plan, lost } = split(found ?? (wanted === "namuna" ? samplePlan(text.sampleName) : emptyPlan(text.newName)));
      mine.current = found !== undefined;
      const back = comeBack(plan);
      const brought = pieceOf(address.searchParams.get("mebel"));
      const added = brought && addItem(plan, brought.name, brought);
      const next = back?.plan ?? added?.plan;
      setHistory(next ? commit(startHistory(plan), next) : startHistory(plan));
      if (added && !back) setArrived(added.id);
      if (back) setNote(back.note);
      else if (lost.length > 0) setNote({ text: text.back.lost(lost.length) });
      else if (wanted !== null && !fresh && !asked) setNote({ text: text.back.missing });
      if (address.search !== "") {
        // A reload goes on with this plan, it does not start another one.
        for (const name of ["reja", "mebel", "qaytdi"]) address.searchParams.delete(name);
        window.history.replaceState(window.history.state, "", address);
      }
      setRestored(true);
    });
  }, [comeBack]);

  const plan = history.present;
  const latest = useRef(plan);
  useEffect(() => {
    latest.current = plan;
    if (!restored) return;
    if (history.past.length + history.future.length > 0) mine.current = true;
    if (!mine.current) return;
    // Written at once: a phone may close the page at any moment. Only looking at a plan writes nothing.
    const changed = history.past.length + history.future.length > 0;
    const ok = !changed || saveRoom({ ...plan, updatedAt: new Date().toISOString() });
    const next = ok ? "saved" : loadRooms().length >= MAX_ROOMS && !loadRooms().some(({ id }) => id === plan.id) ? "full" : "blocked";
    queueMicrotask(() => setState(next));
  }, [plan, history, restored]);

  // The browser's own "back" may bring the page as it was left, without starting it again.
  useEffect(() => {
    const shown = (event: PageTransitionEvent) => {
      const back = event.persisted ? comeBack(latest.current) : null;
      if (!back) return;
      setHistory((old) => commit(old, back.plan));
      setNote(back.note);
    };
    window.addEventListener("pageshow", shown);
    return () => window.removeEventListener("pageshow", shown);
  }, [comeBack]);

  const edit = useCallback((change: (plan: Plan) => Plan, tag?: string) => {
    setNote(null);
    setHistory((old) => commit(old, change(old.present), tag ?? null));
  }, []);
  const step = useCallback((go: typeof undo) => {
    setNote(null);
    setHistory((old) => go(old));
  }, []);

  return {
    plan,
    problems: useMemo(() => problemsOf(plan), [plan]),
    restored,
    state,
    note,
    say: setNote,
    arrived,
    edit,
    settle: useCallback(() => setHistory((old) => settle(old)), []),
    undo: useCallback(() => step(undo), [step]),
    redo: useCallback(() => step(redo), [step]),
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    /** Before the page is left for the constructor. */
    leave: (item: string) => {
      const ok = saveRoom(plan);
      if (ok) setAway({ plan: plan.id, item });
    },
  };
}
export type RoomState = ReturnType<typeof useRoom>;
