"use client";

import { useEffect, useRef, useState } from "react";
import { cx } from "@/lib/cx";
import { t } from "@/lib/i18n";
import type { AssistantState } from "./useAssistant";

const text = t.konstruktor.assistant;

interface AssistantProps {
  assistant: AssistantState;
  onUndo: () => void;
  className?: string;
}

function Ask({ assistant, className }: { assistant: AssistantState; className?: string }) {
  const [words, setWords] = useState("");
  return (
    <form
      className={cx("flex items-center gap-2 rounded-md bg-paper p-1.5 has-[input:focus-visible]:outline-3 has-[input:focus-visible]:outline-measure", className)}
      onSubmit={(event) => {
        event.preventDefault();
        if (assistant.busy) return;
        void assistant.say(words);
        setWords("");
      }}
    >
      <input
        aria-label={text.label}
        placeholder={assistant.placeholder}
        maxLength={600}
        autoComplete="off"
        enterKeyHint="send"
        value={words}
        onChange={(event) => setWords(event.target.value)}
        className="min-h-11 min-w-0 grow bg-transparent text-ellipsis pl-2.5 outline-none placeholder:text-graphite-soft"
      />
      <button type="submit" aria-disabled={assistant.busy} className="min-h-11 shrink-0 rounded-md border border-graphite bg-white px-4 font-semibold hover:bg-paper-deep aria-disabled:opacity-50">
        {text.send}
      </button>
    </form>
  );
}

function Answers({ assistant, onUndo }: AssistantProps) {
  const choices = assistant.question?.answers ?? [];
  if (choices.length === 0 && !assistant.canUndo) return null;
  return (
    <div className="flex flex-wrap gap-1">
      {choices.map((answer) => (
        <button key={answer} type="button" onClick={() => void assistant.say(answer)} className="min-h-11 rounded-md bg-paper-deep px-3 font-medium hover:bg-line">
          {answer}
        </button>
      ))}
      {assistant.canUndo ? (
        <button type="button" onClick={onUndo} className="min-h-11 rounded-md px-1.5 font-semibold underline decoration-line decoration-2 underline-offset-4 hover:decoration-graphite">
          {text.undo}
        </button>
      ) : null}
    </div>
  );
}

/** On a wide screen: one line on the picture, the last answer above it. */
export function AssistantBar({ assistant, onUndo, className }: AssistantProps) {
  const last = assistant.turns.at(-1);
  return (
    <div className={cx("grid gap-2", className)}>
      <div role="status" className={cx("grid gap-2 rounded-md bg-paper p-3", !last && "hidden")}>
        <p>{assistant.busy ? `${text.thinking}…` : last?.text}</p>
        {assistant.busy ? null : <Answers assistant={assistant} onUndo={onUndo} />}
      </div>
      <Ask assistant={assistant} />
    </div>
  );
}

/** On a phone: in place of the panel, so the furniture stays in sight. */
export function AssistantPanel({ assistant, onUndo, onClose }: AssistantProps & { onClose: () => void }) {
  const end = useRef<HTMLParagraphElement>(null);
  const { turns, busy } = assistant;
  // In braces: new browsers return a promise here, and React would take it for a cleanup.
  useEffect(() => {
    // Only after something was said: it opens at its first line.
    if (turns.length > 0) void end.current?.scrollIntoView({ block: "nearest" });
  }, [turns.length, busy]);
  return (
    <section aria-label={text.title} className="flex min-h-0 grow flex-col">
      <div className="flex shrink-0 items-center justify-between border-b border-line pl-4 pr-2">
        <h2 className="text-2xl">{text.title}</h2>
        <button type="button" onClick={onClose} className="min-h-11 px-3 font-semibold">
          {t.common.close}
        </button>
      </div>
      <div className="grid min-h-0 grow content-start gap-3 overflow-y-auto overscroll-contain px-4 py-3">
        <p>{assistant.hello}</p>
        {turns.length === 0 ? (
          <div className="-mx-4 flex min-h-12 gap-1.5 overflow-x-auto overscroll-x-contain px-4 pb-1">
            {assistant.examples.map((example) => (
              <button key={example} type="button" onClick={() => void assistant.say(example)} className="min-h-11 shrink-0 rounded-md bg-paper-deep px-3.5 font-medium">
                {example}
              </button>
            ))}
          </div>
        ) : null}
        <div role="log" className={cx("grid gap-3", turns.length === 0 && "absolute")}>
          {turns.map((turn, i) => (
            <p key={i} className={turn.role === "customer" ? "justify-self-end rounded-md bg-paper-deep px-3 py-2" : undefined}>
              {turn.text}
            </p>
          ))}
          {busy ? <p className="text-graphite-soft">{text.thinking}…</p> : null}
        </div>
        {busy ? null : <Answers assistant={assistant} onUndo={onUndo} />}
        <p ref={end} className="text-sm text-graphite-soft">
          {text.rules}
        </p>
      </div>
      <Ask assistant={assistant} className="m-2 shrink-0 outline outline-line" />
    </section>
  );
}
