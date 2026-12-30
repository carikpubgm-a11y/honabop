"use client";
import { useEffect, useState } from "react";
import { ExplodeStage } from "@/features/explode/ExplodeStage";
import { buildFurniture, defaultSpec } from "@/lib/engine";
const build = buildFurniture({ ...(defaultSpec("wardrobe") as object), width: 2200, height: 2300, depth: 600, sections: ["rail", "shelves", "drawers"], doors: true, mount: "freestanding" } as never);
const selection = { tier: "economy", variant: 2 } as const;
export default function Page() {
  const [t, setT] = useState(1);
  const [no, setNo] = useState<number | null>(8);
  const [labels, setL] = useState<boolean | "hardware">(true);
  const [key, setK] = useState<string | null>(null);
  const [step, setS] = useState<number | null>(null);
  useEffect(() => void Object.assign(window, { setT, setNo, setL, setK, setS }), []);
  return <ExplodeStage build={build} selection={selection} t={t} selected={no} onSelect={setNo} labels={labels} hardware={key} onHardware={setK} step={step} className="h-dvh" />;
}
