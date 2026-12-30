/** Static pictures of the four scenes, made by scripts/capture-hero.ts. */
export const pictures = {
  desktop: { viewport: { width: 1440, height: 900 }, clip: { top: 352, height: 548 }, scale: 1.5, size: { width: 2160, height: 822 } },
  phone: { viewport: { width: 390, height: 844 }, clip: { top: 366, height: 330 }, scale: 2, size: { width: 780, height: 660 } },
} as const;

export type PictureKind = keyof typeof pictures;

export const picturePath = (scene: number, kind: PictureKind) => `/hero/scene-${scene + 1}-${kind}.webp`;
