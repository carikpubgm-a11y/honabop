import type { Vec3 } from "@/lib/contracts";
import type { Box, Camera } from "./types";

const SENSOR = 36;
const radians = (degrees: number) => (degrees * Math.PI) / 180;

interface View {
  /** Degrees around the vertical, positive: seen from the right. */
  yaw: number;
  /** Degrees from above. 0 with `level`. */
  pitch: number;
  lens: number;
  /** Width / height of the picture. */
  aspect: number;
  /** Shares of the picture the box may fill. */
  fill: { width: number; height: number };
  /** Room only: eye height, the camera then stays level. */
  eye?: number;
  aperture?: number;
}

const corners = (box: Box): Vec3[] =>
  [0, 1].flatMap((i) => [0, 1].flatMap((j) => [0, 1].map((k): Vec3 => [box.x + i * box.w, box.y + j * box.h, box.z + k * box.d])));

/** Nearest place from which the whole box fits the wanted share of the picture. */
export function frame(box: Box, view: View): Camera {
  const { yaw, pitch, lens, aspect, fill } = view;
  const level = view.eye !== undefined;
  const middle: Vec3 = [box.x + box.w / 2, box.y + box.h / 2, box.z + box.d / 2];
  const [sy, cy] = [Math.sin(radians(yaw)), Math.cos(radians(yaw))];
  const [sp, cp] = level ? [0, 1] : [Math.sin(radians(pitch)), Math.cos(radians(pitch))];
  /** Towards the camera, to the right and up in the picture. */
  const back: Vec3 = [sy * cp, sp, cy * cp];
  const right: Vec3 = [cy, 0, -sy];
  const up: Vec3 = [-sy * sp, cp, -cy * sp];
  const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const halfWidth = SENSOR / 2 / lens;
  const halfHeight = halfWidth / aspect;
  let distance = 0;
  for (const corner of corners(box)) {
    const v: Vec3 = [corner[0] - middle[0], corner[1] - middle[1], corner[2] - middle[2]];
    const near = dot(v, back);
    distance = Math.max(distance, near + Math.abs(dot(v, right)) / (halfWidth * fill.width), near + Math.abs(dot(v, up)) / (halfHeight * fill.height));
  }
  const at: Vec3 = [middle[0] + back[0] * distance, level ? view.eye! : middle[1] + back[1] * distance, middle[2] + back[2] * distance];
  const round = (v: Vec3): Vec3 => [Math.round(v[0]), Math.round(v[1]), Math.round(v[2])];
  return { at: round(at), to: round(middle), level, lens, aperture: view.aperture ?? 0, focus: Math.round(distance - (box.d / 2) * cy) };
}
