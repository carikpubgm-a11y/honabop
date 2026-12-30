"use client";

import Image from "next/image";
import Link from "next/link";
import { Fragment, useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Button, ButtonLink, Message, TextField } from "@/components/ui";
import { samples } from "@/content/samples";
import { MakerTelegram } from "@/features/telegram/MakerTelegram";
import type { MakerSite } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { buildFurniture } from "@/lib/engine";
import { t } from "@/lib/i18n";
import { siteUrl } from "@/lib/site";
import { downloadFile } from "./csv";
import { formatPhone } from "./describe";
import { FrontPicture } from "./picture";
import { Page, PageHeading, Section } from "./pieces";
import { useCabinet } from "./shell";
import { FIRST_SITE as FIRST, inkOn } from "./site";
import { useAction, useData } from "./use-data";

const text = t.maker.share;
const QR_PIXELS = 1200;

/** Whole words of the address stay together: it breaks after a slash, or nowhere. */
function Address({ link, className }: { link: string; className?: string }) {
  const parts = link.replace(/^https?:\/\//, "").split("/");
  return (
    <span className={cx("[overflow-wrap:anywhere]", className)}>
      {parts.map((part, i) => (
        <Fragment key={i}>
          {part}
          {i < parts.length - 1 ? "/" : null}
          <wbr />
        </Fragment>
      ))}
    </span>
  );
}

export function MakerShare() {
  const { repo, workshop, maker } = useCabinet();
  const link = `${siteUrl()}/m/${maker.slug}`;
  const { data } = useData(useCallback(async () => ({ site: await workshop.getSite(maker.slug) }), [workshop, maker.slug]));
  const [copied, setCopied] = useState<"yes" | "failed" | null>(null);
  const copy = () =>
    // Missing on plain http.
    (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(
      () => setCopied("yes"),
      () => setCopied("failed"),
    );

  return (
    <Page>
      <PageHeading title={text.title} intro={repo.mode === "demo" ? text.demoIntro : text.intro} />
      <div className="mt-7 grid grid-cols-[minmax(0,1fr)] gap-x-16 gap-y-12 lg:mt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:grid-rows-[auto_1fr] print:mt-0 print:block">
        <section className="border-t-3 border-graphite pt-4 print:hidden">
          <h2 className="font-sans text-base font-normal tracking-normal text-graphite-soft">{text.linkTitle}</h2>
          <p className="display mt-2 select-all text-[clamp(1.75rem,8vw,2.25rem)] leading-[1.1] xl:text-[2.75rem]">
            <Address link={link} />
          </p>
          <div className="mt-5 grid gap-3 sm:flex sm:flex-wrap sm:items-center">
            <Button className="min-h-13" onClick={() => void copy()}>{text.copy}</Button>
            <ButtonLink tone="secondary" className="min-h-13" href={`/m/${maker.slug}`}>
              {text.open}
            </ButtonLink>
            <span role="status" className="empty:absolute">{copied === "yes" ? text.copied : copied === "failed" ? text.copyFailed : null}</span>
          </div>
          {repo.mode === "demo" ? (
            <Message tone="warning" className="mt-5 max-w-3xl">
              {text.demoOnly}
            </Message>
          ) : null}
        </section>
        <Poster link={link} name={maker.name} slug={maker.slug} site={data?.site ?? FIRST} />
        <div className="grid min-w-0 content-start gap-12 print:hidden">
          <Section title={text.profileTitle}>
            <Profile />
          </Section>
          <MakerTelegram makerId={maker.id} />
        </div>
      </div>
    </Page>
  );
}

/** Letters that still go on one line of the poster. */
const SHORT_NAME = 18;
/** Width of a letter of the display face with a little spare, in ems. */
const LETTER = 0.38;
/** Room between two pieces, mm. */
const GAP = 260;

/** One A4 sheet for the workshop door: whose it is, what they make, where to point the phone. */
function Poster({ link, name, slug, site: { accent, headline, logo, samples: chosen } }: { link: string; name: string; slug: string; site: MakerSite }) {
  const [image, setImage] = useState<{ link: string; url: string | null }>();
  useEffect(() => {
    let current = true;
    import("qrcode")
      .then(({ toDataURL }) => toDataURL(link, { width: QR_PIXELS, margin: 4, errorCorrectionLevel: "M" }))
      .then(
        (url) => current && setImage({ link, url }),
        () => current && setImage({ link, url: null }),
      );
    return () => {
      current = false;
    };
  }, [link]);
  const url = image?.link === link ? image.url : undefined;

  return (
    <section aria-label={text.cardLabel} className="min-w-0 lg:row-span-2">
      <div className="@container border border-line bg-white shadow-[0_8px_28px_rgb(35_38_42/0.14)] print:border-0 print:shadow-none">
        <div className="flex aspect-[186/250] flex-col [print-color-adjust:exact]">
          <div className="flex min-h-0 grow flex-col px-[7cqw] pt-[7cqw]" style={{ background: accent, color: inkOn(accent) }}>
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element -- the maker's own small picture from storage, any shape
              <img src={logo.url} alt="" className="mb-[4cqw] h-[12cqw] w-auto max-w-[45cqw] self-start rounded-sm bg-white object-contain p-[1cqw]" />
            ) : null}
            <p className="display leading-[0.95] [overflow-wrap:anywhere]" style={{ fontSize: `${name.length <= SHORT_NAME ? Math.min(30, 86 / (name.length * LETTER)) : 12}cqw` }}>
              {name}
            </p>
            {headline ? <p className="mt-[2.5cqw] text-[5cqw] leading-tight">{headline}</p> : null}
            <Row slugs={chosen} />
          </div>
          <div className="grid grid-cols-[43cqw_minmax(0,1fr)] items-start gap-[4cqw] py-[3cqw] pl-[3cqw] pr-[7cqw] text-graphite">
            <div className="aspect-square">
              {url ? <Image src={url} alt={text.qrAlt(link)} width={QR_PIXELS} height={QR_PIXELS} unoptimized className="size-full" /> : null}
            </div>
            <div className="min-w-0 pt-[3.6cqw]">
              <p className="text-[4.6cqw] font-semibold leading-[1.2]">{text.qrText}</p>
              <p className="mt-[3cqw] text-[3.4cqw] leading-tight">
                <Address link={link} />
              </p>
              {/* Nobody should take the drawn wardrobes for finished work. */}
              <p className="mt-[3cqw] text-[2.6cqw] text-graphite-soft">{t.common.render}</p>
            </div>
          </div>
        </div>
      </div>
      <div className="print:hidden">
        {url === null ? <Message tone="error" className="mt-4">{text.qrFailed}</Message> : null}
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <Button tone="secondary" className="min-h-13" disabled={!url} onClick={() => window.print()}>
            {text.print}
          </Button>
          <Button tone="secondary" className="min-h-13" disabled={!url} onClick={() => url && downloadFile(text.qrFile(slug), url)}>
            {text.download}
          </Button>
        </div>
        <p className="mt-3 text-graphite-soft">
          {text.cardHint}{" "}
          <Link href="/usta/sahifa" className="whitespace-nowrap font-semibold text-graphite underline decoration-line decoration-2 underline-offset-4 hover:decoration-graphite">
            {text.toSite}
          </Link>
        </p>
      </div>
    </section>
  );
}

/** The first pieces of the maker's own page at one scale, on the edge between the wall and the paper. */
function Row({ slugs }: { slugs: string[] }) {
  const pieces = useMemo(() => {
    const found = slugs.flatMap((slug) => {
      const sample = samples.find((item) => item.slug === slug);
      const build = sample ? buildFurniture(sample.spec) : null;
      return sample && build?.ok ? { slug, build, selection: sample.selection, width: sample.spec.width, height: sample.spec.height } : [];
    });
    const shown = found.slice(0, 3);
    return shown.map((piece, i) => ({ ...piece, x: shown.slice(0, i).reduce((sum, { width }) => sum + width + GAP, 0) }));
  }, [slugs]);
  const last = pieces.at(-1);
  if (!last) return <span className="grow" />;
  const height = Math.max(...pieces.map((piece) => piece.height));
  return (
    <svg aria-hidden viewBox={`0 0 ${last.x + last.width} ${height}`} preserveAspectRatio="xMidYMax meet" className="mt-[6cqw] block min-h-0 w-full flex-1">
      {pieces.map((piece) => (
        <g key={piece.slug} transform={`translate(${piece.x} ${height - piece.height})`}>
          <FrontPicture build={piece.build} selection={piece.selection} small />
        </g>
      ))}
    </svg>
  );
}

function Profile() {
  const { repo, maker, setMaker } = useCabinet();
  const [form, setForm] = useState({
    name: maker.name,
    slug: maker.slug,
    phone: maker.phone ? formatPhone(maker.phone) : "",
    city: maker.city,
  });
  const [saved, setSaved] = useState(false);
  const { busy, error, run } = useAction();
  const field = (key: keyof typeof form) => ({
    value: form[key],
    onChange: (event: { target: { value: string } }) => {
      setSaved(false);
      setForm({ ...form, [key]: event.target.value });
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      setMaker(
        await repo.saveMaker({
          name: form.name,
          slug: form.slug.trim(),
          phone: form.phone.trim() || null,
          city: form.city,
        }),
      );
      setSaved(true);
    });
  };
  return (
    <form onSubmit={submit} className="grid max-w-3xl gap-5 sm:grid-cols-2">
      <TextField label={text.name} hint={text.nameHint} autoComplete="organization" maxLength={80} required {...field("name")} />
      <TextField label={text.slug} hint={text.slugHint} autoCapitalize="none" autoComplete="off" spellCheck={false} maxLength={40} required {...field("slug")} />
      <TextField label={text.phone} hint={text.phoneHint} type="tel" autoComplete="tel" {...field("phone")} />
      <TextField label={text.city} autoComplete="address-level2" maxLength={80} {...field("city")} />
      {error ? (
        <Message tone="error" className="sm:col-span-2">
          {error}
        </Message>
      ) : null}
      <div className="flex items-center gap-4 sm:col-span-2">
        <Button type="submit" tone="secondary" disabled={busy}>
          {text.save}
        </Button>
        <span role="status">{saved ? text.saved : null}</span>
      </div>
    </form>
  );
}
