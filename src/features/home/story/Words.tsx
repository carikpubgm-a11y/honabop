import Link from "next/link";
import { ButtonLink } from "@/components/ui";
import { DEFAULT_HARDWARE_RULES } from "@/lib/contracts";
import { dataMode } from "@/lib/data/mode";
import { formatMm, formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";
import { designPath } from "@/lib/share";
import { PAGES } from "@/lib/site-map";
import { cx } from "@/lib/cx";
import { kindItems } from "../sections/pictures";
import { FRAME, type Shape } from "./camera";
import { labelsOf, sizesOf, type StoryLabel } from "./labels";
import { storyBuild, storyDesign } from "./scenes";
import s from "./story.module.css";

const text = t.hero.story;
const parts = storyBuild.parts.length;
const fasteners = storyBuild.hardwareItems.reduce((sum, item) => sum + item.places.length, 0);
const unconfirmed = !DEFAULT_HARDWARE_RULES.confirmed;

const box = cx(s.box, "page-x flex h-full flex-col");
/** Clear of the slim header; a taller phone gives the words some air. */
const top = "pt-[clamp(4.75rem,calc((100svh-38rem)*0.45),8rem)]";

/** The words of the four scenes. Counts are those of the wardrobe in the picture. */
export const copies = [
  <div key="1" className={cx(box, "pt-19 lg:justify-center lg:pb-28 lg:pt-24")}>
      <h1 className="max-w-[9ch] text-[clamp(2.75rem,min(14vw,8svh),5rem)] leading-[0.95] md:max-lg:max-w-none md:max-lg:text-[4rem] lg:text-[clamp(4.25rem,8vw,8.5rem)]">{text.first.title}</h1>
      <p className="mt-2.5 max-w-[36ch] text-[1.0625rem] leading-snug md:max-w-[34ch] md:text-xl lg:mt-7 lg:max-xl:max-w-[25ch]">{text.first.text(dataMode === "demo")}</p>
      <div className="mt-4 flex items-center gap-2 lg:mt-9 lg:gap-4">
        <ButtonLink href={PAGES.build.href} className="min-h-13 px-7 text-lg lg:min-h-14 lg:px-8">
          {PAGES.build.label}
        </ButtonLink>
        <a href="#ajralish" className={cx(s.hint, "min-h-14 items-center gap-3 rounded-md px-2 font-semibold max-lg:!hidden")}>
          <svg aria-hidden viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth={2.2}>
            <path d="M12 3v17M5 13l7 7 7-7" />
          </svg>
          {text.first.hint}
        </a>
      </div>
      {dataMode === "demo" ? <p className="mt-2 text-sm lg:mt-4 lg:text-base">{text.first.demo}</p> : null}
  </div>,
  <div key="2" className={cx(box, top, s.light, "lg:justify-center lg:pt-0")}>
    <h2 className="max-w-[16ch] text-[clamp(2.75rem,min(14vw,8svh),5.5rem)] leading-[0.95] lg:max-w-[8ch] lg:text-[clamp(3.4rem,6.4vw,7rem)] lg:max-xl:text-[3.2rem]">{text.second.title}</h2>
    <p className="mt-3 max-w-[26ch] text-lg leading-snug md:text-xl lg:mt-6 lg:max-xl:max-w-[18ch] lg:max-xl:text-lg">{text.second.text(parts)}</p>
  </div>,
  <div key="3" className={cx(box, top, s.light, "lg:pt-24")}>
    <h2 className="text-[clamp(2.75rem,12.6vw,5rem)] leading-[0.95] lg:max-w-[9ch] lg:text-[clamp(3rem,5.4vw,6rem)] lg:max-xl:text-[2.4rem]">{text.third.title}</h2>
    <p className={cx(s.note, "mt-2 max-w-[46ch] leading-snug lg:mt-4 lg:max-w-[24ch] lg:text-lg lg:max-xl:max-w-[17ch] lg:max-xl:text-base")}>
      {text.third.text(fasteners)}
      {unconfirmed ? <span className="mt-1.5 block text-sm">{text.third.unconfirmed}</span> : null}
    </p>
  </div>,
  <div key="4" className={cx(box, top, "pb-3 lg:justify-center lg:pb-16 lg:pt-24")}>
    <h2 className="max-w-[15ch] lg:max-w-[10ch] text-[clamp(2.75rem,min(13vw,8svh),4.75rem)] leading-[0.95] md:max-lg:max-w-none md:max-lg:text-[3.5rem] lg:text-[clamp(4.25rem,6.9vw,7.5rem)]">{text.fourth.title}</h2>
    <div className="mt-4 lg:mt-9">
      <ButtonLink href={designPath(storyDesign)} prefetch={false} className="min-h-13 px-7 text-lg lg:min-h-14 lg:px-8">
        {t.hero.adapt}
      </ButtonLink>
    </div>
  </div>,
] as const;

/** Width and height drawn on the first picture. Straight lines with short strokes at their ends, as on a workshop drawing. */
const Sizes = ({ shape, className }: { shape: Shape; className?: string }) => {
  const ratio = FRAME[shape].width / FRAME[shape].height;
  const lines = sizesOf(shape);
  return (
    <div className={className}>
      <svg aria-hidden viewBox={`0 0 ${100 * ratio} 100`} className="absolute inset-0 size-full stroke-measure" strokeWidth={1.75}>
        {lines.map(({ mm, from, to, corners }) => {
          const [a, b] = [from, to].map(({ x, y }) => [x * 100 * ratio, y * 100] as const) as [readonly [number, number], readonly [number, number]];
          return (
            <g key={mm}>
              <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} vectorEffect="non-scaling-stroke" />
              {[a, b].map(([x, y], i) => (
                <g key={i}>
                  <line x1={x - 0.8} y1={y + 0.8} x2={x + 0.8} y2={y - 0.8} vectorEffect="non-scaling-stroke" />
                  <line x1={corners[i]!.x * 100 * ratio} y1={corners[i]!.y * 100} x2={x} y2={y} strokeOpacity={0.6} strokeWidth={1} vectorEffect="non-scaling-stroke" />
                </g>
              ))}
            </g>
          );
        })}
      </svg>
      {lines.map(({ mm, from, to, upright }) => (
        <span
          key={mm}
          style={at({ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 })}
          className={cx("display absolute -translate-1/2 whitespace-nowrap rounded-sm bg-paper px-1.5 py-0.5 text-lg text-measure lg:text-2xl", upright && "-rotate-90")}
        >
          {formatMm(mm)}
        </span>
      ))}
    </div>
  );
};

const Labels = ({ shape, className }: { shape: Shape; className?: string }) => {
  const labels = labelsOf(shape);
  return (
    <div className={className}>
      <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full">
        {labels.map(({ name, x, y, target }) => (
          <line key={name} data-label={name} x1={x * 100} y1={y * 100} x2={target.x * 100} y2={target.y * 100} stroke="#f6f6f3" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
      {labels.map((label) => (
        <span key={label.name} data-label={label.name} aria-hidden className="absolute size-2 -translate-1/2 rounded-full bg-paper" style={at(label.target)} />
      ))}
      <ul>
        {labels.map((label) => (
          <li
            key={label.name}
            data-label={label.name}
            style={at(label)}
            className="absolute flex -translate-1/2 items-center gap-2 whitespace-nowrap rounded-sm bg-paper py-1 pl-1 pr-2.5 text-sm leading-none text-graphite lg:text-base"
          >
            <span className="display grid min-w-7 place-items-center whitespace-nowrap rounded-sm bg-measure px-1 py-1 text-lg text-white">{label.no}</span>
            <span className="grid gap-0.5">
              <span className="font-semibold">
                {t.engine.parts[label.name]}
                {label.alike > 1 && label.qty === label.alike ? <span className="font-normal">, {text.label(label.qty)}</span> : null}
              </span>
              <span>
                {formatNumber(label.a)} × {formatNumber(label.b)} mm
              </span>
              {label.qty < label.alike ? <span>{text.some(label.qty, label.alike)}</span> : null}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
};
const at = ({ x, y }: Pick<StoryLabel, "x" | "y">) => ({ left: `${x * 100}%`, top: `${y * 100}%` });

export const sizes = (
  <>
    <Sizes shape="wide" className={s.wideOnly} />
    <Sizes shape="tall" className={s.tallOnly} />
  </>
);

export const labels = (
  <>
    <Labels shape="wide" className={s.wideOnly} />
    <Labels shape="tall" className={s.tallOnly} />
  </>
);

/** What can be made, before anything is scrolled. */
export const kinds = (
  <nav aria-label={t.hero.kinds.all} className="bg-paper">
    <ul className="page-x flex min-h-14 items-center gap-x-[1.1rem] overflow-x-auto sm:gap-x-6 [scrollbar-width:none] lg:min-h-16 lg:justify-between">
      {kindItems().map(({ kind, name, href }) => (
        <li key={kind} className="shrink-0">
          <Link href={href} prefetch={false} className="display inline-flex min-h-11 items-center whitespace-nowrap text-[1.3rem] decoration-2 sm:text-[1.4rem] underline-offset-4 hover:underline lg:text-2xl">
            {name}
          </Link>
        </li>
      ))}
    </ul>
  </nav>
);
