"use client";
import { useState } from "react";
import { Button } from "@/components/ui";
import { formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";
import { forget, groupStored, useStoredEntries } from "../device";

const text = t.pages.maxfiylik.device;
const kb = (bytes: number) => (bytes < 1024 ? `${(Math.ceil(bytes / 103) / 10).toString().replace(".", ",")}` : formatNumber(Math.round(bytes / 1024)));

/** Not a promise but a look: what this browser holds right now, and a button that removes it. */
export function Device() {
  const entries = useStoredEntries();
  const [asking, setAsking] = useState(false);
  const [done, setDone] = useState(false);
  const groups = groupStored(entries ?? []);
  return (
    <div>
      {entries ? <p className="display mb-8 text-mega">{text.size(kb(groups.reduce((sum, { bytes }) => sum + bytes, 0)))}</p> : null}
      {entries === null ? <p className="text-xl">{text.blocked}</p> : null}
      {entries && groups.length === 0 ? (
        <p role="status" className="max-w-[24ch] text-2xl font-semibold leading-snug">
          {done ? text.done : text.empty}
        </p>
      ) : null}
      {groups.length > 0 ? (
        <>
          <ul className="border-t border-paper/30">
            {groups.map(({ kind, bytes }) => (
              <li key={kind} className="flex items-baseline justify-between gap-6 border-b border-paper/30 py-4 text-lg">
                <span>{text.kinds[kind]}</span>
                <span className="shrink-0 text-paper/75">{text.size(kb(bytes))}</span>
              </li>
            ))}
          </ul>
          {asking ? (
            <div role="group" aria-label={text.clear} className="mt-7">
              <p className="max-w-[48ch] text-lg">{text.sure}</p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Button
                  tone="light"
                  onClick={() => {
                    forget(groups.flatMap(({ keys }) => keys));
                    setAsking(false);
                    setDone(true);
                  }}
                >
                  {text.yes}
                </Button>
                <Button tone="ghost" autoFocus onClick={() => setAsking(false)}>
                  {text.no}
                </Button>
              </div>
            </div>
          ) : (
            <Button tone="ghost" className="mt-7" onClick={() => setAsking(true)}>
              {text.clear}
            </Button>
          )}
        </>
      ) : null}
    </div>
  );
}
