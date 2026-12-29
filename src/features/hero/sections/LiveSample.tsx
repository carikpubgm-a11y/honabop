"use client";
import dynamic from "next/dynamic";
import { useId, useMemo, useState } from "react";
import { Button, ButtonLink, SamplePriceTag } from "@/components/ui";
import { TIERS, type Tier, type TierSelection, type WardrobeSpec } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { buildWardrobe, quote, samplePriceList } from "@/lib/engine";
import { formatMm, formatSom } from "@/lib/format";
import { t } from "@/lib/i18n";

const WardrobeViewer = dynamic(() => import("@/features/configurator/viewer/WardrobeViewer"), { ssr: false });

const text = t.hero.sample;

/** Three sizes with a sensible inside for each. */
const samples = [
  { width: 1200, sections: ["shelves", "rail"] },
  { width: 1800, sections: ["shelves", "rail", "drawers"] },
  { width: 2400, sections: ["shelves", "rail", "rail", "drawers"] },
] as const satisfies readonly { width: number; sections: readonly WardrobeSpec["sections"][number][] }[];

const specs = samples.map(
  ({ width, sections }): WardrobeSpec => ({ width, height: 2300, depth: 600, sections: [...sections], doors: true, mount: "freestanding" }),
);

export default function LiveSample() {
  const [size, setSize] = useState(1);
  const [tier, setTier] = useState<Tier>("medium");
  const [open, setOpen] = useState(false);
  const prices = useMemo(() => samplePriceList(), []);
  const spec = specs[size]!;
  const selection = useMemo((): TierSelection => ({ tier, variant: 2 }), [tier]);
  const build = useMemo(() => buildWardrobe(spec), [spec]);
  const offer = quote(build, prices, selection);

  return (
    <div className="grid gap-8 md:grid-cols-[1.6fr_1fr] md:gap-12">
      <WardrobeViewer
        build={build}
        selection={selection}
        doorsOpen={open}
        showDimensions
        label={text.viewerLabel(formatMm(spec.width))}
        className="h-[24rem] rounded-lg bg-paper-deep md:h-[36rem]"
      />
      <div className="flex flex-col gap-7">
        <Choice
          label={text.width}
          options={specs.map((item, i) => ({ value: i, label: formatMm(item.width) }))}
          value={size}
          onChange={setSize}
        />
        <Choice label={text.tier} options={TIERS.map((value) => ({ value, label: text.tiers[value] }))} value={tier} onChange={setTier} />
        <Button tone="secondary" className="self-start" onClick={() => setOpen(!open)}>
          {open ? text.closeDoors : text.openDoors}
        </Button>
        <dl aria-live="polite" className="grid gap-y-2 border-t border-line pt-6 text-lg tabular-nums">
          <Row term={text.parts}>{text.partsCount(build.cutList.reduce((sum, item) => sum + item.qty, 0))}</Row>
          <Row term={text.lead}>{text.leadDays(offer.leadDays)}</Row>
          <Row term={text.price}>
            <span className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
              {offer.isSample ? <SamplePriceTag /> : null}
              <strong className="text-2xl font-bold">{formatSom(offer.total)}</strong>
            </span>
          </Row>
        </dl>
        <ButtonLink href="/demo" className="min-h-13 self-start px-7 text-lg">
          {text.toDemo}
        </ButtonLink>
      </div>
    </div>
  );
}

function Row({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-6">
      <dt>{term}</dt>
      <dd className="font-semibold">{children}</dd>
    </div>
  );
}

interface ChoiceProps<T extends string | number> {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

function Choice<T extends string | number>({ label, options, value, onChange }: ChoiceProps<T>) {
  const name = useId();
  return (
    <fieldset>
      <legend className="mb-2 font-semibold">{label}</legend>
      <div className="grid grid-cols-3 overflow-hidden rounded-md border border-graphite">
        {options.map((option) => (
          <label
            key={option.value}
            className={cx(
              "relative flex min-h-12 cursor-pointer items-center justify-center border-l border-graphite px-1 text-center font-medium tabular-nums first:border-l-0",
              "has-[:focus-visible]:outline-3 has-[:focus-visible]:-outline-offset-3 has-[:focus-visible]:outline-measure",
              option.value === value ? "bg-graphite text-paper" : "hover:bg-paper-deep",
            )}
          >
            <input
              type="radio"
              name={name}
              className="sr-only"
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
