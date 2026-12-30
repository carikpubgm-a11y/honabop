import { ButtonLink } from "@/components/ui";
import { DEFAULT_HARDWARE_RULES } from "@/lib/contracts";
import { formatMm, formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";
import { PAGES } from "@/lib/site-map";
import { cx } from "@/lib/cx";
import type { Shape } from "./camera";
import { labelsOf, type StoryLabel } from "./labels";
import { storyBuild } from "./scenes";
import s from "./story.module.css";

const text = t.hero.story;
const parts = storyBuild.parts.length;
const fasteners = storyBuild.hardwareItems.reduce((sum, item) => sum + item.places.length, 0);
const unconfirmed = !DEFAULT_HARDWARE_RULES.confirmed;

const box = "page-x flex h-full flex-col";
/** Without the header the words start near the edge; a taller phone gives them some air. */
const top = "pt-[clamp(1.25rem,calc((100svh-41rem)*0.45),7rem)]";

/** The words of the four scenes. Counts are those of the wardrobe in the picture. */
export const copies = [
  <div key="1" className={cx(box, "pb-5 pt-21 lg:justify-center lg:pb-16 lg:pt-24")}>
    <h1 className="max-w-[9ch] text-[clamp(3.25rem,14.5vw,5rem)] leading-[0.86] md:max-lg:max-w-none md:max-lg:text-[4rem] lg:text-[clamp(5rem,8.6vw,9rem)]">{text.first.title}</h1>
    <p className="mt-3 max-w-[36ch] text-[1.0625rem] leading-snug md:max-w-[34ch] md:text-xl lg:mt-7">{text.first.text}</p>
    <div className="mt-auto flex items-center gap-6 lg:mt-9">
      <ButtonLink href={PAGES.build.href} className="min-h-14 px-8 text-lg">
        {text.first.cta}
      </ButtonLink>
    </div>
    <p className={cx(s.hint, "absolute bottom-6 hidden lg:block")}>{text.first.hint}</p>
  </div>,
  <div key="2" className={cx(box, top, "text-paper lg:justify-center lg:pt-0")}>
    <h2 className="max-w-[11ch] text-[clamp(3.25rem,15vw,5.5rem)] leading-[0.86] lg:max-w-[8ch] lg:text-[clamp(4.5rem,7.4vw,8rem)]">{text.second.title(parts)}</h2>
    <p className="mt-4 max-w-[26ch] text-lg leading-snug md:text-xl lg:mt-7">{text.second.text}</p>
  </div>,
  <div key="3" className={cx(box, top, "text-paper lg:justify-end lg:pb-16 lg:pt-0")}>
    <h2 className="text-[clamp(2.75rem,12.6vw,5rem)] leading-[0.86] lg:max-w-[9ch] lg:text-[clamp(3.5rem,5.4vw,6rem)]">{text.third.title}</h2>
    <p className="mt-2 max-w-[46ch] leading-snug lg:mt-5 lg:max-w-[26ch] lg:text-lg">
      {text.third.text(fasteners)} {unconfirmed ? `(${t.engine.rulesUnconfirmed})` : null}
    </p>
  </div>,
  <div key="4" className={cx(box, top, "pb-5 lg:justify-center lg:pb-16 lg:pt-24")}>
    <h2 className="max-w-[10ch] text-[clamp(3rem,13vw,4.75rem)] leading-[0.86] md:max-lg:max-w-none md:max-lg:text-[3.5rem] lg:text-[clamp(4.25rem,6.9vw,7.5rem)]">{text.fourth.title}</h2>
    <div className="mt-auto lg:mt-9">
      <ButtonLink href={PAGES.build.href} className="min-h-14 px-8 text-lg">
        {text.fourth.cta}
      </ButtonLink>
    </div>
  </div>,
] as const;

const Labels = ({ shape, className }: { shape: Shape; className?: string }) => {
  const labels = labelsOf(shape);
  return (
    <div className={className}>
      <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full">
        {labels.map(({ no, x, y, target }) => (
          <line key={no} x1={x * 100} y1={y * 100} x2={target.x * 100} y2={target.y * 100} stroke="#f6f6f3" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
      {labels.map((label) => (
        <span key={label.no} aria-hidden className="absolute size-2 -translate-1/2 rounded-full bg-paper" style={at(label.target)} />
      ))}
      <ul>
        {labels.map((label) => (
          <li
            key={label.no}
            data-label
            style={at(label)}
            className="absolute flex -translate-1/2 items-center gap-2 whitespace-nowrap rounded-sm bg-paper py-1 pl-1 pr-2.5 text-sm leading-none text-graphite lg:text-base"
          >
            <span className="display grid min-w-7 place-items-center rounded-[3px] bg-measure px-1 py-1 text-lg text-white">{label.no}</span>
            <span className="grid gap-0.5">
              <span className="font-semibold">
                {t.engine.parts[label.name]}
                {label.qty > 1 ? <span className="font-normal">, {text.label(label.qty)}</span> : null}
              </span>
              <span className="tabular-nums">
                {formatNumber(label.a)} × {formatMm(label.b)}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
};
const at = ({ x, y }: Pick<StoryLabel, "x" | "y">) => ({ left: `${x * 100}%`, top: `${y * 100}%` });

export const labels = (
  <>
    <Labels shape="wide" className={s.wideOnly} />
    <Labels shape="tall" className={s.tallOnly} />
  </>
);
