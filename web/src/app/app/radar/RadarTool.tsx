"use client";

import { useState } from "react";
import { formatEther, type Hash, type Hex } from "viem";
import { useAccount } from "wagmi";
import { radarChains, explorerAddress, explorerTx } from "@/lib/chains";
import { assess, findOutgoingTx, gatherFacts, parseAddress, recoverFromTx, type RadarFacts, type RadarReport, type RecoveredKey } from "@/lib/radar";
import { Button, Notice } from "@/components/layout/Page";
import { shortHex } from "@/lib/crypto/hex";

const toneCls = { neutral: "bg-steel", warn: "bg-warn", fail: "bg-fail", ok: "bg-violet" } as const;

export function RadarTool() {
  const { address: connected } = useAccount();
  const [input, setInput] = useState("");
  const [chainId, setChainId] = useState(radarChains[0].id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [facts, setFacts] = useState<RadarFacts | null>(null);
  const [report, setReport] = useState<RadarReport | null>(null);
  const [recovered, setRecovered] = useState<RecoveredKey | null>(null);
  const [recoverNote, setRecoverNote] = useState<string | null>(null);
  const [manualHash, setManualHash] = useState("");

  const chain = radarChains.find((c) => c.id === chainId)!;

  const run = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError(null);
    setFacts(null);
    setReport(null);
    setRecovered(null);
    setRecoverNote(null);
    let addr;
    try {
      addr = parseAddress(input);
    } catch (err) {
      setError((err as Error).message);
      return;
    }
    setBusy(true);
    try {
      const f = await gatherFacts(addr, chain);
      setFacts(f);
      let rec: RecoveredKey | null = null;
      if (f.kind !== "contract" && f.outgoingCount > 0) {
        try {
          const h = await findOutgoingTx(chain, addr);
          if (h) {
            rec = { publicKey: await recoverFromTx(chain, h, addr), txHash: h, source: "explorer" };
          } else setRecoverNote("No explorer lookup available for this network. Paste a transaction hash below to recover the key.");
        } catch {
          setRecoverNote("The explorer could not be reached from your browser. Paste a transaction hash below to recover the key.");
        }
      }
      setRecovered(rec);
      setReport(assess(f, rec));
    } catch (err) {
      const m = (err as Error).message;
      setError(/fetch|network|timed? ?out|ERR_/i.test(m) ? `Could not read ${chain.name}. The RPC endpoint may be unreachable from your network. Try another network or set a provider RPC.` : m.split("\n")[0]);
    } finally {
      setBusy(false);
    }
  };

  const recoverManual = async () => {
    if (!facts) return;
    setRecoverNote(null);
    try {
      if (!/^0x[0-9a-fA-F]{64}$/.test(manualHash.trim())) throw new Error("A transaction hash is 0x followed by 64 hexadecimal characters.");
      const h = manualHash.trim() as Hash;
      const pub: Hex = await recoverFromTx(chain, h, facts.address);
      const rec = { publicKey: pub, txHash: h, source: "manual" as const };
      setRecovered(rec);
      setReport(assess(facts, rec));
    } catch (err) {
      setRecoverNote((err as Error).message.split("\n")[0]);
    }
  };

  return (
    <div className="space-y-12">
      <form onSubmit={run} className="grid gap-6 md:grid-cols-[1fr_16rem_auto] md:items-end" noValidate>
        <label className="block">
          <span className="text-[0.875rem] text-steel">Address</span>
          <input
            className="field data text-[1rem]"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="0x…"
            spellCheck={false}
            autoComplete="off"
            aria-invalid={!!error}
            aria-describedby={error ? "radar-err" : undefined}
          />
        </label>
        <label className="block">
          <span className="text-[0.875rem] text-steel">Network</span>
          <select className="field" value={chainId} onChange={(e) => setChainId(Number(e.target.value))}>
            {radarChains.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <div className="flex gap-3">
          <Button type="submit" disabled={busy || !input.trim()}>
            {busy ? "Reading chain…" : "Analyse"}
          </Button>
          {connected && (
            <Button variant="ghost" onClick={() => setInput(connected)}>
              Use my wallet
            </Button>
          )}
        </div>
      </form>
      {error && (
        <p id="radar-err" role="alert" className="text-fail">
          {error}
        </p>
      )}

      {facts && report && (
        <div className="grid gap-12 lg:grid-cols-[minmax(0,22rem)_1fr]">
          <dl className="space-y-4 self-start">
            {[
              ["Address", <a key="a" className="underline decoration-steel underline-offset-2" href={explorerAddress(chain, facts.address)} target="_blank" rel="noopener noreferrer">{shortHex(facts.address)}</a>],
              ["Network", `${chain.name} (${chain.id})`],
              ["Account type", facts.kind === "eoa" ? "Externally owned account" : facts.kind === "contract" ? "Smart contract" : "EOA with EIP-7702 delegation"],
              ["Transactions sent", facts.kind === "contract" ? "Not applicable" : facts.outgoingCount.toLocaleString("en-US")],
              ["Balance", `${Number(formatEther(facts.balanceWei)).toPrecision(6)} ${chain.nativeCurrency.symbol}`],
              ["History available", facts.kind === "contract" ? "Not applicable" : recovered ? "Yes, a signed transaction was read" : facts.outgoingCount > 0 ? "Nonce only" : "No outgoing history"],
              ["Analysis confidence", report.confidence === "high" ? "High: based on observed signatures" : report.confidence === "medium" ? "Medium" : "Low: absence of evidence on one network"],
            ].map(([k, v]) => (
              <div key={k as string} className="border-t border-rule pt-2">
                <dt className="text-label text-steel">{k}</dt>
                <dd className="data mt-1 text-white">{v}</dd>
              </div>
            ))}
          </dl>

          <div className="min-w-0 space-y-10">
            <section aria-labelledby="exp-h">
              <h2 id="exp-h" className="heading text-h3">Public-key exposure</h2>
              <p className={`mt-3 text-lede ${report.exposure === "exposed" ? "text-fail" : "text-silver"}`}>{report.exposureText}</p>
              {recovered && (
                <div className="mt-4">
                  <p className="mb-2 text-[0.875rem] text-steel">
                    Recovered secp256k1 public key (uncompressed), from{" "}
                    <a className="underline decoration-steel" href={explorerTx(chain, recovered.txHash)} target="_blank" rel="noopener noreferrer">
                      {shortHex(recovered.txHash)}
                    </a>
                  </p>
                  <p className="hexbox">{recovered.publicKey}</p>
                </div>
              )}
              {!recovered && facts.kind !== "contract" && facts.outgoingCount > 0 && (
                <div className="mt-5 space-y-3">
                  {recoverNote && <p className="text-[0.9rem] text-steel">{recoverNote}</p>}
                  <div className="flex flex-wrap items-end gap-3">
                    <label className="block min-w-[18rem] flex-1">
                      <span className="text-[0.875rem] text-steel">Transaction hash sent by this address (optional)</span>
                      <input className="field data" value={manualHash} onChange={(e) => setManualHash(e.target.value)} placeholder="0x…" spellCheck={false} />
                    </label>
                    <Button variant="ghost" onClick={recoverManual} disabled={!manualHash.trim()}>
                      Recover public key
                    </Button>
                  </div>
                </div>
              )}
            </section>

            {[
              ["Cryptographic assumptions", report.assumptions],
              ["Potential future quantum risks", report.risks],
            ].map(([title, items]) => (
              <section key={title as string}>
                <h2 className="heading text-h3">{title as string}</h2>
                <ul className="mt-4 space-y-4">
                  {(items as RadarReport["risks"]).map((f) => (
                    <li key={f.title} className="relative pl-5">
                      <span aria-hidden className={`absolute left-0 top-2.5 h-px w-2.5 ${toneCls[f.tone]}`} />
                      <p className="text-white">{f.title}</p>
                      <p className="text-[0.95rem] text-steel">{f.body}</p>
                    </li>
                  ))}
                </ul>
              </section>
            ))}

            <section>
              <h2 className="heading text-h3">Migration considerations</h2>
              <ul className="prose-osrom mt-2 text-silver">
                {report.migration.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </section>

            <Notice title="Limitations of this analysis">
              <ul className="mt-1 space-y-1">
                {report.limitations.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            </Notice>
          </div>
        </div>
      )}
    </div>
  );
}
