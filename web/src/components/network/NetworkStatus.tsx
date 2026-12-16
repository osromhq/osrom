"use client";

import { useCallback, useEffect, useState } from "react";
import { formatGwei, type Chain } from "viem";
import { robinhood, robinhoodTestnet, explorerTx, explorerAddress } from "@/lib/chains";
import { probeChain, type ChainProbe } from "@/lib/network";
import { shortHex } from "@/lib/crypto/hex";

function ago(ts: bigint) {
  const s = Math.max(0, Math.round(Date.now() / 1000 - Number(ts)));
  return s < 60 ? `${s}s ago` : s < 3600 ? `${Math.round(s / 60)} min ago` : `${Math.round(s / 3600)} h ago`;
}

function Row({ k, v, tone }: { k: string; v: React.ReactNode; tone?: "ok" | "warn" | "fail" | "muted" }) {
  const c = tone === "ok" ? "text-violet" : tone === "warn" ? "text-warn" : tone === "fail" ? "text-fail" : tone === "muted" ? "text-steel" : "text-white";
  return (
    <div className="grid grid-cols-[9.5rem_1fr] gap-4 border-t border-rule py-2.5">
      <dt className="text-[0.875rem] text-steel">{k}</dt>
      <dd className={`data min-w-0 break-words ${c}`}>{v}</dd>
    </div>
  );
}

function ChainPanel({ chain, probe }: { chain: Chain; probe: ChainProbe | null }) {
  const id = probe && probe.ok ? probe.identity : null;
  return (
    <section aria-label={`${chain.name} status`} className="min-w-0">
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <h3 className="heading text-[1.35rem]">{chain.name}</h3>
        <span className="data text-steel">expects {chain.id}</span>
      </div>
      <dl aria-live="polite">
        {!probe && <Row k="Connection" v="Checking…" tone="muted" />}
        {probe && !probe.ok && (
          <>
            <Row k="Connection" v="Unreachable" tone="fail" />
            <Row k="Detail" v={probe.error} tone="muted" />
            <Row k="RPC" v={chain.rpcUrls.default.http[0]} tone="muted" />
          </>
        )}
        {probe && probe.ok && (
          <>
            <Row k="Connection" v="Connected" tone="ok" />
            <Row k="Chain ID" v={`${probe.chainId}${probe.chainIdMatches ? "" : " — does not match the expected id"}`} tone={probe.chainIdMatches ? undefined : "fail"} />
            <Row k="Latest block" v={`${probe.blockNumber.toLocaleString("en-US")} (${ago(probe.blockTimestamp)})`} />
            <Row k="RPC latency" v={`${probe.latencyMs.toFixed(0)} ms for eth_chainId`} tone={probe.latencyMs > 1500 ? "warn" : undefined} />
            <Row k="Gas price" v={`${Number(formatGwei(probe.gasPrice)).toPrecision(4)} gwei`} />
            <Row
              k="OSROMIdentity"
              tone={id?.state === "deployed" ? "ok" : id?.state === "error" ? "fail" : "muted"}
              v={
                id?.state === "unconfigured"
                  ? "Not deployed on this network"
                  : id?.state === "no-code"
                    ? `No contract code at ${shortHex(id.address)}`
                    : id?.state === "error"
                      ? id.error
                      : id?.state === "deployed"
                        ? <a className="underline decoration-steel underline-offset-2" href={explorerAddress(chain, id.address)} target="_blank" rel="noopener noreferrer">{shortHex(id.address)}</a>
                        : ""
              }
            />
            {id?.state === "deployed" && (
              <Row
                k="Registry activity"
                v={
                  id.recent.length === 0 ? (
                    `No registrations in the last ${id.windowBlocks.toLocaleString("en-US")} blocks`
                  ) : (
                    <ul className="space-y-1">
                      {id.recent.map((r) => (
                        <li key={r.txHash}>
                          <a className="underline decoration-steel underline-offset-2" href={explorerTx(chain, r.txHash)} target="_blank" rel="noopener noreferrer">
                            {shortHex(r.txHash)}
                          </a>{" "}
                          <span className="text-steel">v{r.version.toString()} by {shortHex(r.account, 6, 4)}</span>
                        </li>
                      ))}
                    </ul>
                  )
                }
              />
            )}
          </>
        )}
      </dl>
    </section>
  );
}

export function NetworkStatus({ chains = [robinhood, robinhoodTestnet], pollMs = 20_000 }: { chains?: Chain[]; pollMs?: number }) {
  const [probes, setProbes] = useState<Record<number, ChainProbe | null>>({});
  const [checking, setChecking] = useState(false);

  const load = useCallback(async () => {
    const results = await Promise.all(chains.map((c) => probeChain(c)));
    setProbes(Object.fromEntries(chains.map((c, i) => [c.id, results[i]])));
    setChecking(false);
  }, [chains]);

  const refresh = () => {
    setChecking(true);
    load();
  };

  useEffect(() => {
    // First read is scheduled, not called inline, so no state changes during the effect itself.
    const first = setTimeout(load, 0);
    const t = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, pollMs);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, [load, pollMs]);

  const last = Object.values(probes).find(Boolean)?.checkedAt;

  return (
    <div>
      <div className="grid gap-10 md:grid-cols-2">
        {chains.map((c) => (
          <ChainPanel key={c.id} chain={c} probe={probes[c.id] ?? null} />
        ))}
      </div>
      <div className="mt-5 flex items-center gap-4 text-[0.875rem] text-steel">
        <button type="button" onClick={refresh} disabled={checking} className="underline decoration-rule underline-offset-4 hover:text-white disabled:opacity-50">
          {checking ? "Checking…" : "Check again"}
        </button>
        {last && <span>Last read {new Date(last).toLocaleTimeString()} from the public RPC, directly from your browser.</span>}
      </div>
    </div>
  );
}
