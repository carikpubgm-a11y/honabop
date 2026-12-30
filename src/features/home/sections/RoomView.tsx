import { RenderImage } from "@/components/ui";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";
import { cameraAt, FRAME, project, type Shape } from "../story/camera";
import { storyBuild, storyPlan } from "../story/scenes";
import s from "./steps.module.css";

/** The corner of the room where the wardrobe stands, always cut the same: empty with the sizes on the wall, or furnished. */
export function RoomView({ id, sizes }: { id: "bosh-4-xonada" | "bosh-5-joy"; sizes?: boolean }) {
  return (
    <div className={s.room}>
      <div className={s.view}>
        <RenderImage id={id} phoneId={`${id}-telefon`} alt="" sizes="(max-width: 767px) 450px, 740px" cover className="h-full [&_figcaption]:hidden" />
        {sizes ? (
          <>
            <Place shape="wide" className="max-md:hidden" />
            <Place shape="tall" className="md:hidden" />
          </>
        ) : null}
      </div>
      <span className="absolute bottom-2 right-2 rounded-sm bg-graphite-deep/70 px-2 py-0.5 text-sm text-paper">{t.common.render}</span>
    </div>
  );
}

/** Where the back of the wardrobe will be, drawn on the wall with its width and height. */
function Place({ shape, className }: { shape: Shape; className: string }) {
  const { width, height } = storyBuild.spec;
  const camera = cameraAt(storyBuild, storyPlan, shape, 0);
  const aspect = FRAME[shape].width / FRAME[shape].height;
  const see = (x: number, y: number) => {
    const spot = project(camera, aspect, [x, y, 0]);
    return { x: spot.x * 100, y: spot.y * 100 };
  };
  const path = (...points: [number, number][]) => `M${points.map(([x, y]) => see(x, y)).map(({ x, y }) => `${x} ${y}`).join("L")}`;
  const [gap, tick] = [150, 45];
  const ends: [number, number][] = [[0, height + gap], [width, height + gap], [width + gap, 0], [width + gap, height]];
  const words = [
    { mm: width, at: see(width / 2, height + gap), upright: false },
    { mm: height, at: see(width + gap, height / 2), upright: true },
  ];
  return (
    <div aria-hidden className={cx("absolute inset-0", className)}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full fill-none stroke-measure" strokeWidth={1.75}>
        <path d={`${path([0, 0], [0, height], [width, height], [width, 0])}Z`} strokeDasharray="6 5" className="fill-measure/5" vectorEffect="non-scaling-stroke" />
        <path d={path([0, height + gap], [width, height + gap]) + path([width + gap, 0], [width + gap, height])} vectorEffect="non-scaling-stroke" />
        {ends.map(([x, y]) => (
          <path key={`${x} ${y}`} d={path([x - tick, y - tick], [x + tick, y + tick])} vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
      {words.map(({ mm, at, upright }) => (
        <span
          key={mm}
          style={{ left: `${at.x}%`, top: `${at.y}%` }}
          className={cx("display absolute -translate-1/2 whitespace-nowrap rounded-sm bg-paper px-1 py-0.5 text-base leading-none text-measure lg:text-xl", upright && "-rotate-90")}
        >
          {formatNumber(mm)}
        </span>
      ))}
    </div>
  );
}
