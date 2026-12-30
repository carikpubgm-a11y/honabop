import { SiteFooter, SiteHeader } from "@/components/site";
import { ButtonLink, RenderImage } from "@/components/ui";
import { cx } from "@/lib/cx";
import { formatMm } from "@/lib/format";
import { t } from "@/lib/i18n";
import { ORDER_PATH } from "@/lib/site";
import { Dim } from "./Dim";
import { DepthDrawing, HeightDrawing, WidthDrawing } from "./drawings";
import { PaperSheet } from "./PaperSheet";
import { PrintButton } from "./PrintButton";
import { NICHE, project, rightWall, VIEWS, type ViewName } from "./room";
import { Tilt } from "./Tilt";
import { Units } from "./Units";
import "./print.css";

const text = t.pages.olchash;

export function MeasurePage() {
  return (
    <>
      <div className="measure-page">
        <SiteHeader floating />
        <main id="main">
          <Hero />
          <section className="page-x pt-20 md:pt-28">
            <div className="grid gap-x-16 gap-y-6 md:grid-cols-[1fr_1.3fr]">
              <h2 className="text-title">{text.width.title}</h2>
              <Steps steps={text.width.steps} />
            </div>
            <Paper className="mt-8 md:mt-12">
              <WidthDrawing />
            </Paper>
          </section>
          <section className="page-x grid items-center gap-x-16 gap-y-8 py-20 md:grid-cols-[1.25fr_1fr] md:py-32">
            <Paper className="max-md:order-2">
              <HeightDrawing />
            </Paper>
            <div>
              <h2 className="text-title">{text.height.title}</h2>
              <Steps steps={text.height.steps} className="mt-6 md:mt-8" />
            </div>
          </section>
          <section className="bg-paper-deep py-20 md:py-28">
            <div className="page-x">
              <div className="grid items-end gap-x-14 gap-y-5 md:grid-cols-2">
                <h2 className="text-title">{text.depth.title}</h2>
                <p className="max-w-[56ch] text-lg">{text.depth.text}</p>
              </div>
              <Paper className="mt-10 md:mt-14">
                <DepthDrawing />
              </Paper>
            </div>
          </section>
          <section className="page-x py-20 md:py-32">
            <Tilt />
          </section>
          <Obstacles />
          <section className="page-x py-20 md:py-28">
            <div className="grid gap-x-16 gap-y-10 lg:grid-cols-[1fr_1.6fr]">
              <div>
                <h2 className="text-title">{text.units.title}</h2>
                <p className="mt-5 max-w-[42ch] text-lg">{text.units.text}</p>
              </div>
              <Units />
            </div>
          </section>
          <Sheet />
        </main>
        <SiteFooter />
      </div>
      <div className="measure-sheet" aria-hidden>
        <PaperSheet className="block h-full w-full" />
      </div>
    </>
  );
}

const Paper = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <div className={cx("mm-paper overflow-hidden rounded-md bg-white [--mm:5px] md:[--mm:7px]", className)}>{children}</div>
);

const Steps = ({ steps, className }: { steps: readonly string[]; className?: string }) => (
  <ol className={cx("grid list-decimal gap-3 pl-6 text-lg marker:font-semibold", className)}>
    {steps.map((step) => (
      <li key={step} className="max-w-[48ch] pl-2">
        {step}
      </li>
    ))}
  </ol>
);

/** The dimension lines lie on the photo-like picture and end where its walls end: both come from room.ts. */
function Overlay({ view, className }: { view: ViewName; className?: string }) {
  const { width, height } = VIEWS[view];
  const min = Math.min(...NICHE.widths);
  const unit = view === "wide" ? 1.35 : 2.9;
  return (
    <svg aria-hidden viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid slice" className={cx("pointer-events-none absolute inset-0 h-full w-full", className)}>
      {NICHE.widthsAt.map((y, i) => (
        <Dim
          key={y}
          unit={unit}
          strong={NICHE.widths[i] === min}
          from={project(view, [0, y, NICHE.depth])}
          to={project(view, [rightWall(y), y, NICHE.depth])}
          label={formatMm(NICHE.widths[i]!)}
        />
      ))}
    </svg>
  );
}

function Hero() {
  return (
    <section className="relative isolate flex flex-col bg-[#e9e4db] md:min-h-[min(100svh,64rem)]">
      <div className="page-x flex flex-col pb-10 pt-28 md:grow md:pt-32">
        <h1 className="text-[clamp(3.5rem,7vw,7rem)] leading-[0.95] md:max-w-[9ch] lg:max-w-none">
          {text.hero.title.map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          ))}
        </h1>
        <p className="mt-6 max-w-[38ch] text-lg md:text-xl">{text.hero.text}</p>
        <div className="mt-7 flex flex-wrap gap-3">
          <PrintButton className="min-h-13 px-7 text-lg max-sm:w-full">{text.hero.sheet}</PrintButton>
          <ButtonLink href={ORDER_PATH} tone="secondary" className="min-h-13 px-7 text-lg max-sm:w-full">
            {text.hero.enter}
          </ButtonLink>
        </div>
      </div>
      <div className="relative aspect-[4/5] md:absolute md:inset-0 md:-z-10 md:aspect-auto">
        <RenderImage id="olchash-xona" phoneId="olchash-tokcha" alt={text.hero.alt} sizes="100vw" priority cover className="!absolute inset-0" />
        <Overlay view="wide" className="max-md:hidden" />
        <Overlay view="tall" className="md:hidden" />
      </div>
    </section>
  );
}

function Obstacles() {
  const { socket, skirting } = NICHE;
  // The number stands next to the thing, not on it.
  const spots = [
    { target: project("low", [socket.x, socket.y + socket.size / 2, 0]), at: project("low", [socket.x, socket.y + 330, 0]) },
    { target: project("low", [1050, skirting.height, 0]), at: project("low", [1050, skirting.height + 330, 0]) },
  ];
  const { width, height } = VIEWS.low;
  return (
    <section className="bg-graphite text-paper lg:grid lg:grid-cols-[1fr_1.1fr]">
      <div className="relative aspect-[6/5] lg:aspect-auto lg:min-h-[44rem]">
        <RenderImage id="olchash-pastki" alt={text.obstacles.alt} sizes="(max-width: 1023px) 100vw, 50vw" cover className="!absolute inset-0" />
        <svg aria-hidden viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
          {spots.map(({ target, at }, i) => (
            <g key={i}>
              <path d={`M${at.x} ${at.y}L${target.x} ${target.y}`} stroke="#23262a" strokeWidth="4" />
              <circle cx={target.x} cy={target.y} r="9" fill="#23262a" />
              <circle cx={at.x} cy={at.y} r="44" fill="#23262a" />
              <text x={at.x} y={at.y} dy="0.35em" textAnchor="middle" className="display" fontSize="52" fill="#f6f6f3">
                {i + 1}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <div className="flex flex-col justify-center px-5 py-16 md:px-16 lg:py-20">
        <h2 className="text-title">{text.obstacles.title}</h2>
        <p className="mt-5 max-w-[44ch] text-lg">{text.obstacles.text}</p>
        <ol className="mt-10 grid gap-7">
          {text.obstacles.items.map(({ name, text: about }, i) => (
            <li key={name} className="grid grid-cols-[3rem_1fr]">
              <span aria-hidden className="display text-head leading-none">
                {i + 1}
              </span>
              <span>
                <strong className="block text-xl font-semibold">{name}</strong>
                <span className="mt-1 block max-w-[46ch] text-lg text-paper/85">{about}</span>
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-10 max-w-[50ch] text-paper/75">{text.obstacles.more}</p>
      </div>
    </section>
  );
}

function Sheet() {
  return (
    <section id="varaq" className="overflow-hidden bg-oak-pale">
      <div className="page-x grid items-start gap-x-20 gap-y-12 py-20 md:grid-cols-[1fr_1.1fr] md:py-28">
        <div className="md:sticky md:top-10">
          <h2 className="text-poster leading-[0.95]">{text.sheet.title}</h2>
          <p className="mt-6 max-w-[40ch] text-lg">{text.sheet.text}</p>
          <PrintButton className="mt-8 min-h-13 px-7 text-lg max-sm:w-full">{text.sheet.print}</PrintButton>
          <p className="mt-12 max-w-[40ch] text-lg">{text.sheet.then}</p>
          <ButtonLink href={ORDER_PATH} tone="secondary" className="mt-4 min-h-13 px-7 text-lg max-sm:w-full">
            {text.sheet.enter}
          </ButtonLink>
        </div>
        <PaperSheet className="block w-full rounded-sm shadow-[0_24px_60px_-24px_rgb(35_38_42/0.45)]" />
      </div>
    </section>
  );
}
