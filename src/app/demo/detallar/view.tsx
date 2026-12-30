"use client";
import { useMemo, useSyncExternalStore } from "react";
import { ExplodeView } from "@/features/explode";
import { samples } from "@/content/samples";
import { furnitureKindSchema } from "@/lib/contracts";
import { buildFurniture, defaultSpec } from "@/lib/engine";

const never = () => () => {};

/** `?namuna=yashil-oshxona` shows any of the samples, `?tur=wardrobe` what the constructor starts with. */
export function Detallar() {
  const query = useSyncExternalStore(never, () => location.search, () => "");
  const sample = useMemo(() => {
    const ask = new URLSearchParams(query);
    const kind = furnitureKindSchema.safeParse(ask.get("tur"));
    if (kind.success) return { slug: kind.data, spec: defaultSpec(kind.data), selection: samples[0]!.selection };
    return samples.find((own) => own.slug === ask.get("namuna")) ?? samples[0]!;
  }, [query]);
  const build = useMemo(() => buildFurniture(sample.spec), [sample]);
  return <ExplodeView key={sample.slug} build={build} selection={sample.selection} back={{ href: "/demo" }} />;
}
