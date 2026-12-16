import { describe, expect, it } from "vitest";
import { SIZES } from "../sizes";
import { DSAS, KEMS, SLHS } from "../algorithms";
import { ed25519, x25519 } from "@noble/curves/ed25519.js";
import { secp256k1 } from "@noble/curves/secp256k1.js";

describe("static size table matches the libraries", () => {
  it.each(SIZES.filter((s) => s.family !== "Classical"))("$name", (row) => {
    const lib = (KEMS as never)[row.name] ?? (DSAS as never)[row.name] ?? (SLHS as never)[row.name];
    const L = (lib as { lengths: Record<string, number> }).lengths;
    expect(L.publicKey).toBe(row.publicKey);
    expect(L.secretKey).toBe(row.secretKey);
    expect(row.kind === "kem" ? L.cipherText : L.signature).toBe(row.output);
  });

  it("classical rows", () => {
    const e = ed25519.keygen();
    expect(e.publicKey.length).toBe(32);
    expect(ed25519.sign(new Uint8Array(1), e.secretKey).length).toBe(64);
    const k = secp256k1.keygen();
    expect(k.publicKey.length).toBe(33);
    expect(secp256k1.sign(new Uint8Array(1), k.secretKey).length).toBe(64);
    expect(x25519.keygen().publicKey.length).toBe(32);
  });
});
