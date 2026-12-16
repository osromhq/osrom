"use client";

import { useEffect, useRef, useState } from "react";
import { pq } from "@/lib/crypto/client";
import { toHex, utf8 } from "@/lib/crypto/hex";

type KP = { publicKey: Uint8Array; secretKey: Uint8Array };

/**
 * A real ML-DSA-44 signature on the homepage. The original message is signed once; every edit
 * is then verified against that original signature, so the result flips to "rejected" as soon
 * as one character changes.
 */
export function LiveSignDemo() {
  const ORIGINAL = "Beyond the classical era.";
  const [kp, setKp] = useState<KP | null>(null);
  const [sig, setSig] = useState<Uint8Array | null>(null);
  const [signMs, setSignMs] = useState(0);
  const [text, setText] = useState(ORIGINAL);
  const [result, setResult] = useState<{ valid: boolean; ms: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);
  const host = useRef<HTMLDivElement>(null);

  // Generate keys only once the demo is near the viewport.
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const io = new IntersectionObserver(
      async ([e]) => {
        if (!e.isIntersecting || started.current) return;
        started.current = true;
        io.disconnect();
        try {
          const k = await pq.sigKeygen("ML-DSA-44");
          const s = await pq.sigSign("ML-DSA-44", utf8(ORIGINAL), k.secretKey);
          setKp(k);
          setSig(s.signature);
          setSignMs(s.ms);
        } catch (err) {
          setError(err instanceof Error ? err.message : "Key generation failed.");
        }
      },
      { rootMargin: "300px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!kp || !sig) return;
    let cancel = false;
    const t = setTimeout(async () => {
      const r = await pq.sigVerify("ML-DSA-44", sig, utf8(text), kp.publicKey);
      if (!cancel) setResult(r);
    }, 120);
    return () => {
      cancel = true;
      clearTimeout(t);
    };
  }, [text, kp, sig]);

  return (
    <div ref={host} className="space-y-5">
      <label className="block">
        <span className="text-[0.875rem] text-steel">Signed message. Edit it and the signature is checked again.</span>
        <input className="field mt-1 text-[1.25rem]" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} />
      </label>
      <div className="grid gap-4 sm:grid-cols-3" aria-live="polite">
        <div className="border-t border-rule pt-2">
          <div className="text-label text-steel">Verification</div>
          <div className={`mt-1 text-[1.15rem] ${!result ? "text-steel" : result.valid ? "text-violet" : "text-fail"}`}>
            {error ? "Unavailable" : !result ? "Generating key…" : result.valid ? "Valid signature" : "Rejected"}
          </div>
        </div>
        <div className="border-t border-rule pt-2">
          <div className="text-label text-steel">Signature</div>
          <div className="data mt-1.5 text-white">{sig ? `${sig.length.toLocaleString("en-US")} bytes, signed in ${signMs.toFixed(1)} ms` : "…"}</div>
        </div>
        <div className="border-t border-rule pt-2">
          <div className="text-label text-steel">Verify time</div>
          <div className="data mt-1.5 text-white">{result ? `${result.ms.toFixed(2)} ms in this browser` : "…"}</div>
        </div>
      </div>
      {sig && (
        <p className="hexbox" aria-label="Signature bytes, hex">
          {toHex(sig.slice(0, 160))}…
        </p>
      )}
      {error && <p className="text-fail">{error}</p>}
      {text !== ORIGINAL && (
        <button type="button" className="text-[0.875rem] text-steel underline decoration-rule underline-offset-4 hover:text-white" onClick={() => setText(ORIGINAL)}>
          Restore the original message
        </button>
      )}
    </div>
  );
}
