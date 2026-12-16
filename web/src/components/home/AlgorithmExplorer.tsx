"use client";

import { useId, useState } from "react";
import { SIZES } from "@/lib/crypto/sizes";
import { formatBytes } from "@/lib/crypto/hex";

type Alg = {
  key: "kem" | "dsa" | "slh";
  name: string;
  standard: string;
  role: string;
  basis: string;
  steps: { op: string; io: string }[];
  rows: string[];
  outputLabel: string;
};

const ALGS: Alg[] = [
  {
    key: "kem",
    name: "ML-KEM",
    standard: "FIPS 203",
    role: "Key encapsulation. Two parties agree on a 32-byte shared secret over a public channel. It does not encrypt messages itself: the secret keys a symmetric cipher.",
    basis: "Module Learning With Errors: recovering a secret vector from noisy linear equations over a module lattice.",
    steps: [
      { op: "KeyGen()", io: "→ encapsulation key ek, decapsulation key dk" },
      { op: "Encaps(ek)", io: "→ shared secret K, ciphertext c" },
      { op: "Decaps(dk, c)", io: "→ the same K" },
    ],
    rows: ["ML-KEM-512", "ML-KEM-768", "ML-KEM-1024", "X25519"],
    outputLabel: "Ciphertext",
  },
  {
    key: "dsa",
    name: "ML-DSA",
    standard: "FIPS 204",
    role: "Digital signatures. A general-purpose replacement for ECDSA and Ed25519, with larger keys and signatures but fast signing and verification.",
    basis: "Module Learning With Errors and Module Short Integer Solution, over the same family of lattices as ML-KEM.",
    steps: [
      { op: "KeyGen()", io: "→ public key pk, secret key sk" },
      { op: "Sign(sk, M)", io: "→ signature σ" },
      { op: "Verify(pk, M, σ)", io: "→ accept or reject" },
    ],
    rows: ["ML-DSA-44", "ML-DSA-65", "ML-DSA-87", "ECDSA secp256k1"],
    outputLabel: "Signature",
  },
  {
    key: "slh",
    name: "SLH-DSA",
    standard: "FIPS 205",
    role: "Stateless hash-based signatures. Tiny keys, large and slow signatures. A conservative fallback: if lattice assumptions were ever broken, it would still stand.",
    basis: "Only the security of the underlying hash function (SHA-2 or SHAKE). No algebraic structure to attack.",
    steps: [
      { op: "KeyGen()", io: "→ public key pk (32 B at category 1)" },
      { op: "Sign(sk, M)", io: "→ hypertree of one-time and few-time signatures" },
      { op: "Verify(pk, M, σ)", io: "→ recompute the root, compare" },
    ],
    rows: ["SLH-DSA-SHA2-128s", "SLH-DSA-SHA2-128f", "Ed25519"],
    outputLabel: "Signature",
  },
];

export function AlgorithmExplorer() {
  const [sel, setSel] = useState(0);
  const base = useId();
  const a = ALGS[sel];
  const rows = a.rows.map((r) => SIZES.find((s) => s.name === r)!);
  const max = Math.max(...rows.map((r) => r.output), ...rows.map((r) => r.publicKey));

  return (
    <div>
      <div role="tablist" aria-label="Post-quantum standards" className="flex flex-wrap gap-x-5 gap-y-2 border-b sm:gap-x-8 border-rule">
        {ALGS.map((x, i) => (
          <button
            key={x.key}
            role="tab"
            id={`${base}-tab-${i}`}
            aria-selected={sel === i}
            aria-controls={`${base}-panel`}
            tabIndex={sel === i ? 0 : -1}
            onClick={() => setSel(i)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                const n = (i + (e.key === "ArrowRight" ? 1 : ALGS.length - 1)) % ALGS.length;
                setSel(n);
                document.getElementById(`${base}-tab-${n}`)?.focus();
              }
            }}
            className={`-mb-px border-b pb-3 text-left transition-colors ${sel === i ? "border-violet text-white" : "border-transparent text-steel hover:text-silver"}`}
          >
            <span className="heading block text-[1.125rem] sm:text-[1.5rem]">{x.name}</span>
            <span className="text-label">{x.standard}</span>
          </button>
        ))}
      </div>

      <div id={`${base}-panel`} role="tabpanel" aria-labelledby={`${base}-tab-${sel}`} className="grid gap-10 pt-8 xl:grid-cols-2">
        <div className="space-y-6">
          <p className="text-white">{a.role}</p>
          <p className="text-[0.95rem] text-steel">
            <span className="text-silver">Hardness assumption.</span> {a.basis}
          </p>
          <ol className="space-y-0">
            {a.steps.map((s, i) => (
              <li key={s.op} className="grid grid-cols-[2rem_1fr] items-baseline border-t border-rule py-3">
                <span className="data text-steel">{i + 1}</span>
                <span>
                  <span className="data text-white">{s.op}</span>
                  <span className="ml-2 text-[0.95rem] text-steel">{s.io}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>

        <figure>
          <figcaption className="mb-4 text-[0.875rem] text-steel">
            Public key and {a.outputLabel.toLowerCase()} sizes, drawn to scale within this chart. Classical baseline in grey.
          </figcaption>
          <div className="space-y-5">
            {rows.map((r) => (
              <div key={r.name}>
                <div className="mb-1.5 flex items-baseline justify-between gap-3">
                  <span className={r.family === "Classical" ? "text-steel" : "text-white"}>{r.name}</span>
                  <span className="data text-steel">{r.category ? `category ${r.category}` : "broken by Shor"}</span>
                </div>
                {[
                  { l: "Public key", n: r.publicKey },
                  { l: a.outputLabel, n: r.output },
                ].map((b) => (
                  <div key={b.l} className="grid grid-cols-[6.5rem_1fr_4.5rem] items-center gap-3 py-0.5">
                    <span className="text-[0.8125rem] text-steel">{b.l}</span>
                    <span className="h-[5px] bg-graphite">
                      <span
                        className={`block h-full ${r.family === "Classical" ? "bg-steel" : "bg-violet"}`}
                        style={{ width: `${Math.max(0.6, (b.n / max) * 100)}%` }}
                      />
                    </span>
                    <span className="data text-right text-silver">{formatBytes(b.n)}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </figure>
      </div>
    </div>
  );
}
