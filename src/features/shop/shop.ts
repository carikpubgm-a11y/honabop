import { findSample } from "@/content/samples";
import type { FurnitureBuild, MakerSite, Sample } from "@/lib/contracts";
import { buildFurniture } from "@/lib/engine";
import { buildForSelection } from "@/lib/engine/material";

export interface Piece {
  sample: Sample;
  /** With the doors and materials of the sample's own variant. */
  build: FurnitureBuild;
}

/** The maker's samples in their order. One that was renamed or removed since is left out, not shown as a hole. */
export function piecesOfSite({ samples }: Pick<MakerSite, "samples">): Piece[] {
  return samples.flatMap((slug) => {
    const sample = findSample(slug);
    if (!sample) return [];
    const build = buildFurniture(sample.spec);
    return build.ok ? [{ sample, build: buildForSelection(build, sample.selection) }] : [];
  });
}

/** Legs where the engine put them, seen from the front. The back row hides behind the front one. */
export const legsOf = ({ hardwareItems }: FurnitureBuild) => {
  const legs = hardwareItems.filter(({ type }) => type === "leg").flatMap(({ places }) => places.map(({ box }) => box));
  return legs.filter((leg) => !legs.some((other) => other.x === leg.x && other.z > leg.z));
};

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const v = parseInt(hex.slice(at, at + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
export const contrast = (a: string, b: string) => {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high! + 0.05) / (low! + 0.05);
};

export const INK = { dark: "#000000", light: "#ffffff" } as const;
/** The maker picks any colour. Text on it is whichever ink reads better, so it is never below 4.5:1. */
export const inkOn = (accent: string): keyof typeof INK => (contrast(accent, INK.dark) >= contrast(accent, INK.light) ? "dark" : "light");
