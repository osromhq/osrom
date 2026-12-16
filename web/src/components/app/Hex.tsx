"use client";

import { useState } from "react";
import { formatBytes, toHex } from "@/lib/crypto/hex";

export function HexField({ label, bytes, secret = false, note }: { label: string; bytes: Uint8Array | null; secret?: boolean; note?: string }) {
  const [shown, setShown] = useState(!secret);
  const [copied, setCopied] = useState(false);
  if (!bytes) return null;
  const hex = toHex(bytes);
  return (
    <div className="min-w-0">
      <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-[0.875rem] text-white">
          {label}
          {secret && <span className="ml-2 text-warn">secret</span>}
        </span>
        <span className="flex items-baseline gap-4 text-[0.8125rem] text-steel">
          <span className="data">{formatBytes(bytes.length)}</span>
          {secret && (
            <button type="button" className="underline decoration-rule underline-offset-2 hover:text-white" onClick={() => setShown((s) => !s)}>
              {shown ? "Hide" : "Reveal"}
            </button>
          )}
          <button
            type="button"
            className="underline decoration-rule underline-offset-2 hover:text-white"
            onClick={async () => {
              await navigator.clipboard.writeText(hex);
              setCopied(true);
              setTimeout(() => setCopied(false), 1400);
            }}
          >
            {copied ? "Copied" : "Copy hex"}
          </button>
        </span>
      </div>
      <p className="hexbox" aria-label={`${label}, hexadecimal`}>
        {shown ? hex : "•".repeat(Math.min(hex.length, 240))}
      </p>
      {note && <p className="mt-1.5 text-[0.8125rem] text-steel">{note}</p>}
    </div>
  );
}

export function Timing({ ms, label }: { ms: number | null | undefined; label: string }) {
  if (ms == null) return null;
  return (
    <span className="data text-steel">
      {label} {ms < 1 ? ms.toFixed(3) : ms.toFixed(2)} ms
    </span>
  );
}
