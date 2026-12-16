import { keccak_256 } from "@noble/hashes/sha3.js";
import { encodeAbiParameters } from "viem";

/**
 * Lamport one-time signatures over keccak256, matching contracts/src/OSROMVerifier.sol.
 * One key signs ONE digest. Signing a second digest with the same key enables forgery.
 */
export type LamportKey = { secrets: Uint8Array[]; leaves: Uint8Array[]; root: Uint8Array };
export type LamportSignature = { revealed: Uint8Array[]; complement: Uint8Array[] };

function buildFromSecrets(secrets: Uint8Array[]): LamportKey {
  const leaves = secrets.map((s) => keccak_256(s));
  const packed = new Uint8Array(512 * 32);
  leaves.forEach((l, i) => packed.set(l, i * 32));
  return { secrets, leaves, root: keccak_256(packed) };
}

/** Generates a key from the platform CSPRNG. Secrets are 512 × 32 bytes, index 2i+b. */
export function generateLamportKey(): LamportKey {
  const secrets: Uint8Array[] = [];
  for (let k = 0; k < 512; k++) secrets.push(crypto.getRandomValues(new Uint8Array(32)));
  return buildFromSecrets(secrets);
}

/** Deterministic derivation used only by tests to cross-check against Solidity (test/utils/Lamport.sol). */
export function testOnlyLamportKey(seed: bigint): LamportKey {
  const secrets: Uint8Array[] = [];
  for (let i = 0n; i < 256n; i++) {
    for (let b = 0n; b < 2n; b++) {
      const enc = encodeAbiParameters(
        [{ type: "string" }, { type: "uint256" }, { type: "uint256" }, { type: "uint256" }],
        ["osrom.test.lamport", seed, i, b],
      );
      secrets.push(keccak_256(hexToU8(enc)));
    }
  }
  return buildFromSecrets(secrets);
}

function hexToU8(h: string): Uint8Array {
  const s = h.slice(2);
  const out = new Uint8Array(s.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(s.slice(2 * i, 2 * i + 2), 16);
  return out;
}

function bitAt(digest: Uint8Array, i: number): number {
  return (digest[i >> 3] >> (7 - (i & 7))) & 1; // most significant bit first, as in Solidity
}

export function lamportSign(key: LamportKey, digest: Uint8Array): LamportSignature {
  if (digest.length !== 32) throw new Error("Digest must be 32 bytes.");
  const revealed: Uint8Array[] = [];
  const complement: Uint8Array[] = [];
  for (let i = 0; i < 256; i++) {
    const b = bitAt(digest, i);
    revealed.push(key.secrets[2 * i + b]);
    complement.push(key.leaves[2 * i + (1 - b)]);
  }
  return { revealed, complement };
}

export function lamportVerify(root: Uint8Array, digest: Uint8Array, sig: LamportSignature): boolean {
  if (digest.length !== 32 || sig.revealed.length !== 256 || sig.complement.length !== 256) return false;
  const packed = new Uint8Array(512 * 32);
  for (let i = 0; i < 256; i++) {
    const b = bitAt(digest, i);
    const h = keccak_256(sig.revealed[i]);
    packed.set(b === 0 ? h : sig.complement[i], 2 * i * 32);
    packed.set(b === 0 ? sig.complement[i] : h, (2 * i + 1) * 32);
  }
  const r = keccak_256(packed);
  let diff = 0;
  for (let i = 0; i < 32; i++) diff |= r[i] ^ root[i];
  return diff === 0;
}

/** Wipes secret material in place. JS cannot guarantee no copies remain; this reduces exposure. */
export function wipeLamportKey(key: LamportKey) {
  key.secrets.forEach((s) => s.fill(0));
}
