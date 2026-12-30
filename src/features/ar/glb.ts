import type { ArMesh } from "./model";

const FLOAT = 5126;
const REPEAT = 10497;
const LINEAR = 9729;
const LINEAR_MIPMAP_LINEAR = 9987;
const ARRAY_BUFFER = 34962;

const padded = (length: number) => Math.ceil(length / 4) * 4;

/** A glTF 2.0 binary file, for Android. `pictures`: JPEG files by name. */
export function writeGlb(meshes: ArMesh[], pictures: ReadonlyMap<string, Uint8Array>): Uint8Array<ArrayBuffer> {
  const chunks: Uint8Array[] = [];
  const bufferViews: object[] = [];
  let size = 0;
  const store = (bytes: Uint8Array, extra: object = {}) => {
    bufferViews.push({ buffer: 0, byteOffset: size, byteLength: bytes.byteLength, ...extra });
    chunks.push(bytes);
    size += padded(bytes.byteLength);
    return bufferViews.length - 1;
  };

  const accessors: object[] = [];
  const attribute = (values: Float32Array, width: 2 | 3, bounds: object = {}) => {
    const bufferView = store(new Uint8Array(values.buffer, values.byteOffset, values.byteLength), { target: ARRAY_BUFFER });
    accessors.push({ bufferView, componentType: FLOAT, count: values.length / width, type: `VEC${width}`, ...bounds });
    return accessors.length - 1;
  };

  const names = [...new Set(meshes.flatMap(({ picture }) => (picture && pictures.has(picture) ? [picture] : [])))];
  const primitives = meshes.map(({ geometry }, material) => {
    const position = Float32Array.from(geometry.getAttribute("position").array);
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    position.forEach((value, i) => {
      min[i % 3] = Math.min(min[i % 3]!, value);
      max[i % 3] = Math.max(max[i % 3]!, value);
    });
    // glTF counts v from the top of the picture, three.js from the bottom.
    const uv = Float32Array.from(geometry.getAttribute("uv").array, (value, i) => (i % 2 ? 1 - value : value));
    return {
      attributes: {
        POSITION: attribute(position, 3, { min, max }),
        NORMAL: attribute(Float32Array.from(geometry.getAttribute("normal").array), 3),
        TEXCOORD_0: attribute(uv, 2),
      },
      material,
    };
  });

  const json = {
    asset: { version: "2.0", generator: "Xonabop" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name: "Mebel" }],
    meshes: [{ primitives }],
    materials: meshes.map(({ name, color, roughness, metalness, opacity, picture }) => ({
      name,
      pbrMetallicRoughness: {
        baseColorFactor: [...color, opacity],
        roughnessFactor: roughness,
        metallicFactor: metalness,
        ...(picture && names.includes(picture) ? { baseColorTexture: { index: names.indexOf(picture) } } : {}),
      },
      ...(opacity < 1 ? { alphaMode: "BLEND" } : {}),
    })),
    ...(names.length > 0
      ? {
          textures: names.map((_, source) => ({ source, sampler: 0 })),
          samplers: [{ magFilter: LINEAR, minFilter: LINEAR_MIPMAP_LINEAR, wrapS: REPEAT, wrapT: REPEAT }],
          images: names.map((name) => ({ name, mimeType: "image/jpeg", bufferView: store(pictures.get(name)!) })),
        }
      : {}),
    accessors,
    bufferViews,
    buffers: [{ byteLength: size }],
  };

  const text = new TextEncoder().encode(JSON.stringify(json));
  const total = 12 + 8 + padded(text.length) + 8 + size;
  const file = new Uint8Array(total);
  const view = new DataView(file.buffer);
  const words = [0x46546c67, 2, total, padded(text.length), 0x4e4f534a];
  words.forEach((word, i) => view.setUint32(i * 4, word, true));
  // JSON is padded with spaces, the binary part with zeros.
  file.fill(0x20, 20, 20 + padded(text.length));
  file.set(text, 20);
  let at = 20 + padded(text.length);
  view.setUint32(at, size, true);
  view.setUint32(at + 4, 0x004e4942, true);
  at += 8;
  for (const chunk of chunks) {
    file.set(chunk, at);
    at += padded(chunk.byteLength);
  }
  return file;
}
