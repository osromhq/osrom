import { ed25519, x25519 } from "@noble/curves/ed25519.js";
import { secp256k1 } from "@noble/curves/secp256k1.js";
import { KEMS, signer, type KemName, type SigName } from "./algorithms";

const now = () => performance.now();

function timed<T>(fn: () => T): { value: T; ms: number } {
  const t0 = now();
  const value = fn();
  return { value, ms: now() - t0 };
}

export const ops = {
  kemKeygen(name: KemName) {
    const { value, ms } = timed(() => KEMS[name].keygen());
    return { publicKey: value.publicKey, secretKey: value.secretKey, ms };
  },
  kemEncapsulate(name: KemName, publicKey: Uint8Array) {
    const { value, ms } = timed(() => KEMS[name].encapsulate(publicKey));
    return { cipherText: value.cipherText, sharedSecret: value.sharedSecret, ms };
  },
  kemDecapsulate(name: KemName, cipherText: Uint8Array, secretKey: Uint8Array) {
    const { value, ms } = timed(() => KEMS[name].decapsulate(cipherText, secretKey));
    return { sharedSecret: value, ms };
  },
  sigKeygen(name: SigName) {
    const { value, ms } = timed(() => signer(name).keygen());
    return { publicKey: value.publicKey, secretKey: value.secretKey, ms };
  },
  sigSign(name: SigName, message: Uint8Array, secretKey: Uint8Array, context?: Uint8Array) {
    const { value, ms } = timed(() => signer(name).sign(message, secretKey, context?.length ? { context } : undefined));
    return { signature: value, ms };
  },
  sigVerify(name: SigName, signature: Uint8Array, message: Uint8Array, publicKey: Uint8Array, context?: Uint8Array) {
    const { value, ms } = timed(() => {
      try {
        return signer(name).verify(signature, message, publicKey, context?.length ? { context } : undefined);
      } catch {
        return false; // malformed lengths are an invalid signature, not a crash
      }
    });
    return { valid: value, ms };
  },
};

export type OpName = keyof typeof ops;

// ------------------------------------------------------------------ benchmarks

export type BenchSubject =
  | KemName
  | SigName
  | "Ed25519"
  | "ECDSA secp256k1"
  | "X25519";

export type BenchRow = {
  subject: BenchSubject;
  family: "kem" | "signature";
  classical: boolean;
  operation: string;
  iterations: number;
  medianMs: number;
  minMs: number;
  publicKeyBytes: number;
  secretKeyBytes: number;
  outputBytes: number; // signature or ciphertext
  outputLabel: string;
};

function median(xs: number[]) {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function measure(iterations: number, fn: () => void) {
  const samples: number[] = [];
  for (let i = 0; i < iterations; i++) {
    const t0 = now();
    fn();
    samples.push(now() - t0);
  }
  return { medianMs: median(samples), minMs: Math.min(...samples) };
}

const MSG = new TextEncoder().encode("OSROM benchmark message — 64 bytes of representative payload....");

export function benchmark(subject: BenchSubject, iterations: number): BenchRow[] {
  const rows: BenchRow[] = [];
  const push = (operation: string, r: { medianMs: number; minMs: number }, sizes: Omit<BenchRow, "subject" | "operation" | "iterations" | "medianMs" | "minMs">) =>
    rows.push({ subject, operation, iterations, ...r, ...sizes });

  if (subject.startsWith("ML-KEM")) {
    const kem = KEMS[subject as KemName];
    const kp = kem.keygen();
    const enc = kem.encapsulate(kp.publicKey);
    const sizes = { family: "kem" as const, classical: false, publicKeyBytes: kp.publicKey.length, secretKeyBytes: kp.secretKey.length, outputBytes: enc.cipherText.length, outputLabel: "ciphertext" };
    push("keygen", measure(iterations, () => kem.keygen()), sizes);
    push("encapsulate", measure(iterations, () => kem.encapsulate(kp.publicKey)), sizes);
    push("decapsulate", measure(iterations, () => kem.decapsulate(enc.cipherText, kp.secretKey)), sizes);
    return rows;
  }
  if (subject === "X25519") {
    const a = x25519.keygen();
    const b = x25519.keygen();
    const sizes = { family: "kem" as const, classical: true, publicKeyBytes: a.publicKey.length, secretKeyBytes: a.secretKey.length, outputBytes: b.publicKey.length, outputLabel: "ephemeral public key" };
    push("keygen", measure(iterations, () => x25519.keygen()), sizes);
    push("shared secret", measure(iterations, () => x25519.getSharedSecret(a.secretKey, b.publicKey)), sizes);
    return rows;
  }
  if (subject === "Ed25519" || subject === "ECDSA secp256k1") {
    const c = subject === "Ed25519" ? ed25519 : secp256k1;
    const kp = c.keygen();
    const sig = c.sign(MSG, kp.secretKey);
    const sizes = { family: "signature" as const, classical: true, publicKeyBytes: kp.publicKey.length, secretKeyBytes: kp.secretKey.length, outputBytes: sig.length, outputLabel: "signature" };
    push("keygen", measure(iterations, () => c.keygen()), sizes);
    push("sign", measure(iterations, () => c.sign(MSG, kp.secretKey)), sizes);
    push("verify", measure(iterations, () => c.verify(sig, MSG, kp.publicKey)), sizes);
    return rows;
  }
  const s = signer(subject as SigName);
  const kp = s.keygen();
  const sig = s.sign(MSG, kp.secretKey);
  const sizes = { family: "signature" as const, classical: false, publicKeyBytes: kp.publicKey.length, secretKeyBytes: kp.secretKey.length, outputBytes: sig.length, outputLabel: "signature" };
  push("keygen", measure(iterations, () => s.keygen()), sizes);
  push("sign", measure(iterations, () => s.sign(MSG, kp.secretKey)), sizes);
  push("verify", measure(iterations, () => s.verify(sig, MSG, kp.publicKey)), sizes);
  return rows;
}
