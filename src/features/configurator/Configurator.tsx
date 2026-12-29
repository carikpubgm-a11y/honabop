"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, ButtonLink, DemoBanner } from "@/components/ui";
import type { DataMode, PublicMaker } from "@/lib/contracts";
import { getRepository } from "@/lib/data";
import { t } from "@/lib/i18n";
import { DEMO_MAKER_SLUG } from "@/lib/site";
import { Builder } from "./Builder";

const text = t.configurator;

type Loaded = { state: "loading" | "failed" | "missing" } | { state: "ready"; maker: PublicMaker; mode: DataMode };

/** The customer's page of one maker: loads the maker, then hands over to the builder. */
export function Configurator({ slug }: { slug: string }) {
  const [loaded, setLoaded] = useState<Loaded>({ state: "loading" });

  const load = useCallback(async () => {
    try {
      const repository = getRepository();
      const maker = await repository.getPublicMaker(slug);
      setLoaded(maker ? { state: "ready", maker, mode: repository.mode } : { state: "missing" });
    } catch {
      setLoaded({ state: "failed" });
    }
  }, [slug]);

  useEffect(() => {
    // The state changes only after the answer arrives, never inside the effect itself.
    void Promise.resolve().then(load);
  }, [load]);

  if (loaded.state === "ready") {
    return (
      <>
        {loaded.mode === "demo" ? <DemoBanner /> : null}
        <Builder key={slug} slug={slug} maker={loaded.maker} />
      </>
    );
  }
  return (
    <main id="main" className="mx-auto grid min-h-svh max-w-xl content-center justify-items-start gap-5 px-5 py-16">
      {loaded.state === "missing" ? (
        <>
          <h1 className="text-3xl">{text.makerNotFound.title}</h1>
          <p className="text-graphite-soft">{text.makerNotFound.text}</p>
          {slug === DEMO_MAKER_SLUG ? null : <ButtonLink href="/demo">{text.makerNotFound.demo}</ButtonLink>}
        </>
      ) : (
        <>
          <h1 className="text-3xl">{text.title}</h1>
          <p role="status" className="text-graphite-soft">
            {loaded.state === "loading" ? t.common.loading : text.loadFailed}
          </p>
          {loaded.state === "failed" ? <Button onClick={load}>{t.common.retry}</Button> : null}
        </>
      )}
    </main>
  );
}
