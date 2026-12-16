"use client";

import { useState } from "react";

/**
 * How an EVM account's public key becomes visible.
 * address = last 20 bytes of keccak256(public key). Hashes are not reversible, so before an
 * account signs anything only the hash is public. Every ECDSA signature lets anyone recover the
 * public key, which is the input a quantum attacker running Shor's algorithm would need.
 */
export function ExposureDiagram() {
  const [signed, setSigned] = useState(false);
  const v = "var(--color-violet)";
  const s = "var(--color-steel)";
  const w = "var(--color-white)";
  const f = "var(--color-fail)";

  return (
    <figure className="w-full">
      <svg viewBox="0 0 520 300" className="w-full" role="img" aria-labelledby="exp-title exp-desc">
        <title id="exp-title">Public-key exposure of an EVM account</title>
        <desc id="exp-desc">
          {signed
            ? "The account has sent a transaction. Its public key can be recovered from the signature, so it is exposed."
            : "The account has never signed. Only the hash of its public key, the address, is public."}
        </desc>
        <defs>
          <marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0 10 5 0 10z" fill={s} />
          </marker>
          <marker id="arrf" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0 10 5 0 10z" fill={f} />
          </marker>
        </defs>

        {/* private key */}
        <g>
          <rect x="10" y="40" width="130" height="64" fill="none" stroke={s} strokeDasharray="3 4" />
          <text x="75" y="68" textAnchor="middle" fill={w} fontSize="14">Private key</text>
          <text x="75" y="88" textAnchor="middle" fill={s} fontSize="11" fontFamily="var(--font-mono)">k, 32 bytes</text>
        </g>
        <line x1="140" y1="72" x2="200" y2="72" stroke={s} markerEnd="url(#arr)" />
        <text x="170" y="62" textAnchor="middle" fill={s} fontSize="10" fontFamily="var(--font-mono)">k·G</text>

        {/* public key */}
        <g>
          <rect x="200" y="40" width="130" height="64" fill="none" stroke={signed ? f : s} />
          <text x="265" y="68" textAnchor="middle" fill={w} fontSize="14">Public key</text>
          <text x="265" y="88" textAnchor="middle" fill={s} fontSize="11" fontFamily="var(--font-mono)">curve point, 64 B</text>
        </g>
        <line x1="330" y1="72" x2="390" y2="72" stroke={s} markerEnd="url(#arr)" />
        <text x="360" y="62" textAnchor="middle" fill={s} fontSize="10" fontFamily="var(--font-mono)">keccak</text>

        {/* address */}
        <g>
          <rect x="390" y="40" width="120" height="64" fill="none" stroke={v} />
          <text x="450" y="68" textAnchor="middle" fill={w} fontSize="14">Address</text>
          <text x="450" y="88" textAnchor="middle" fill={s} fontSize="11" fontFamily="var(--font-mono)">20 B, public</text>
        </g>

        {/* the chain */}
        <line x1="10" y1="200" x2="510" y2="200" stroke="var(--color-rule)" />
        <text x="10" y="222" fill={s} fontSize="11">On-chain, visible to everyone</text>

        <line x1="450" y1="104" x2="450" y2="192" stroke={v} strokeDasharray="2 3" />

        {signed && (
          <g>
            <rect x="200" y="160" width="130" height="80" fill="var(--color-obsidian)" stroke={f} />
            <text x="265" y="186" textAnchor="middle" fill={w} fontSize="13">Signed transaction</text>
            <text x="265" y="206" textAnchor="middle" fill={s} fontSize="11" fontFamily="var(--font-mono)">(r, s, v)</text>
            <text x="265" y="226" textAnchor="middle" fill={f} fontSize="11">recovers the public key</text>
            <line x1="265" y1="160" x2="265" y2="108" stroke={f} markerEnd="url(#arrf)" />
          </g>
        )}

        <text x="265" y="282" textAnchor="middle" fill={signed ? f : s} fontSize="12">
          {signed ? "Exposed: an attacker with a large quantum computer has the input Shor's algorithm needs." : "Not yet exposed: only a hash is public."}
        </text>
      </svg>
      <figcaption className="mt-5 flex flex-wrap items-center gap-4">
        <button
          type="button"
          role="switch"
          aria-checked={signed}
          onClick={() => setSigned((x) => !x)}
          className="group inline-flex items-center gap-3 text-[0.95rem] text-white"
        >
          <span className={`relative h-5 w-9 border transition-colors ${signed ? "border-fail" : "border-steel"}`}>
            <span className={`absolute top-1/2 size-3 -translate-y-1/2 transition-all ${signed ? "left-[1.15rem] bg-fail" : "left-0.5 bg-steel"}`} />
          </span>
          The account has sent a transaction
        </button>
        <span className="text-[0.875rem] text-steel">Switch it to see what a single signature reveals.</span>
      </figcaption>
    </figure>
  );
}
