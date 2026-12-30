"use client";

import { useRef, useState } from "react";
import { isWardrobe, kindOf, type AssistantReply, type AssistantTurn, type FurnitureSpec } from "@/lib/contracts";
import { askAssistant } from "@/lib/ai/ask";
import { t } from "@/lib/i18n";
import type { DesignState } from "./useDesign";

/** The conversation. What it proposes becomes one step that can be undone. */
export function useAssistant(design: DesignState, claude: boolean) {
  const [turns, setTurns] = useState<AssistantTurn[]>([]);
  const [question, setQuestion] = useState<AssistantReply["question"]>();
  const [busy, setBusy] = useState(false);
  /** The furniture the last answer made: undo is offered while it is still there. */
  const [made, setMade] = useState<FurnitureSpec | null>(null);
  const asking = useRef(false);

  const say = async (words: string) => {
    const text = words.trim().slice(0, 600);
    if (text === "" || asking.current) return;
    asking.current = true;
    const next: AssistantTurn[] = [...turns, { role: "customer", text }];
    setTurns(next);
    setQuestion(undefined);
    setMade(null);
    setBusy(true);
    const before = design.spec;
    const reply = await askAssistant({ kind: kindOf(before), turns: next, current: before }, claude).catch(
      (): AssistantReply => ({ text: t.konstruktor.assistant.failed }),
    );
    asking.current = false;
    setBusy(false);
    setTurns([...next, { role: "assistant", text: reply.text }]);
    setQuestion(reply.question);
    if (reply.spec) {
      const { spec } = reply;
      design.edit(() => ({ spec, reason: null }));
      setMade(spec);
    }
  };
  const words = t.konstruktor.assistant;
  const sizesOnly = !isWardrobe(design.spec);
  return {
    hello: sizesOnly ? words.helloSizes : words.hello,
    placeholder: sizesOnly ? words.placeholderSizes : words.placeholder,
    examples: sizesOnly ? words.examplesSizes : words.examples,
    turns, question, busy, say, canUndo: made !== null && design.spec === made };
}
export type AssistantState = ReturnType<typeof useAssistant>;
