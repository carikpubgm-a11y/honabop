import { readFile } from "node:fs/promises";
import path from "node:path";
import { arModel } from "@/features/ar/model";
import { writeGlb } from "@/features/ar/glb";
import { dataMode } from "@/lib/data/mode";
import { limitRate } from "@/lib/data/server/http";
import { DataError } from "@/lib/contracts";
import { buildFurniture, specForSelection } from "@/lib/engine";
import { decodeDesign } from "@/lib/share";

/** The furniture of a link as a 3D file. Android's viewer reads it from here; there is nothing personal in it. */
export async function GET(request: Request) {
  const refuse = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });
  try {
    // Without a database there is nowhere to count.
    if (dataMode === "supabase") await limitRate(request, "ar", 60, 600);
    const design = decodeDesign(new URL(request.url).searchParams.get("d"));
    if (!design) return refuse(400);
    const build = buildFurniture(specForSelection(design.spec, design.selection));
    if (!build.ok) return refuse(400);

    const meshes = arModel(build, design.selection);
    const names = [...new Set(meshes.flatMap(({ picture }) => (picture ? [picture] : [])))];
    const pictures = new Map(
      await Promise.all(names.map(async (name) => [name, new Uint8Array(await readFile(path.join(process.cwd(), "public", "textures", "ar", `${name}.jpg`)))] as const)),
    );
    const file = writeGlb(meshes, pictures);
    meshes.forEach(({ geometry }) => geometry.dispose());
    return new Response(file, { headers: { "Content-Type": "model/gltf-binary", "Cache-Control": "public, max-age=3600" } });
  } catch (error) {
    if (error instanceof DataError) return refuse(error.code === "rate-limited" ? 429 : 503);
    console.error("ar model", error instanceof Error ? error.name : "unknown");
    return refuse(500);
  }
}
