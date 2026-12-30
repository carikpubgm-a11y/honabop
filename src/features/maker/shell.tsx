"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Button, DemoBanner, Message, TextField } from "@/components/ui";
import type { Maker, Repository } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { getRepository } from "@/lib/data";
import { dataMode } from "@/lib/data/mode";
import { hasDamagedPrices, signIn, signOut } from "@/lib/data/supabase";
import { t } from "@/lib/i18n";
import { usePriceSaving, type PriceSaving } from "./price-saving";
import { PageHeading } from "./pieces";
import { useAction, useData } from "./use-data";
import "./print.css";

const text = t.maker.shell;

interface Cabinet {
  repo: Repository;
  maker: Maker;
  setMaker: (maker: Maker) => void;
  prices: PriceSaving;
}

const CabinetContext = createContext<Cabinet | null>(null);

/** Only for components rendered inside MakerShell. */
export function useCabinet(): Cabinet {
  const cabinet = useContext(CabinetContext);
  if (!cabinet) throw new Error("useCabinet must be used inside MakerShell");
  return cabinet;
}

const NAV = [
  { href: "/usta", label: text.nav.orders },
  { href: "/usta/kesish", label: text.nav.cutting },
  { href: "/usta/narxlar", label: text.nav.prices },
  { href: "/usta/havola", label: text.nav.share },
];

/** Headings that do not depend on the maker's data, so they can come with the first HTML. */
const OPENINGS: Record<string, { title: string; intro: string } | undefined> = {
  "/usta/narxlar": { title: t.maker.prices.title, intro: t.maker.prices.intro },
  "/usta/havola": { title: t.maker.share.title, intro: dataMode === "demo" ? t.maker.share.demoIntro : t.maker.share.intro },
};

const isCurrent = (path: string, href: string) =>
  href === "/usta" ? path === "/usta" || path.startsWith("/usta/buyurtma") : path === href;

const loadMaker = async () => {
  const maker = await getRepository().getCurrentMaker();
  return { maker, damagedPrices: hasDamagedPrices() };
};

export function MakerShell({ children }: { children: ReactNode }) {
  const { data, error, reload, setData } = useData(loadMaker);
  const maker = data?.maker ?? null;
  const opening = OPENINGS[usePathname()];
  const setMaker = useCallback((next: Maker) => setData({ maker: next, damagedPrices: hasDamagedPrices() }), [setData]);

  return (
    <>
      {dataMode === "demo" ? <DemoBanner /> : null}
      <Header name={maker?.name} onSignOut={dataMode === "supabase" && maker ? () => void signOut().then(reload) : undefined} />
      <main id="main" className="mx-auto w-full max-w-6xl px-4 pb-20 pt-6 sm:px-6 print:max-w-none print:p-0">
        {maker ? (
          <CabinetProvider key={maker.id} maker={maker} setMaker={setMaker}>
            {data?.damagedPrices ? (
              <Message tone="error" className="mb-6 print:hidden">
                {t.maker.prices.damaged}
              </Message>
            ) : null}
            {children}
          </CabinetProvider>
        ) : error ? (
          <Message tone="error">
            <p>{error}</p>
            <Button tone="secondary" className="mt-3" onClick={() => void reload()}>
              {t.common.retry}
            </Button>
          </Message>
        ) : data ? (
          <SignIn onDone={reload} />
        ) : (
          <>
            {opening ? <PageHeading {...opening} /> : null}
            <Loading />
          </>
        )}
      </main>
    </>
  );
}

function CabinetProvider({ maker, setMaker, children }: Pick<Cabinet, "maker" | "setMaker"> & { children: ReactNode }) {
  const repo = getRepository();
  const prices = usePriceSaving(repo, setMaker);
  const cabinet = useMemo(() => ({ repo, maker, setMaker, prices }), [repo, maker, setMaker, prices]);
  return <CabinetContext value={cabinet}>{children}</CabinetContext>;
}

function Header({ name, onSignOut }: { name?: string; onSignOut?: () => void }) {
  const path = usePathname();
  return (
    <header className="border-b border-line print:hidden">
      <div className="mx-auto max-w-6xl px-4 pt-4 sm:px-6 md:flex md:items-end md:justify-between md:gap-8">
        <div className="flex min-w-0 items-baseline justify-between gap-4 md:pb-3">
          <p className="min-w-0 truncate text-lg font-semibold tracking-tight">{name ?? text.title}</p>
          {onSignOut ? (
            <button type="button" onClick={onSignOut} className="min-h-11 shrink-0 text-graphite-soft underline underline-offset-4">
              {text.signOut}
            </button>
          ) : null}
        </div>
        <nav aria-label={text.navLabel} className="-mx-4 flex overflow-x-auto px-2 sm:-mx-2 sm:px-0">
          {NAV.map(({ href, label }) => {
            const current = isCurrent(path, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={current ? "page" : undefined}
                className={cx(
                  "flex min-h-12 grow items-center justify-center whitespace-nowrap border-b-3 px-2 text-[15px] sm:px-4 sm:text-base md:grow-0",
                  current ? "border-graphite font-semibold" : "border-transparent text-graphite-soft hover:border-line",
                )}
              >
                {label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}

export function Loading() {
  return (
    <p role="status" className="py-10 text-graphite-soft">
      {t.common.loading}
    </p>
  );
}

function SignIn({ onDone }: { onDone: () => Promise<void> }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { busy, error, run } = useAction();
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      await signIn(email.trim(), password);
      await onDone();
    });
  };
  return (
    <form onSubmit={submit} className="mx-auto grid max-w-sm gap-5 py-8">
      <div className="grid gap-2">
        <h1 className="text-title">{t.maker.signIn.title}</h1>
        <p className="text-graphite-soft">{t.maker.signIn.text}</p>
      </div>
      <TextField
        label={t.maker.signIn.email}
        type="email"
        autoComplete="username"
        required
        value={email}
        onChange={(event) => setEmail(event.target.value)}
      />
      <TextField
        label={t.maker.signIn.password}
        type="password"
        autoComplete="current-password"
        required
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />
      {error ? <Message tone="error">{error}</Message> : null}
      <Button type="submit" disabled={busy}>
        {busy ? t.maker.signIn.submitting : t.maker.signIn.submit}
      </Button>
    </form>
  );
}
