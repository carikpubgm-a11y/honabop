import { Color, Group, Mesh, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, TextureLoader, type Texture } from "three";
import { USDZExporter } from "three/examples/jsm/exporters/USDZExporter.js";
import type { FurnitureBuild, TierSelection } from "@/lib/contracts";
import { arModel, arPictureUrl } from "./model";

/** The file an iPhone opens in its own camera view. Made on the phone, nothing is sent anywhere. */
export async function makeUsdz(build: FurnitureBuild, selection: TierSelection): Promise<Blob> {
  const root = new Group();
  const loader = new TextureLoader();
  const pictures = new Map<string, Promise<Texture>>();
  const pictureOf = (name: string) => {
    let picture = pictures.get(name);
    if (!picture) {
      picture = loader.loadAsync(arPictureUrl(name)).then((texture) => {
        texture.wrapS = texture.wrapT = RepeatWrapping;
        texture.colorSpace = SRGBColorSpace;
        texture.userData.mimeType = "image/jpeg";
        return texture;
      });
      pictures.set(name, picture);
    }
    return picture;
  };

  const meshes = arModel(build, selection);
  try {
    for (const { name, geometry, color, roughness, metalness, opacity, picture } of meshes) {
      const material = new MeshStandardMaterial({ color: new Color(...color), roughness, metalness, opacity, transparent: opacity < 1 });
      if (picture) material.map = await pictureOf(picture);
      const mesh = new Mesh(geometry, material);
      mesh.name = name;
      root.add(mesh);
    }
    root.updateMatrixWorld(true);
    const file = await new USDZExporter().parseAsync(root, { quickLookCompatible: true, maxTextureSize: 2048 });
    return new Blob([file as unknown as BlobPart], { type: "model/vnd.usdz+zip" });
  } finally {
    root.traverse((object) => object instanceof Mesh && (object.material as MeshStandardMaterial).dispose());
    meshes.forEach(({ geometry }) => geometry.dispose());
    for (const picture of pictures.values()) void picture.then((texture) => texture.dispose(), () => {});
  }
}
