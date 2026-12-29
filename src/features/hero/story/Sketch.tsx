import { heroModel } from "../model/hero-model.config";
import { frontSketch, guideStrokes, type Vec3 } from "../model/sofa";
import styles from "./hero.module.css";
import { START_DRAW } from "./shots";

const VIEW = 2800;
const middle = heroModel.sizeMm.height / 2;
const path = (points: Vec3[]) =>
  points.map(([x, y], i) => `${i ? "" : "M"}${Math.round(x * 1000)} ${Math.round(middle - y * 1000)}`).join(" ");

/**
 * The first frame of the story as SVG, drawn on the server from the same
 * numbers as the 3D model. It holds the place until the canvas is ready.
 */
export function Sketch() {
  // A GLB has another outline; the sheet stays empty until it is loaded.
  if (heroModel.source !== "procedural") return null;
  return (
    <svg
      aria-hidden
      className={styles.sketch}
      viewBox={`${-VIEW / 2} ${-VIEW / 4} ${VIEW} ${VIEW / 2}`}
      fill="none"
      stroke="var(--color-graphite)"
      strokeWidth={1.6}
      strokeLinecap="round"
    >
      <path
        d={guideStrokes.map((s) => path([s.points[0]!, s.points[s.points.length - 1]!])).join("")}
        opacity={0.2}
        vectorEffect="non-scaling-stroke"
      />
      {frontSketch(START_DRAW).map(({ outline, stroke }, i) => (
        <g key={i}>
          <path d={path(outline)} fill="var(--color-paper)" stroke="none" />
          {stroke.length > 1 ? <path d={path(stroke)} opacity={0.85} vectorEffect="non-scaling-stroke" /> : null}
        </g>
      ))}
    </svg>
  );
}
