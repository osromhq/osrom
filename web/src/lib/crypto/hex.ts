export function toHex(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += bytes[i].toString(16).padStart(2, "0");
  return s;
}

/** Parses hex with or without 0x prefix. Throws a descriptive error on malformed input. */
export function fromHex(input: string): Uint8Array {
  const hex = input.trim().replace(/^0x/i, "").replace(/\s+/g, "");
  if (hex.length % 2 !== 0) throw new Error("Hex input must have an even number of characters.");
  if (!/^[0-9a-fA-F]*$/.test(hex)) throw new Error("Hex input contains characters outside 0-9 and a-f.");
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export function utf8(s: string): Uint8Array {
  return new TextEncoder().encode(s);
}

export function equalBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  return `${(n / 1024).toFixed(n < 10240 ? 2 : 1)} KiB`;
}

export function shortHex(hex: string, head = 10, tail = 8): string {
  const h = hex.startsWith("0x") ? hex : `0x${hex}`;
  return h.length <= head + tail + 1 ? h : `${h.slice(0, head)}…${h.slice(-tail)}`;
}
