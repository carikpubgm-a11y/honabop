"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Button, ButtonLink, Message, TextField } from "@/components/ui";
import { samples as allSamples } from "@/content/samples";
import type { Maker, MakerSite } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";
import { TextArea } from "./form";
import { shrinkLogo } from "./logo";
import { Furniture } from "./picture";
import { Page, PageHeading } from "./pieces";
import { Loading, useCabinet } from "./shell";
import { useAction, useData } from "./use-data";

const text = t.maker.site;
const ACCENTS: Record<keyof typeof text.accents, string> = { graphite: "#23262a", blue: "#22408c", clay: "#a4543a", oak: "#c79a63", green: "#46604f", wine: "#6d2438" };
/** Chosen for a maker who has no page yet. Nothing is stored before they press "save". */
export const FIRST_SITE: MakerSite = { headline: t.common.tagline, about: "", accent: ACCENTS.graphite, logo: null, samples: allSamples.slice(0, 6).map(({ slug }) => slug), workHours: "", telegram: "" };

export function MakerSitePage() {
  const { workshop, maker } = useCabinet();
  const { data, error, setData } = useData(useCallback(async () => ({ site: await workshop.getSite(maker.slug) }), [workshop, maker.slug]));
  if (error && !data) return <Page><Message tone="error">{error}</Message></Page>;
  if (!data) return <Page><PageHeading title={text.title} intro={text.intro} /><Loading /></Page>;
  return <SiteForm stored={data.site} onSaved={(site) => setData({ site })} />;
}

function SiteForm({ stored, onSaved }: { stored: MakerSite | null; onSaved: (site: MakerSite) => void }) {
  const { repo, workshop, maker } = useCabinet();
  /** Only what was touched here: the rest follows what is stored, also when another window saves. */
  const [edits, setEdits] = useState<Partial<MakerSite>>({});
  const [saved, setSaved] = useState(false);
  const [badLogo, setBadLogo] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const { busy, error, run } = useAction();
  const site = { ...(stored ?? FIRST_SITE), ...edits };
  const unsaved = Object.keys(edits).length > 0;
  const set = (change: Partial<MakerSite>) => {
    setSaved(false);
    setEdits((now) => ({ ...now, ...change }));
  };
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      const sent = edits;
      onSaved(await workshop.saveSite({ ...((await workshop.getSite(maker.slug)) ?? FIRST_SITE), ...sent }));
      setEdits((now) => (now === sent ? {} : now));
      setSaved(true);
    });
  };
  const pickLogo = (picked: File | undefined) => {
    setBadLogo(false);
    if (picked) void shrinkLogo(picked).then((logo) => set({ logo }), () => setBadLogo(true));
  };
  const toggle = (slug: string) => set({ samples: site.samples.includes(slug) ? site.samples.filter((other) => other !== slug) : [...site.samples, slug] });

  return (
    <Page className="pb-0 lg:pb-0">
      <PageHeading
        title={text.title}
        intro={text.intro}
        aside={stored ? <ButtonLink tone="secondary" className="min-h-12" href={`/m/${maker.slug}`}>{text.open}</ButtonLink> : null}
      />
      {repo.mode === "demo" ? <Message tone="warning" className="mt-6 max-w-3xl">{text.demoText}</Message> : null}
      <form onSubmit={submit}>
        <div className="mt-5 flex flex-col gap-6 sm:mt-8 lg:mt-10 xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] xl:gap-14">
          {/* On a phone it stays in sight while the words and the colour are being chosen. */}
          <div className="sticky top-0 z-10 -mx-4 bg-paper px-4 pb-3 pt-2 sm:-mx-8 sm:px-8 xl:order-last xl:top-6 xl:mx-0 xl:self-start xl:p-0">
            <p className="mb-2 hidden text-graphite-soft xl:block">{text.preview}</p>
            <Preview site={site} maker={maker} />
          </div>
          <div className="grid content-start gap-7">
            <TextField label={text.headline} hint={text.headlineHint} placeholder={text.headlineExample} maxLength={80} value={site.headline} onChange={(event) => set({ headline: event.target.value })} />
            <fieldset>
              <legend className="mb-2 font-semibold">{text.accent}</legend>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(ACCENTS) as (keyof typeof ACCENTS)[]).map((key) => (
                  <label key={key} title={text.accents[key]} className="cursor-pointer">
                    <input type="radio" name="accent" className="peer sr-only" aria-label={text.accents[key]} checked={site.accent.toLowerCase() === ACCENTS[key]} onChange={() => set({ accent: ACCENTS[key] })} />
                    <span className="block size-13 rounded-md outline-offset-3 peer-checked:outline-3 peer-checked:outline-graphite peer-focus-visible:outline-3 peer-focus-visible:outline-measure" style={{ background: ACCENTS[key] }} />
                  </label>
                ))}
                <label className="flex min-h-13 cursor-pointer items-center gap-2 font-medium">
                  <input type="color" value={site.accent} onChange={(event) => set({ accent: event.target.value })} className="size-13 cursor-pointer rounded-md border border-line bg-white p-1" />
                  {text.accentCustom}
                </label>
              </div>
            </fieldset>
            <div>
              <p className="font-semibold" id="logo-label">{text.logo}</p>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                {site.logo ? (
                  // eslint-disable-next-line @next/next/no-img-element -- the maker's own small picture from storage, any shape
                  <img src={site.logo.url} alt={text.logoAlt(maker.name)} className="h-16 w-auto max-w-40 rounded-md border border-line bg-white object-contain p-1.5" />
                ) : null}
                <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" aria-labelledby="logo-label" className="sr-only" tabIndex={-1} onChange={(event) => (pickLogo(event.target.files?.[0]), (event.target.value = ""))} />
                <Button tone="secondary" className="min-h-12" onClick={() => file.current?.click()}>{text.logoAdd}</Button>
                {site.logo ? <Button tone="quiet" className="min-h-12" onClick={() => set({ logo: null })}>{text.logoRemove}</Button> : null}
              </div>
              <p className={cx("mt-2 text-sm", badLogo ? "font-medium text-danger" : "text-graphite-soft")} role={badLogo ? "alert" : undefined}>{badLogo ? text.logoBad : text.logoHint}</p>
            </div>
            <TextArea label={text.about} hint={text.aboutHint} rows={5} maxLength={1000} value={site.about} onChange={(event) => set({ about: event.target.value })} />
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField label={text.workHours} placeholder={text.workHoursExample} maxLength={80} value={site.workHours} onChange={(event) => set({ workHours: event.target.value })} />
              <TextField label={text.telegram} placeholder={text.telegramExample} maxLength={60} autoCapitalize="none" autoComplete="off" spellCheck={false} value={site.telegram} onChange={(event) => set({ telegram: event.target.value })} />
            </div>
          </div>
        </div>
        <section className="mt-14">
          <h2 className="flex flex-wrap items-baseline gap-x-4 text-head">
            {text.samples} <span className="font-sans text-base font-normal tracking-normal text-graphite-soft">{text.samplesCount(site.samples.length)}</span>
          </h2>
          <p className="mt-2 max-w-2xl text-graphite-soft">{text.samplesHint}</p>
          <ul className="mt-5 grid grid-cols-2 gap-x-4 gap-y-7 [--k:0.045] sm:grid-cols-3 xl:grid-cols-6">
            {allSamples.map(({ slug, title, spec, selection }) => {
              const on = site.samples.includes(slug);
              return (
                <li key={slug} className="flex">
                  <label className="flex w-full cursor-pointer flex-col">
                    <span className={cx("flex grow items-end border-b-4 pb-0", on ? "border-graphite" : "border-line opacity-60")}>
                      <Furniture small spec={spec} selection={selection} scale={Math.min(0.045, 150 / spec.width)} />
                    </span>
                    <span className="mt-2 grid min-h-14 grid-cols-[1.75rem_minmax(0,1fr)] items-start gap-2">
                      <input type="checkbox" className="size-6 accent-graphite" checked={on} disabled={!on && site.samples.length >= 24} onChange={() => toggle(slug)} />
                      <span className="text-[15px] leading-tight">
                        {title}
                        <span className="block text-graphite-soft">{formatNumber(spec.width)} × {formatNumber(spec.height)}</span>
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </section>
        <div className="sticky bottom-16 z-10 -mx-4 mt-12 flex flex-wrap items-center justify-end gap-x-5 gap-y-2 border-t border-graphite bg-paper px-4 py-3 sm:-mx-8 sm:px-8 lg:bottom-0 lg:-mx-10 lg:px-10">
          <span role="status" className={cx("text-sm empty:absolute", error ? "font-medium text-danger" : "text-graphite-soft")}>{error ?? (busy ? text.saving : saved && !unsaved ? text.saved : null)}</span>
          <Button type="submit" disabled={busy} className="min-h-13 min-w-40 grow sm:grow-0">{text.save}</Button>
        </div>
      </form>
    </Page>
  );
}

/** Black or white, whichever reads better on the colour. */
export function inkOn(accent: string): string {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const value = parseInt(accent.slice(at, at + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  // Contrast with black and with white is equal at this luminance.
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? "#000000" : "#ffffff";
}

/** The top of the shop as the customer sees it: the maker's wall with their pieces at one scale. */
export function Preview({ site: { accent, headline, logo, samples }, maker: { name, slug }, compact }: { site: MakerSite; maker: Pick<Maker, "name" | "slug">; /** Always as on a phone, without the button and the address. */ compact?: boolean }) {
  const chosen = samples.flatMap((wanted) => allSamples.find((sample) => sample.slug === wanted) ?? []);
  const ink = inkOn(accent);
  const wide = (classes: string) => (compact ? null : classes);
  return (
    <div className="overflow-hidden rounded-md border border-line bg-paper-deep" aria-label={text.preview} role="group">
      <div className={cx("px-4 pt-3.5", wide("xl:px-7 xl:pt-6"))} style={{ background: accent, color: ink }}>
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element -- as above
          <img src={logo.url} alt="" className={cx("float-right h-10 w-auto max-w-28 rounded-sm bg-white object-contain p-1", wide("xl:float-none xl:mb-4 xl:h-14 xl:max-w-44"))} />
        ) : null}
        <p className={cx("display text-[2rem] leading-none [overflow-wrap:anywhere]", wide("xl:text-[3.5rem]"))}>{name}</p>
        <p className={cx("mt-1.5 min-h-5 leading-tight", wide("xl:mt-3 xl:min-h-7 xl:text-xl"))}>{headline}</p>
        <p className={cx("mt-4 hidden min-h-11 items-center rounded-md px-5 font-semibold", wide("xl:inline-flex"))} style={{ background: ink, color: accent }}>
          {text.order}
        </p>
        <div className={cx("-mx-4 mt-2.5 overflow-x-auto px-4 [scrollbar-width:none]", wide("xl:-mx-7 xl:mt-5 xl:px-7"))} tabIndex={0} role="group" aria-label={text.samples}>
          <div className={cx("flex min-h-20 min-w-max items-end gap-4 [--k:0.032]", wide("xl:min-h-36 xl:gap-6 xl:[--k:0.06]"))}>
            {chosen.map(({ slug: key, spec, selection }) => (
              <Furniture key={key} small spec={spec} selection={selection} scale="var(--k)" shadow="light" />
            ))}
          </div>
        </div>
      </div>
      <p className={cx("hidden px-7 py-4 text-[15px] text-graphite-soft", wide("xl:block"))}>
        <Link href={`/m/${slug}`} prefetch={false} className="break-all underline underline-offset-4">/m/{slug}</Link>
      </p>
    </div>
  );
}
