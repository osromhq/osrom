"use client";

import { useState } from "react";
import { pq } from "@/lib/crypto/client";
import { fromHex, toHex, utf8 } from "@/lib/crypto/hex";
import { sizeOf } from "@/lib/crypto/sizes";
import type { SigName } from "@/lib/crypto/algorithms";
import { Button, Notice } from "@/components/layout/Page";
import { HexField, Timing } from "@/components/app/Hex";

const SETS: SigName[] = ["ML-DSA-44", "ML-DSA-65", "ML-DSA-87", "SLH-DSA-SHA2-128f", "SLH-DSA-SHA2-128s"];

function download(name: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

export function VerifyTool() {
  const [set, setSet] = useState<SigName>("ML-DSA-65");
  const [keys, setKeys] = useState<{ publicKey: Uint8Array; secretKey: Uint8Array; ms: number } | null>(null);
  const [message, setMessage] = useState("I control this post-quantum key.");
  const [context, setContext] = useState("");
  const [sig, setSig] = useState<{ signature: Uint8Array; ms: number } | null>(null);

  // verification inputs, independent of the signing side
  const [vPk, setVPk] = useState("");
  const [vMsg, setVMsg] = useState("");
  const [vSig, setVSig] = useState("");
  const [vCtx, setVCtx] = useState("");
  const [result, setResult] = useState<{ valid: boolean; ms: number } | null>(null);

  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const s = sizeOf(set) ?? { publicKey: 0, secretKey: 0, output: 0, category: 0 };

  const guard = async (label: string, fn: () => Promise<void>) => {
    setErr(null);
    setBusy(label);
    try {
      await fn();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const loadIntoVerifier = (sigBytes: Uint8Array) => {
    setVPk(toHex(keys!.publicKey));
    setVMsg(message);
    setVSig(toHex(sigBytes));
    setVCtx(context);
    setResult(null);
  };

  return (
    <div className="grid gap-16 xl:grid-cols-2">
      <section aria-labelledby="sign-h" className="min-w-0 space-y-6">
        <h2 id="sign-h" className="heading text-h3">Sign</h2>
        <label className="block w-64">
          <span className="text-[0.875rem] text-steel">Algorithm</span>
          <select className="field" value={set} onChange={(e) => { setSet(e.target.value as SigName); setKeys(null); setSig(null); }}>
            {SETS.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <p className="data text-steel">
          Public key {s.publicKey} B, secret key {s.secretKey} B, signature {s.output.toLocaleString("en-US")} B.
          {set.startsWith("SLH") && " SLH-DSA signing takes noticeably longer, especially the “s” variants."}
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <Button disabled={!!busy} onClick={() => guard("keygen", async () => { setSig(null); setKeys(await pq.sigKeygen(set)); })}>
            {busy === "keygen" ? "Generating…" : keys ? "New key pair" : "Generate key pair"}
          </Button>
          <Timing label="KeyGen" ms={keys?.ms} />
        </div>
        {keys && (
          <>
            <HexField label="Public key" bytes={keys.publicKey} />
            <HexField label="Secret key" bytes={keys.secretKey} secret note="Exists only in this tab unless you export it." />
            <label className="block">
              <span className="text-[0.875rem] text-steel">Message</span>
              <textarea className="field mt-1" value={message} onChange={(e) => { setMessage(e.target.value); setSig(null); }} />
            </label>
            {set.startsWith("ML-DSA") && (
              <label className="block">
                <span className="text-[0.875rem] text-steel">Context string (optional, up to 255 bytes). Separates signatures across applications.</span>
                <input className="field" value={context} maxLength={255} onChange={(e) => { setContext(e.target.value); setSig(null); }} />
              </label>
            )}
            <div className="flex flex-wrap items-center gap-4">
              <Button
                disabled={!!busy}
                onClick={() =>
                  guard("sign", async () => {
                    const r = await pq.sigSign(set, utf8(message), keys.secretKey, context ? utf8(context) : undefined);
                    setSig(r);
                    loadIntoVerifier(r.signature);
                  })
                }
              >
                {busy === "sign" ? "Signing…" : "Sign message"}
              </Button>
              <Timing label="Sign" ms={sig?.ms} />
            </div>
            {sig && (
              <>
                <HexField label="Signature" bytes={sig.signature} />
                <div className="flex flex-wrap gap-3">
                  <Button
                    variant="ghost"
                    onClick={() =>
                      download(`osrom-${set}-signature.json`, { algorithm: set, publicKey: toHex(keys.publicKey), message, context, signature: toHex(sig.signature) })
                    }
                  >
                    Export signature bundle
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      if (confirm("This file will contain your secret key in plain text. Store it somewhere safe. Continue?"))
                        download(`osrom-${set}-keypair.json`, { algorithm: set, publicKey: toHex(keys.publicKey), secretKey: toHex(keys.secretKey) });
                    }}
                  >
                    Export key pair
                  </Button>
                </div>
              </>
            )}
          </>
        )}
      </section>

      <section aria-labelledby="ver-h" className="min-w-0 space-y-6 xl:border-l xl:border-rule xl:pl-16">
        <h2 id="ver-h" className="heading text-h3">Verify</h2>
        <p className="text-[0.95rem] text-steel">
          Paste any {set} public key, message and signature, or sign on the left to fill these in. Change a single character to see a real
          rejection. Verification uses the algorithm selected on the left.
        </p>
        <label className="block">
          <span className="text-[0.875rem] text-steel">Public key (hex)</span>
          <textarea className="field data text-[0.75rem]" value={vPk} onChange={(e) => { setVPk(e.target.value); setResult(null); }} spellCheck={false} />
        </label>
        <label className="block">
          <span className="text-[0.875rem] text-steel">Message</span>
          <textarea className="field" value={vMsg} onChange={(e) => { setVMsg(e.target.value); setResult(null); }} />
        </label>
        {set.startsWith("ML-DSA") && (
          <label className="block">
            <span className="text-[0.875rem] text-steel">Context string</span>
            <input className="field" value={vCtx} onChange={(e) => { setVCtx(e.target.value); setResult(null); }} />
          </label>
        )}
        <label className="block">
          <span className="text-[0.875rem] text-steel">Signature (hex)</span>
          <textarea className="field data text-[0.75rem]" value={vSig} onChange={(e) => { setVSig(e.target.value); setResult(null); }} spellCheck={false} />
        </label>
        <label className="block">
          <span className="text-[0.875rem] text-steel">Or import a signature bundle</span>
          <input
            type="file"
            accept="application/json"
            className="mt-1 block text-[0.875rem] text-steel file:mr-4 file:border file:border-rule file:bg-transparent file:px-3 file:py-1.5 file:text-white"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                const j = JSON.parse(await f.text());
                if (typeof j.publicKey !== "string" || typeof j.signature !== "string" || typeof j.message !== "string") throw new Error();
                if (j.algorithm && SETS.includes(j.algorithm)) setSet(j.algorithm);
                setVPk(j.publicKey);
                setVMsg(j.message);
                setVSig(j.signature);
                setVCtx(typeof j.context === "string" ? j.context : "");
                setResult(null);
              } catch {
                setErr("That file is not an OSROM signature bundle (expected algorithm, publicKey, message and signature fields).");
              }
            }}
          />
        </label>
        <div className="flex flex-wrap items-center gap-4">
          <Button
            disabled={!!busy || !vPk.trim() || !vSig.trim()}
            onClick={() =>
              guard("verify", async () => {
                setResult(await pq.sigVerify(set, fromHex(vSig), utf8(vMsg), fromHex(vPk), vCtx ? utf8(vCtx) : undefined));
              })
            }
          >
            {busy === "verify" ? "Verifying…" : "Verify signature"}
          </Button>
          <Timing label="Verify" ms={result?.ms} />
        </div>
        <div aria-live="polite">
          {result &&
            (result.valid ? (
              <p className="text-lede text-violet">Valid. This signature was produced by the holder of this public key over exactly this message.</p>
            ) : (
              <p className="text-lede text-fail">Invalid. The signature does not match this public key, message and context.</p>
            ))}
        </div>
      </section>

      {err && (
        <div className="xl:col-span-2">
          <Notice tone="fail" title="Operation failed">
            {err}
          </Notice>
        </div>
      )}
    </div>
  );
}
