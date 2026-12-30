"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Button, Message, Sheet, TextField } from "@/components/ui";
import type { Maker, Repository, WorkshopRepository } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { getRepository } from "@/lib/data";
import { dataMode } from "@/lib/data/mode";
import { getWorkshop } from "@/lib/data/workshop";
import { hasDamagedPrices, signIn, signOut } from "@/lib/data/supabase";
import { t } from "@/lib/i18n";
import { usePriceSaving, type PriceSaving } from "./price-saving";
import { Page, PageHeading } from "./pieces";
import { useAction, useData } from "./use-data";
import "./print.css";

const text = t.maker.shell;

interface Cabinet {
  repo: Repository;
  /** Remnants, calendar, the maker's own page. */
  workshop: WorkshopRepository;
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

const NAV = {
  today: "/usta",
  orders: "/usta/buyurtmalar",
  calendar: "/usta/kalendar",
  cutting: "/usta/kesish",
  remnants: "/usta/qoldiqlar",
  prices: "/usta/narxlar",
  hardware: "/usta/qoidalar",
  customers: "/usta/mijozlar",
  report: "/usta/hisobot",
  site: "/usta/sahifa",
  share: "/usta/havola",
} as const;
type NavKey = keyof typeof NAV;

const GROUPS: { title: string; keys: NavKey[] }[] = [
  { title: text.groups.work, keys: ["today", "orders", "calendar", "cutting", "remnants"] },
  { title: text.groups.money, keys: ["prices", "hardware", "customers", "report"] },
  { title: text.groups.shop, keys: ["site", "share"] },
];
/** On a phone four places stand under the thumb, the rest is behind "more". */
const PHONE: NavKey[] = ["today", "orders", "cutting", "prices"];

/** Headings that do not depend on the maker's data, so they can come with the first HTML. */
const OPENINGS: Record<string, { title: string; intro?: string } | undefined> = {
  [NAV.orders]: { title: t.maker.board.title },
  [NAV.cutting]: { title: t.maker.batch.title },
  [NAV.remnants]: { title: t.maker.remnants.title, intro: t.maker.remnants.intro },
  [NAV.prices]: { title: t.maker.prices.title, intro: t.maker.prices.intro },
  [NAV.hardware]: { title: t.maker.rules.title, intro: t.maker.rules.intro },
  [NAV.customers]: { title: t.maker.customers.title },
  [NAV.report]: { title: t.maker.report.title, intro: t.maker.report.intro },
  [NAV.site]: { title: t.maker.site.title, intro: t.maker.site.intro },
  [NAV.share]: { title: t.maker.share.title, intro: dataMode === "demo" ? t.maker.share.demoIntro : t.maker.share.intro },
};

const isCurrent = (path: string, key: NavKey) => path === NAV[key] || (key === "orders" && path.startsWith("/usta/buyurtma/"));

const loadMaker = async () => {
  const maker = await getRepository().getCurrentMaker();
  return { maker, damagedPrices: hasDamagedPrices() };
};

export function MakerShell({ children }: { children: ReactNode }) {
  const { data, error, reload, setData } = useData(loadMaker);
  const maker = data?.maker ?? null;
  const opening = OPENINGS[usePathname()];
  const setMaker = useCallback((next: Maker) => setData({ maker: next, damagedPrices: hasDamagedPrices() }), [setData]);

  const onSignOut = dataMode === "supabase" && maker ? () => void signOut().then(reload) : undefined;

  return (
    <div className="lg:grid lg:grid-cols-[13.5rem_minmax(0,1fr)] print:block">
      {/* One note for both places: over the page on a phone, at the foot of the side menu on a wide screen. */}
      {dataMode === "demo" ? (
        <aside
          aria-label={t.common.demoLabel}
          data-testid="demo-banner"
          className="bg-graphite px-4 py-1.5 text-center text-sm text-paper lg:fixed lg:bottom-0 lg:left-0 lg:z-10 lg:w-[13.4rem] lg:bg-paper lg:px-6 lg:py-5 lg:text-left lg:text-graphite-soft print:hidden"
        >
          {t.common.demoMode}
        </aside>
      ) : null}
      <SideMenu name={maker?.name} onSignOut={onSignOut} />
      <main id="main" className="min-w-0 pb-24 lg:col-start-2 lg:min-h-dvh lg:pb-0 print:p-0">
        {maker ? (
          <CabinetProvider key={maker.id} maker={maker} setMaker={setMaker}>
            {data?.damagedPrices ? (
              <Message tone="error" className="m-4 sm:mx-8 lg:mx-10 print:hidden">
                {t.maker.prices.damaged}
              </Message>
            ) : null}
            {children}
          </CabinetProvider>
        ) : (
          <Page>
            {error ? (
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
          </Page>
        )}
      </main>
      <PhoneMenu name={maker?.name} onSignOut={onSignOut} />
    </div>
  );
}

function CabinetProvider({ maker, setMaker, children }: Pick<Cabinet, "maker" | "setMaker"> & { children: ReactNode }) {
  const repo = getRepository();
  const prices = usePriceSaving(repo, setMaker);
  const cabinet = useMemo(() => ({ repo, workshop: getWorkshop(), maker, setMaker, prices }), [repo, maker, setMaker, prices]);
  return <CabinetContext value={cabinet}>{children}</CabinetContext>;
}

interface MenuProps {
  name?: string;
  onSignOut?: () => void;
}

function SideMenu({ name, onSignOut }: MenuProps) {
  const path = usePathname();
  return (
    <header className="sticky top-0 hidden h-dvh flex-col overflow-y-auto border-r border-line bg-paper px-3 pb-24 pt-6 lg:col-start-1 lg:row-start-1 lg:flex print:hidden">
      <p className="display break-words px-3 text-[1.75rem]">{name ?? text.title}</p>
      <nav aria-label={text.navLabel} className="mt-6 grid gap-5">
        {GROUPS.map(({ title, keys }) => (
          <div key={title}>
            <p className="px-3 text-sm text-graphite-soft">{title}</p>
            <ul className="mt-1 grid">
              {keys.map((key) => (
                <li key={key}>
                  <Link
                    href={NAV[key]}
                    aria-current={isCurrent(path, key) ? "page" : undefined}
                    className={cx("flex min-h-10 items-center rounded-md px-3", isCurrent(path, key) ? "bg-graphite font-semibold text-paper" : "hover:bg-paper-deep")}
                  >
                    {text.nav[key]}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      {onSignOut ? (
        <button type="button" onClick={onSignOut} className="mt-5 min-h-11 px-3 text-left text-graphite-soft underline underline-offset-4">
          {text.signOut}
        </button>
      ) : null}
    </header>
  );
}

function PhoneMenu({ name, onSignOut }: MenuProps) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const rest = GROUPS.map(({ title, keys }) => ({ title, keys: keys.filter((key) => !PHONE.includes(key)) }));
  const inRest = rest.some(({ keys }) => keys.some((key) => isCurrent(path, key)));
  const item = (active: boolean) =>
    cx("display flex min-h-16 min-w-0 items-center justify-center text-[clamp(1rem,4.9vw,1.2rem)]", active && "bg-graphite text-paper");
  return (
    <>
      <nav aria-label={text.navLabel} className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-[0.85fr_1.35fr_0.9fr_1fr_0.8fr] border-t border-graphite bg-paper lg:hidden print:hidden">
        {PHONE.map((key) => (
          <Link key={key} href={NAV[key]} aria-current={isCurrent(path, key) ? "page" : undefined} className={item(isCurrent(path, key))}>
            {text.nav[key]}
          </Link>
        ))}
        <button type="button" aria-expanded={open} onClick={() => setOpen(true)} className={item(inRest)}>
          {text.nav.more}
        </button>
      </nav>
      <Sheet open={open} onClose={() => setOpen(false)} title={name ?? text.moreTitle}>
        <nav aria-label={text.moreTitle} className="grid gap-5 px-5 pb-8 pt-1">
          {rest.map(({ title, keys }) => (
            <div key={title}>
              <p className="text-graphite-soft">{title}</p>
              <ul className="mt-1 border-b border-line">
                {keys.map((key) => (
                  <li key={key} className="border-t border-line">
                    <Link
                      href={NAV[key]}
                      onClick={() => setOpen(false)}
                      aria-current={isCurrent(path, key) ? "page" : undefined}
                      className={cx("display flex min-h-14 items-center text-[1.6rem]", isCurrent(path, key) && "underline decoration-3 underline-offset-8")}
                    >
                      {text.nav[key]}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {onSignOut ? (
            <Button tone="secondary" className="min-h-13" onClick={onSignOut}>
              {text.signOut}
            </Button>
          ) : null}
        </nav>
      </Sheet>
    </>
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
