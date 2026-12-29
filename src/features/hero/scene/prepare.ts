import { heroModel } from "../model/hero-model.config";
import type { BakeRequest, SceneData } from "./bake";

/** Computes geometry, lines and textures off the main thread. */
export async function prepareScene(blockout: boolean, phone: boolean): Promise<SceneData> {
  const request: BakeRequest = {
    detail: blockout
      ? { blockout, inner: 2, corner: 0, tube: 3 }
      : { blockout, inner: phone ? 6 : 14, corner: phone ? 3 : 6, tube: phone ? 5 : 8 },
    surfaceSize: phone ? 128 : 256,
  };
  if (heroModel.source === "glb") {
    const { loadGlb } = await import("../model/load-glb");
    request.model = await loadGlb(phone ? heroModel.glb.mobile : heroModel.glb.desktop, heroModel);
  }
  try {
    return await inWorker(request);
  } catch {
    // Workers can be blocked by the browser: slower, but the same result.
    const { bakeScene } = await import("./bake");
    return bakeScene(request);
  }
}

function inWorker(request: BakeRequest): Promise<SceneData> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./bake.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }: MessageEvent<SceneData>) => {
      worker.terminate();
      resolve(data);
    };
    worker.onerror = (event) => {
      worker.terminate();
      reject(new Error(event.message));
    };
    worker.postMessage(request);
  });
}
