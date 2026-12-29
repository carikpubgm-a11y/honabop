const bytes = (count: number) => crypto.getRandomValues(new Uint8Array(count));

/** 192 bits, safe in a URL. Whoever has it can read the order. */
export const newToken = () =>
  btoa(String.fromCharCode(...bytes(24)))
    .replaceAll("+", "-")
    .replaceAll("/", "_");

/** crypto.randomUUID is missing on plain http, e.g. a phone opening a laptop's address. */
export function newId(): string {
  const b = bytes(16);
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const hex = Array.from(b, (v) => v.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}
