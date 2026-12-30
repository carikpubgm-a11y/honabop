"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, ButtonLink, DemoBanner } from "@/components/ui";
import type { PublicMaker } from "@/lib/contracts";
import { getRepository } from "@/lib/data";
import { dataMode } from "@/lib/data/mode";
import { t } from "@/lib/i18n";
import { DEMO_MAKER_SLUG } from "@/lib/site";
import { Builder } from "./Builder";

const text = t.configurator;

type Loaded = { state: "loading" | "failed" | "missing" } | { state: "ready"; maker: PublicMaker };

/** The customer's page of one maker. The form is there at once, the maker's prices arrive while it is filled in. */
export function Configurator({ slug }: { slug: string }) {
  const [loaded, setLoaded] = useState<Loaded>({ state: "loading" });

  const load = useCallback(async () => {
    try {
      const maker = await getRepository().getPublicMaker(slug);
      setLoaded(maker ? { state: "ready", maker } : { state: "missing" });
    } catch {
      setLoaded({ state: "failed" });
    }
  }, [slug]);

  useEffect(() => {
    // The state changes only after the answer arrives, never inside the effect itself.
    void Promise.resolve().then(load);
  }, [load]);

  if (loaded.state === "ready" || loaded.state === "loading") {
    return (
      <>
        {dataMode === "demo" ? <DemoBanner /> : null}
        <Builder
          key={slug}
          slug={slug}
          maker={loaded.state === "ready" ? loaded.maker : null}
          sampleOnly={dataMode !== "demo" && slug === DEMO_MAKER_SLUG}
        />
      </>
    );
  }
  return (
    <main id="main" className="mx-auto grid min-h-svh max-w-xl content-center justify-items-start gap-5 px-5 py-16">
      {loaded.state === "missing" ? (
        <>
          <h1 className="text-title">{text.makerNotFound.title}</h1>
          <p className="text-graphite-soft">{text.makerNotFound.text}</p>
          {slug === DEMO_MAKER_SLUG ? null : <ButtonLink href="/demo">{text.makerNotFound.demo}</ButtonLink>}
        </>
      ) : (
        <>
          <h1 className="text-title">{text.title}</h1>
          <p role="alert" className="text-graphite-soft">
            {text.loadFailed}
          </p>
          <Button
            onClick={() => {
              setLoaded({ state: "loading" });
              void load();
            }}
          >
            {t.common.retry}
          </Button>
        </>
      )}
    </main>
  );
}
