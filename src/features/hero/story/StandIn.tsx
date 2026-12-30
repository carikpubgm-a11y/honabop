import styles from "./hero.module.css";
import { picturePath, pictures } from "./pictures";
import { framingAt, layoutFor, REST_SHOTS } from "./shots";

export interface StandInProps {
  scene: number;
  /** The stage in CSS pixels. */
  width: number;
  height: number;
  rem: number;
}

/** The scene's still picture exactly where the canvas will draw the same furniture. */
export function StandIn({ scene, width, height, rem }: StandInProps) {
  const kind = layoutFor(width, height) === "narrow" ? "phone" : "desktop";
  const { viewport, clip } = pictures[kind];
  const here = framingAt(REST_SHOTS[scene]!, width, height, rem);
  const there = framingAt(REST_SHOTS[scene]!, viewport.width, viewport.height);
  const zoom = here.scale / there.scale;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- already sized and compressed
    <img
      key={scene}
      src={picturePath(scene, kind)}
      alt=""
      className={styles.standIn}
      data-room={scene === REST_SHOTS.length - 1 ? "" : undefined}
      style={{
        left: here.x - there.x * zoom,
        top: here.y - (there.y - clip.top) * zoom,
        width: viewport.width * zoom,
      }}
    />
  );
}
