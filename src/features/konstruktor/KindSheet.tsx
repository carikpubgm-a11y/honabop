"use client";

import Link from "next/link";
import { Sheet } from "@/components/ui";
import { FURNITURE_KINDS, KIND_SLUGS, type FurnitureKind } from "@/lib/contracts";
import { defaultSpec, readyKinds } from "@/lib/engine";
import { t } from "@/lib/i18n";
import { Mini } from "./panels";

const text = t.konstruktor;

/** The way to the other kinds of furniture. Each keeps its own unfinished work, and the order still goes to the same maker. */
export function KindSheet({ open, onClose, kind, maker }: { open: boolean; onClose: () => void; kind: FurnitureKind; maker: string | null }) {
  return (
    <Sheet open={open} onClose={onClose} title={text.others.title}>
      <div className="px-5 pb-8">
        <p className="pb-4 text-graphite-soft">{text.others.text(text.kinds[kind].toLowerCase())}</p>
        <ul>
          {FURNITURE_KINDS.filter((one) => one !== kind && readyKinds.includes(one)).map((one) => (
            <li key={one} className="border-t border-line">
              <Link href={`/konstruktor/${KIND_SLUGS[one]}${maker ? `?usta=${encodeURIComponent(maker)}` : ""}`} className="flex min-h-20 items-center gap-5 py-2.5 hover:bg-paper-deep">
                <Mini spec={defaultSpec(one)} selection={{ tier: "economy", variant: 2 }} className="h-16 w-24 shrink-0" />
                <span className="display text-[1.75rem]">{text.kinds[one]}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Sheet>
  );
}
