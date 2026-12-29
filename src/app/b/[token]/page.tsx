import type { Metadata } from "next";
import { OrderStatus } from "@/features/configurator";
import { t } from "@/lib/i18n";

// The address itself is the secret: keep it out of search engines and referrers.
export const metadata: Metadata = { title: t.common.titles.order, robots: { index: false }, referrer: "no-referrer" };

export default async function Page({ params }: PageProps<"/b/[token]">) {
  const { token } = await params;
  return <OrderStatus token={token} />;
}
