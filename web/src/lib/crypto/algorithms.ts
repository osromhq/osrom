import { ml_kem512, ml_kem768, ml_kem1024 } from "@noble/post-quantum/ml-kem.js";
import { ml_dsa44, ml_dsa65, ml_dsa87 } from "@noble/post-quantum/ml-dsa.js";
import {
  slh_dsa_sha2_128f,
  slh_dsa_sha2_128s,
  slh_dsa_shake_128f,
  slh_dsa_shake_128s,
} from "@noble/post-quantum/slh-dsa.js";

export { ALG_ID } from "./algIds";

export type KemName = "ML-KEM-512" | "ML-KEM-768" | "ML-KEM-1024";
export type DsaName = "ML-DSA-44" | "ML-DSA-65" | "ML-DSA-87";
export type SlhName = "SLH-DSA-SHA2-128s" | "SLH-DSA-SHA2-128f" | "SLH-DSA-SHAKE-128s" | "SLH-DSA-SHAKE-128f";
export type SigName = DsaName | SlhName;

export const KEMS = { "ML-KEM-512": ml_kem512, "ML-KEM-768": ml_kem768, "ML-KEM-1024": ml_kem1024 } as const;
export const DSAS = { "ML-DSA-44": ml_dsa44, "ML-DSA-65": ml_dsa65, "ML-DSA-87": ml_dsa87 } as const;
export const SLHS = {
  "SLH-DSA-SHA2-128s": slh_dsa_sha2_128s,
  "SLH-DSA-SHA2-128f": slh_dsa_sha2_128f,
  "SLH-DSA-SHAKE-128s": slh_dsa_shake_128s,
  "SLH-DSA-SHAKE-128f": slh_dsa_shake_128f,
} as const;

export function signer(name: SigName) {
  return (name in DSAS ? DSAS[name as DsaName] : SLHS[name as SlhName]) as {
    keygen: (seed?: Uint8Array) => { publicKey: Uint8Array; secretKey: Uint8Array };
    sign: (msg: Uint8Array, sk: Uint8Array, opts?: { context?: Uint8Array }) => Uint8Array;
    verify: (sig: Uint8Array, msg: Uint8Array, pk: Uint8Array, opts?: { context?: Uint8Array }) => boolean;
  };
}

/** NIST security categories as defined in FIPS 203/204/205. Category 1 ≈ AES-128, 3 ≈ AES-192, 5 ≈ AES-256. */
export const CATEGORY: Record<string, number> = {
  "ML-KEM-512": 1,
  "ML-KEM-768": 3,
  "ML-KEM-1024": 5,
  "ML-DSA-44": 2,
  "ML-DSA-65": 3,
  "ML-DSA-87": 5,
  "SLH-DSA-SHA2-128s": 1,
  "SLH-DSA-SHA2-128f": 1,
  "SLH-DSA-SHAKE-128s": 1,
  "SLH-DSA-SHAKE-128f": 1,
};

export const STANDARD: Record<string, string> = {
  "ML-KEM": "FIPS 203",
  "ML-DSA": "FIPS 204",
  "SLH-DSA": "FIPS 205",
};
