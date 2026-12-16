/**
 * Byte sizes from FIPS 203 / 204 / 205 (and RFC 8032 / SEC 1 for the classical rows).
 * Used for static UI without loading the cryptography bundle on the main thread.
 * src/lib/crypto/__tests__/sizes.test.ts checks every PQ row against the library.
 */
export type SizeRow = {
  name: string;
  family: "ML-KEM" | "ML-DSA" | "SLH-DSA" | "Classical";
  kind: "kem" | "signature";
  publicKey: number;
  secretKey: number;
  output: number; // ciphertext for KEMs, signature for signature schemes
  category: number | null; // NIST security category; null for classical (broken by Shor)
};

export const SIZES: SizeRow[] = [
  { name: "ML-KEM-512", family: "ML-KEM", kind: "kem", publicKey: 800, secretKey: 1632, output: 768, category: 1 },
  { name: "ML-KEM-768", family: "ML-KEM", kind: "kem", publicKey: 1184, secretKey: 2400, output: 1088, category: 3 },
  { name: "ML-KEM-1024", family: "ML-KEM", kind: "kem", publicKey: 1568, secretKey: 3168, output: 1568, category: 5 },
  { name: "ML-DSA-44", family: "ML-DSA", kind: "signature", publicKey: 1312, secretKey: 2560, output: 2420, category: 2 },
  { name: "ML-DSA-65", family: "ML-DSA", kind: "signature", publicKey: 1952, secretKey: 4032, output: 3309, category: 3 },
  { name: "ML-DSA-87", family: "ML-DSA", kind: "signature", publicKey: 2592, secretKey: 4896, output: 4627, category: 5 },
  { name: "SLH-DSA-SHA2-128s", family: "SLH-DSA", kind: "signature", publicKey: 32, secretKey: 64, output: 7856, category: 1 },
  { name: "SLH-DSA-SHA2-128f", family: "SLH-DSA", kind: "signature", publicKey: 32, secretKey: 64, output: 17088, category: 1 },
  { name: "Ed25519", family: "Classical", kind: "signature", publicKey: 32, secretKey: 32, output: 64, category: null },
  { name: "ECDSA secp256k1", family: "Classical", kind: "signature", publicKey: 33, secretKey: 32, output: 64, category: null },
  { name: "X25519", family: "Classical", kind: "kem", publicKey: 32, secretKey: 32, output: 32, category: null },
];

export const sizeOf = (name: string) => SIZES.find((s) => s.name === name)!;
