import type { Metadata } from "next";
import { OrderStatus } from "@/features/configurator";

// The address itself is the secret: keep it out of search engines and referrers.
export const metadata: Metadata = { title: "Buyurtma holati", robots: { index: false }, referrer: "no-referrer" };

export default async function Page({ params }: PageProps<"/b/[token]">) {
  const { token } = await params;
  return <OrderStatus token={token} />;
}
