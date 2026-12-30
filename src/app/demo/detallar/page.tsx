import type { Metadata } from "next";
import { Detallar } from "./view";
import { t } from "@/lib/i18n";

/** For looking at the exploded view until the order screens use it. */
export const metadata: Metadata = { title: t.explode.title, robots: { index: false, follow: false } };

export default function Page() {
  return <Detallar />;
}
