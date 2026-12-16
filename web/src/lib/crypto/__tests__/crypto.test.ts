import { describe, expect, it } from "vitest";
import vectors from "./acvp-vectors.json";
import { DSAS, KEMS, SLHS, ALG_ID, type DsaName, type KemName } from "../algorithms";
import { fromHex, toHex, utf8, equalBytes } from "../hex";
import { deriveSessionKey, openMessage, sealMessage } from "../aead";
import { generateLamportKey, lamportSign, lamportVerify, testOnlyLamportKey } from "../lamport";
import { ops } from "../ops";

const up = (h: string) => toHex(fromHex(h)).toUpperCase();

describe("ML-KEM — NIST ACVP known-answer tests (FIPS 203)", () => {
  it.each(vectors.kemKeyGen)("keyGen $set tc$tcId", (v) => {
    const kp = KEMS[v.set as KemName].keygen(fromHex(v.d + v.z));
    expect(up(toHex(kp.publicKey))).toBe(v.ek);
    expect(up(toHex(kp.secretKey))).toBe(v.dk);
  });
  it.each(vectors.kemEncap)("encapsulate $set tc$tcId", (v) => {
    const r = KEMS[v.set as KemName].encapsulate(fromHex(v.ek), fromHex(v.m));
    expect(up(toHex(r.cipherText))).toBe(v.c);
    expect(up(toHex(r.sharedSecret))).toBe(v.k);
  });
  it.each(vectors.kemDecap)("decapsulate $set tc$tcId (incl. implicit rejection)", (v) => {
    const k = KEMS[v.set as KemName].decapsulate(fromHex(v.c), fromHex(v.dk));
    expect(up(toHex(k))).toBe(v.k);
  });
});

describe("ML-DSA — NIST ACVP known-answer tests (FIPS 204)", () => {
  it.each(vectors.dsaKeyGen)("keyGen $set tc$tcId", (v) => {
    const kp = DSAS[v.set as DsaName].keygen(fromHex(v.seed));
    expect(up(toHex(kp.publicKey))).toBe(v.pk);
    expect(up(toHex(kp.secretKey))).toBe(v.sk);
  });
  it.each(vectors.dsaSigVer)("sigVer $set tc$tcId expects $testPassed", (v) => {
    const r = ops.sigVerify(v.set as DsaName, fromHex(v.signature), fromHex(v.message), fromHex(v.pk), fromHex(v.context));
    expect(r.valid).toBe(v.testPassed);
  });
});

describe("round trips and tamper detection", () => {
  it("ML-KEM-768 parties agree; modified ciphertext yields a different secret", () => {
    const kp = ops.kemKeygen("ML-KEM-768");
    const enc = ops.kemEncapsulate("ML-KEM-768", kp.publicKey);
    expect(equalBytes(ops.kemDecapsulate("ML-KEM-768", enc.cipherText, kp.secretKey).sharedSecret, enc.sharedSecret)).toBe(true);
    const bad = enc.cipherText.slice();
    bad[0] ^= 1;
    expect(equalBytes(ops.kemDecapsulate("ML-KEM-768", bad, kp.secretKey).sharedSecret, enc.sharedSecret)).toBe(false);
  });

  it.each(["ML-DSA-44", "ML-DSA-65", "ML-DSA-87", "SLH-DSA-SHAKE-128f"] as const)("%s signs, verifies and rejects tampering", (name) => {
    const kp = ops.sigKeygen(name);
    const msg = utf8("osrom");
    const { signature } = ops.sigSign(name, msg, kp.secretKey);
    expect(ops.sigVerify(name, signature, msg, kp.publicKey).valid).toBe(true);
    expect(ops.sigVerify(name, signature, utf8("osrom!"), kp.publicKey).valid).toBe(false);
    const bad = signature.slice();
    bad[10] ^= 0x80;
    expect(ops.sigVerify(name, bad, msg, kp.publicKey).valid).toBe(false);
    expect(ops.sigVerify(name, signature.slice(0, 10), msg, kp.publicKey).valid).toBe(false);
  });

  it("ML-DSA context separates signatures", () => {
    const kp = ops.sigKeygen("ML-DSA-44");
    const msg = utf8("m");
    const { signature } = ops.sigSign("ML-DSA-44", msg, kp.secretKey, utf8("ctx-a"));
    expect(ops.sigVerify("ML-DSA-44", signature, msg, kp.publicKey, utf8("ctx-a")).valid).toBe(true);
    expect(ops.sigVerify("ML-DSA-44", signature, msg, kp.publicKey, utf8("ctx-b")).valid).toBe(false);
  });

  it("HKDF → AES-256-GCM seals and opens, and rejects a wrong key", async () => {
    const kp = ops.kemKeygen("ML-KEM-768");
    const enc = ops.kemEncapsulate("ML-KEM-768", kp.publicKey);
    const k1 = await deriveSessionKey(enc.sharedSecret, enc.cipherText);
    const sealed = await sealMessage(k1, utf8("hello lattice"));
    const k2 = await deriveSessionKey(ops.kemDecapsulate("ML-KEM-768", enc.cipherText, kp.secretKey).sharedSecret, enc.cipherText);
    expect(new TextDecoder().decode(await openMessage(k2, sealed.iv, sealed.ciphertext))).toBe("hello lattice");
    const wrong = await deriveSessionKey(new Uint8Array(32), enc.cipherText);
    await expect(openMessage(wrong, sealed.iv, sealed.ciphertext)).rejects.toThrow();
  });
});

describe("public-key sizes match contracts/src/PQAlgorithms.sol", () => {
  const solidity: Record<number, number> = {
    0x0001: 1312, 0x0002: 1952, 0x0003: 2592,
    0x0010: 32, 0x0011: 32, 0x0012: 32, 0x0013: 32,
    0x0020: 800, 0x0021: 1184, 0x0022: 1568,
  };
  it.each(Object.entries(ALG_ID))("%s", (name, id) => {
    const lib = (KEMS as Record<string, { lengths: { publicKey?: number } }>)[name]
      ?? (DSAS as Record<string, { lengths: { publicKey?: number } }>)[name]
      ?? (SLHS as Record<string, { lengths: { publicKey?: number } }>)[name];
    expect(lib.lengths.publicKey).toBe(solidity[id]);
  });
});

describe("Lamport-keccak (matches OSROMVerifier.sol)", () => {
  it("cross-implementation vector: seed 42 root equals the Solidity test constant", () => {
    expect("0x" + toHex(testOnlyLamportKey(42n).root)).toBe(
      "0xd82ed7d3e51ceb823c614c9f56706db2dab0794d60e1b641288d2cf272c52ca8",
    );
  });
  it("signs once, verifies, rejects other digests and tampering", () => {
    const key = generateLamportKey();
    const d = crypto.getRandomValues(new Uint8Array(32));
    const sig = lamportSign(key, d);
    expect(lamportVerify(key.root, d, sig)).toBe(true);
    const d2 = d.slice();
    d2[31] ^= 1;
    expect(lamportVerify(key.root, d2, sig)).toBe(false);
    const bad = { revealed: [...sig.revealed], complement: [...sig.complement] };
    bad.revealed[5] = new Uint8Array(32);
    expect(lamportVerify(key.root, d, bad)).toBe(false);
  });
});
