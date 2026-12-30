"use client";

import { useEffect, useState } from "react";
import { DemoBanner } from "@/components/ui";
import { Configurator } from "@/features/configurator";
import type { MakerSite, PublicMaker } from "@/lib/contracts";
import { getRepository } from "@/lib/data";
import { dataMode } from "@/lib/data/mode";
import { getWorkshop } from "@/lib/data/workshop";
import { t } from "@/lib/i18n";
import { Storefront } from "./Storefront";

type Loaded = { maker: PublicMaker; site: MakerSite } | "none" | null;

/** The maker's shop if they have made one. */
function useShop(slug: string): Loaded {
  const [loaded, setLoaded] = useState<{ slug: string; shop: Loaded } | null>(null);
  useEffect(() => {
    let live = true;
    Promise.all([getRepository().getPublicMaker(slug), getWorkshop().getSite(slug)])
      .then(([maker, site]): Loaded => (maker && site ? { maker, site } : "none"))
      // Without the shop the order form still opens, and it explains what is wrong by itself.
      .catch((): Loaded => "none")
      .then((shop) => live && setLoaded({ slug, shop }));
    return () => {
      live = false;
    };
  }, [slug]);
  return loaded?.slug === slug ? loaded.shop : null;
}

/** /m/[slug], the address in QR codes. A maker without a shop keeps the order form here, as before. */
export function Shop({ slug }: { slug: string }) {
  const shop = useShop(slug);
  if (shop === null) {
    return (
      <main id="main" className="grid min-h-svh place-content-center">
        <p role="status" className="text-graphite-soft">
          {t.shop.loading}
        </p>
      </main>
    );
  }
  if (shop === "none") return <Configurator slug={slug} />;
  return (
    <>
      {dataMode === "demo" ? <DemoBanner /> : null}
      <Storefront {...shop} />
    </>
  );
}
