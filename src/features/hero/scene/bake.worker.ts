import { bakeScene, buffersOf, type BakeRequest } from "./bake";

self.onmessage = ({ data }: MessageEvent<BakeRequest>) => {
  const scene = bakeScene(data);
  self.postMessage(scene, { transfer: buffersOf(scene) });
};
