"use client";

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import type { Design, FurnitureBuild } from "@/lib/contracts";
import { formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";
import { designPath } from "@/lib/share";
import { AR_HASH, AR_MISSING_HASH, arWay, openQuickLook, sceneViewerUrl } from "./launch";

const text = t.ar;

interface Props {
  open: boolean;
  onClose: () => void;
  work: Design;
  /** The furniture as this variant has it. */
  build: FurnitureBuild;
  name: string;
  maker: string | null;
  /** What the phone will show; on a computer it stands under the QR code. */
  picture: ReactNode;
}

/** The furniture in the customer's own room, through the camera of the phone. */
export function ArSheet({ open, onClose, ...rest }: Props) {
  return (
    <Sheet open={open} onClose={onClose} title={text.title}>
      <Content {...rest} />
    </Sheet>
  );
}

const onHash = (changed: () => void) => {
  window.addEventListener("hashchange", changed);
  return () => window.removeEventListener("hashchange", changed);
};

/** Drawn only after a tap, so there is always a window. */
function Content({ work, build, name, maker, picture }: Omit<Props, "open" | "onClose">) {
  const { spec } = work;
  const [way] = useState(arWay);
  // The phone comes back to this very sheet, so the address is watched.
  const missing = useSyncExternalStore(onHash, () => window.location.hash === AR_MISSING_HASH, () => false);
  const link = `${window.location.origin}${designPath(work)}${maker ? `&usta=${maker}` : ""}${AR_HASH}`;
  return (
    <div className="grid gap-5 px-5 pb-8">
      <p>{text.text(`${[spec.width, spec.height, spec.depth].map(formatNumber).join(" × ")} mm`)}</p>
      {missing ? (
        <p role="alert" className="rounded-md bg-clay-pale px-4 py-3 font-medium">
          {text.missing}
        </p>
      ) : null}
      {way === "none" ? (
        <OnPhone link={link} picture={picture} name={name} />
      ) : (
        <>
          <ol className="grid list-decimal gap-1.5 pl-5">
            {text.how.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          {way === "iphone" ? <IPhone build={build} work={work} /> : <Android work={work} title={name} />}
        </>
      )}
      <p className="text-sm text-graphite-soft">{text.note}</p>
    </div>
  );
}

/** The file is ready before the tap: Safari opens the camera only straight from a finger. */
function IPhone({ build, work: { selection } }: { build: FurnitureBuild; work: Design }) {
  const [attempt, setAttempt] = useState(0);
  const [made, setMade] = useState<{ attempt: number; url: string | null } | null>(null);
  useEffect(() => {
    let current = true;
    let url: string | null = null;
    import("./usdz")
      .then(({ makeUsdz }) => makeUsdz(build, selection))
      .then(
        (file) => {
          if (!current) return;
          url = URL.createObjectURL(file);
          setMade({ attempt, url });
        },
        () => current && setMade({ attempt, url: null }),
      );
    return () => {
      current = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [build, selection, attempt]);

  const done = made?.attempt === attempt ? made : null;
  if (done && done.url === null)
    return (
      <div className="grid gap-3">
        <p role="alert">{text.failed}</p>
        <Button tone="secondary" onClick={() => setAttempt(attempt + 1)}>
          {t.common.retry}
        </Button>
      </div>
    );
  return (
    <Button disabled={!done} aria-busy={!done} onClick={() => done?.url && openQuickLook(done.url)}>
      {done ? text.start : text.preparing}
    </Button>
  );
}

function Android({ work, title }: { work: Design; title: string }) {
  const start = () => {
    const back = new URL(window.location.href);
    back.hash = AR_MISSING_HASH;
    window.location.href = sceneViewerUrl({ origin: window.location.origin, design: work, title, back: back.href });
  };
  return <Button onClick={start}>{text.start}</Button>;
}

function OnPhone({ link, picture, name }: { link: string; picture: ReactNode; name: string }) {
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState<"idle" | "copied" | "failed">("idle");
  const [handheld] = useState(() => window.matchMedia("(pointer: coarse)").matches);
  useEffect(() => {
    if (handheld) return;
    let current = true;
    import("qrcode")
      .then(({ toDataURL }) => toDataURL(link, { width: 720, margin: 4, errorCorrectionLevel: "L" }))
      .then(
        (url) => current && setQr(url),
        // The link can still be copied.
        () => {},
      );
    return () => {
      current = false;
    };
  }, [link, handheld]);
  return (
    <>
      <p>{handheld ? text.phone : text.computer}</p>
      {/* eslint-disable-next-line @next/next/no-img-element -- drawn here, nothing to optimise */}
      {qr ? <img src={qr} alt={text.qr} className="w-full max-w-80 rounded-md" /> : null}
      <Button
        tone="secondary"
        className="justify-self-start"
        onClick={() =>
          void navigator.clipboard.writeText(link).then(
            () => setCopied("copied"),
            () => setCopied("failed"),
          )
        }
      >
        {copied === "copied" ? text.copied : text.copy}
      </Button>
      <p role="status" className="text-sm empty:hidden">
        {copied === "failed" ? text.copyFailed : ""}
      </p>
      {handheld ? null : (
        <figure className="hidden md:block">
          <div className="grid h-60 place-items-center rounded-lg bg-clay-pale p-5">{picture}</div>
          <figcaption className="mt-1.5 text-sm text-graphite-soft">{name}, {t.konstruktor.stage.flat.toLowerCase()}</figcaption>
        </figure>
      )}
    </>
  );
}
