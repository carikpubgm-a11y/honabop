"use client";
import { useMemo, useSyncExternalStore } from "react";
import { ExplodeView } from "@/features/explode";
import { samples } from "@/content/samples";
import { buildFurniture } from "@/lib/engine";

const never = () => () => {};

/** `?namuna=yashil-oshxona` shows any of the samples. */
export function Detallar() {
  const slug = useSyncExternalStore(never, () => new URLSearchParams(location.search).get("namuna"), () => null);
  const sample = samples.find((own) => own.slug === slug) ?? samples[0]!;
  const build = useMemo(() => buildFurniture(sample.spec), [sample]);
  return <ExplodeView key={sample.slug} build={build} selection={sample.selection} back={{ href: "/demo" }} />;
}
