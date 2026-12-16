import { describe, expect, it } from "vitest";
import vectors from "./slh-acvp-vectors.json";
import { SLHS, type SlhName } from "../algorithms";
import { fromHex, toHex } from "../hex";

const up = (h: string) => h.replace(/^0x/, "").toUpperCase();

describe("SLH-DSA — NIST ACVP known-answer tests (FIPS 205)", () => {
  it.each(vectors.keyGen)("keyGen $set tc$tcId", (v) => {
    // FIPS 205 slh_keygen_internal(SK.seed, SK.prf, PK.seed)
    const seed = fromHex(v.skSeed + v.skPrf + v.pkSeed);
    const kp = SLHS[v.set as SlhName].keygen(seed);
    expect(up(toHex(kp.publicKey))).toBe(v.pk);
    expect(up(toHex(kp.secretKey))).toBe(v.sk);
  });

  it.each(vectors.sigVer)("sigVer $set tc$tcId: $reason", (v) => {
    let valid: boolean;
    try {
      valid = SLHS[v.set as SlhName].verify(fromHex(v.signature), fromHex(v.message), fromHex(v.pk), { context: fromHex(v.context) });
    } catch {
      valid = false; // malformed input (wrong length) must be rejected, never accepted
    }
    expect(valid).toBe(v.testPassed);
  });
});
