"use client";

import { useState } from "react";
import { pq } from "@/lib/crypto/client";
import { deriveSessionKey, openMessage, sealMessage } from "@/lib/crypto/aead";
import { equalBytes, fromHex, utf8 } from "@/lib/crypto/hex";
import { sizeOf } from "@/lib/crypto/sizes";
import type { KemName } from "@/lib/crypto/algorithms";
import { Button, Notice } from "@/components/layout/Page";
import { HexField, Timing } from "@/components/app/Hex";

const SETS: KemName[] = ["ML-KEM-512", "ML-KEM-768", "ML-KEM-1024"];

type Keys = { publicKey: Uint8Array; secretKey: Uint8Array; ms: number };
type Enc = { cipherText: Uint8Array; sharedSecret: Uint8Array; ms: number };

function Step({ n, title, children, done }: { n: number; title: string; children: React.ReactNode; done?: boolean }) {
  return (
    <section className="grid gap-6 border-t border-rule py-10 md:grid-cols-[3rem_1fr]">
      <span className={`data text-[0.9rem] ${done ? "text-violet" : "text-steel"}`}>{String(n).padStart(2, "0")}</span>
      <div className="min-w-0">
        <h2 className="heading mb-5 text-h3">{title}</h2>
        {children}
      </div>
    </section>
  );
}

export function CipherTool() {
  const [set, setSet] = useState<KemName>("ML-KEM-768");
  const [keys, setKeys] = useState<Keys | null>(null);
  const [external, setExternal] = useState("");
  const [enc, setEnc] = useState<Enc | null>(null);
  const [tamper, setTamper] = useState(false);
  const [dec, setDec] = useState<{ sharedSecret: Uint8Array; ms: number } | null>(null);
  const [msg, setMsg] = useState("Meet at the lattice point (3, −1, 4).");
  const [sealed, setSealed] = useState<{ iv: Uint8Array; ciphertext: Uint8Array } | null>(null);
  const [opened, setOpened] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const s = sizeOf(set);
  const resetFrom = (stage: number) => {
    if (stage <= 1) setKeys(null);
    if (stage <= 2) setEnc(null);
    if (stage <= 3) setDec(null);
    setSealed(null);
    setOpened(null);
    setErr(null);
  };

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

  const encapsulateTo = external.trim() ? "imported" : "generated";

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end gap-6">
        <label className="block w-56">
          <span className="text-[0.875rem] text-steel">Parameter set</span>
          <select
            className="field"
            value={set}
            onChange={(e) => {
              setSet(e.target.value as KemName);
              resetFrom(1);
            }}
          >
            {SETS.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <p className="data pb-2 text-steel">
          NIST category {s.category}. Encapsulation key {s.publicKey} B, decapsulation key {s.secretKey} B, ciphertext {s.output} B, shared secret 32 B.
        </p>
      </div>

      <Step n={1} title="Recipient generates a key pair" done={!!keys}>
        <div className="flex flex-wrap items-center gap-4">
          <Button disabled={!!busy} onClick={() => guard("keygen", async () => { resetFrom(2); setKeys(await pq.kemKeygen(set)); })}>
            {busy === "keygen" ? "Generating…" : keys ? "Generate a new pair" : "Generate key pair"}
          </Button>
          <Timing label="KeyGen" ms={keys?.ms} />
        </div>
        {keys && (
          <div className="mt-6 grid gap-6 xl:grid-cols-2">
            <HexField label="Encapsulation key (public)" bytes={keys.publicKey} note="Share this with anyone who wants to send you a secret." />
            <HexField label="Decapsulation key" bytes={keys.secretKey} secret note="Held only in this tab's memory. Leaving the page discards it." />
          </div>
        )}
      </Step>

      <Step n={2} title="Sender encapsulates a shared secret" done={!!enc}>
        <label className="mb-5 block">
          <span className="text-[0.875rem] text-steel">Or paste someone else&apos;s encapsulation key (hex) to encapsulate to it instead</span>
          <textarea className="field data mt-1 text-[0.75rem]" value={external} onChange={(e) => { setExternal(e.target.value); resetFrom(2); }} placeholder={`${s.publicKey}-byte key, hex`} spellCheck={false} />
        </label>
        <div className="flex flex-wrap items-center gap-4">
          <Button
            disabled={!!busy || (!keys && !external.trim())}
            onClick={() =>
              guard("encaps", async () => {
                resetFrom(3);
                const pk = external.trim() ? fromHex(external) : keys!.publicKey;
                if (pk.length !== s.publicKey) throw new Error(`That key is ${pk.length} bytes; ${set} encapsulation keys are ${s.publicKey} bytes.`);
                setEnc(await pq.kemEncapsulate(set, pk));
              })
            }
          >
            {busy === "encaps" ? "Encapsulating…" : `Encapsulate to the ${encapsulateTo} key`}
          </Button>
          <Timing label="Encaps" ms={enc?.ms} />
        </div>
        {enc && (
          <div className="mt-6 grid gap-6 xl:grid-cols-2">
            <HexField label="Ciphertext c (sent to the recipient)" bytes={enc.cipherText} />
            <HexField label="Shared secret K, sender's copy" bytes={enc.sharedSecret} secret />
          </div>
        )}
      </Step>

      <Step n={3} title="Recipient decapsulates" done={!!dec && !!enc && equalBytes(dec.sharedSecret, enc.sharedSecret)}>
        {encapsulateTo === "imported" ? (
          <p className="text-steel">You encapsulated to an imported key. Only its owner can decapsulate; send them the ciphertext above.</p>
        ) : (
          <>
            <label className="mb-5 flex items-center gap-3 text-[0.95rem]">
              <input type="checkbox" className="size-4 accent-[var(--color-warn)]" checked={tamper} onChange={(e) => { setTamper(e.target.checked); setDec(null); }} />
              Flip one bit of the ciphertext in transit
            </label>
            <div className="flex flex-wrap items-center gap-4">
              <Button
                disabled={!!busy || !enc || !keys}
                onClick={() =>
                  guard("decaps", async () => {
                    const c = enc!.cipherText.slice();
                    if (tamper) c[0] ^= 0x01;
                    setDec(await pq.kemDecapsulate(set, c, keys!.secretKey));
                  })
                }
              >
                {busy === "decaps" ? "Decapsulating…" : "Decapsulate"}
              </Button>
              <Timing label="Decaps" ms={dec?.ms} />
            </div>
            {dec && enc && (
              <div className="mt-6 space-y-5" aria-live="polite">
                <HexField label="Shared secret K, recipient's copy" bytes={dec.sharedSecret} secret />
                {equalBytes(dec.sharedSecret, enc.sharedSecret) ? (
                  <p className="text-lede text-violet">Both parties now hold the same 32-byte secret.</p>
                ) : (
                  <p className="text-lede text-fail">
                    The secrets differ. ML-KEM uses implicit rejection: a modified ciphertext yields an unrelated pseudorandom value instead of an error, so an attacker learns nothing from the failure.
                  </p>
                )}
              </div>
            )}
          </>
        )}
      </Step>

      <Step n={4} title="Optional: use the secret to encrypt a message" done={!!opened}>
        <p className="mb-5 max-w-[64ch] text-[0.95rem] text-steel">
          ML-KEM does not encrypt messages. The shared secret is expanded with HKDF-SHA-256, bound to a hash of the ciphertext, into an AES-256-GCM key. Encryption is done by your browser&apos;s WebCrypto.
        </p>
        <label className="block">
          <span className="text-[0.875rem] text-steel">Message</span>
          <input className="field" value={msg} onChange={(e) => { setMsg(e.target.value); setSealed(null); setOpened(null); }} />
        </label>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button
            disabled={!enc || !!busy}
            onClick={() =>
              guard("seal", async () => {
                setOpened(null);
                const k = await deriveSessionKey(enc!.sharedSecret, enc!.cipherText);
                setSealed(await sealMessage(k, utf8(msg)));
              })
            }
          >
            Encrypt with sender&apos;s key
          </Button>
          <Button
            variant="ghost"
            disabled={!sealed || !dec || !!busy}
            onClick={() =>
              guard("open", async () => {
                try {
                  const k = await deriveSessionKey(dec!.sharedSecret, enc!.cipherText);
                  setOpened(new TextDecoder().decode(await openMessage(k, sealed!.iv, sealed!.ciphertext)));
                } catch {
                  setOpened(null);
                  throw new Error("Decryption failed: the authentication tag did not verify. The recipient's key differs from the sender's.");
                }
              })
            }
          >
            Decrypt with recipient&apos;s key
          </Button>
        </div>
        {sealed && (
          <div className="mt-6 grid gap-6 xl:grid-cols-2">
            <HexField label="AES-256-GCM ciphertext and tag" bytes={sealed.ciphertext} />
            <HexField label="Nonce (IV)" bytes={sealed.iv} />
          </div>
        )}
        {opened !== null && <p className="mt-5 text-lede text-violet">Decrypted: “{opened}”</p>}
        {!dec && sealed && <p className="mt-3 text-[0.9rem] text-steel">Decapsulate in step 3 to obtain the recipient&apos;s key.</p>}
      </Step>

      {err && (
        <div className="mt-2">
          <Notice tone="fail" title="Operation failed">
            {err}
          </Notice>
        </div>
      )}
      <p className="sr-only" aria-live="polite">{busy ? `Running ${busy}` : ""}</p>
    </div>
  );
}
