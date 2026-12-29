"use client";

import Image from "next/image";
import { useEffect, useState, type FormEvent } from "react";
import { Button, ButtonLink, Message, TextField } from "@/components/ui";
import { t } from "@/lib/i18n";
import { siteUrl } from "@/lib/site";
import { downloadFile } from "./csv";
import { formatPhone } from "./describe";
import { Section } from "./pieces";
import { useCabinet } from "./shell";
import { useAction } from "./use-data";

const text = t.maker.share;
const QR_PIXELS = 1200;

export function MakerShare() {
  const { repo, maker } = useCabinet();
  const link = `${siteUrl()}/m/${maker.slug}`;
  const [copied, setCopied] = useState<"yes" | "failed" | null>(null);
  const copy = () =>
    // Missing on plain http.
    (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(
      () => setCopied("yes"),
      () => setCopied("failed"),
    );

  return (
    <div className="grid gap-10">
      <div className="print:hidden">
        <h1 className="text-3xl sm:text-4xl">{text.title}</h1>
        <p className="mt-3 text-lg">{repo.mode === "demo" ? text.demoIntro : text.intro}</p>
        {repo.mode === "demo" ? (
          <Message tone="warning" className="mt-5 max-w-3xl">
            {text.demoOnly}
          </Message>
        ) : null}
        <p className="mt-6 select-all break-all text-xl font-semibold sm:text-2xl">{link}</p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button onClick={() => void copy()}>{text.copy}</Button>
          <ButtonLink tone="secondary" href={`/m/${maker.slug}`}>
            {text.open}
          </ButtonLink>
          <span role="status">{copied === "yes" ? text.copied : copied === "failed" ? text.copyFailed : null}</span>
        </div>
      </div>
      <QrCode link={link} name={maker.name} slug={maker.slug} />
      <Section title={text.profileTitle} className="print:hidden">
        <Profile />
      </Section>
    </div>
  );
}

function QrCode({ link, name, slug }: { link: string; name: string; slug: string }) {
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
    <Section title={text.qrTitle} className="print:text-center">
      {url === null ? <Message tone="error">{text.qrFailed}</Message> : null}
      <div className="flex flex-wrap items-start gap-6 print:block">
        <div className="size-64 bg-white print:mx-auto print:size-[110mm]">
          {url ? <Image src={url} alt={text.qrAlt(link)} width={QR_PIXELS} height={QR_PIXELS} unoptimized className="size-full" /> : null}
        </div>
        <div className="hidden print:block">
          <p className="mt-4 text-3xl font-semibold">{name}</p>
          <p className="mt-2 text-xl">{t.common.tagline}</p>
          <p className="mt-6 text-lg">{text.qrText}</p>
          <p className="mt-1 break-all text-lg">{link}</p>
        </div>
        <div className="grid gap-3 print:hidden">
          <Button tone="secondary" disabled={!url} onClick={() => url && downloadFile(text.qrFile(slug), url)}>
            {text.download}
          </Button>
          <Button tone="secondary" disabled={!url} onClick={() => window.print()}>
            {text.print}
          </Button>
        </div>
      </div>
    </Section>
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
    <form onSubmit={submit} className="grid max-w-2xl gap-5 sm:grid-cols-2">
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
        <Button type="submit" disabled={busy}>
          {text.save}
        </Button>
        <span role="status">{saved ? text.saved : null}</span>
      </div>
    </form>
  );
}
