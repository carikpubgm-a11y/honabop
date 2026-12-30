import type { Scene } from "@/lib/scene";
import type { Shape } from "./camera";
import { APART_FRAMES, apartScene, DOOR_FRAMES, homeScene, placeScene } from "./scenes";

export interface Frame {
  id: string;
  scene: () => Scene;
}

/** Every picture Blender makes for the story, and the room without the furniture for the first step of an order. */
export function allFrames(): Frame[] {
  return (["wide", "tall"] as const satisfies Shape[]).flatMap((shape) => [
    ...Array.from({ length: APART_FRAMES }, (_, i) => {
      const id = `${shape}-apart-${i}`;
      return { id, scene: () => apartScene(id, shape, i / (APART_FRAMES - 1)) };
    }),
    ...Array.from({ length: DOOR_FRAMES + 1 }, (_, i) => {
      const id = `${shape}-home-${i}`;
      return { id, scene: () => homeScene(id, shape, i / DOOR_FRAMES) };
    }),
    { id: `${shape}-home-place`, scene: () => placeScene(`${shape}-home-place`, shape) },
  ]);
}
