"use client";

import { useAccount, useChainId, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { supportedChains } from "@/lib/chains";
import { shortHex } from "@/lib/crypto/hex";
import { useSyncExternalStore } from "react";

const noop = () => () => {};

export function WalletBar({ requireChain }: { requireChain?: number[] }) {
  const { address, isConnected, chain } = useAccount();
  const chainId = useChainId();
  const { connect, connectors, isPending, error } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain, isPending: switching, error: switchError } = useSwitchChain();
  const mounted = useSyncExternalStore(noop, () => true, () => false);

  if (!mounted) return <div className="h-11" />;

  const injected = connectors[0];
  const hasProvider = typeof window !== "undefined" && "ethereum" in window;
  const wrongChain = isConnected && requireChain && !requireChain.includes(chain?.id ?? chainId);

  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-y border-rule py-3 text-[0.9rem]">
      {!isConnected ? (
        <>
          <button
            type="button"
            disabled={isPending || !hasProvider}
            onClick={() => connect({ connector: injected })}
            className="btn-spectrum inline-flex h-10 items-center px-4 text-obsidian disabled:bg-graphite disabled:text-steel"
          >
            {isPending ? "Waiting for wallet…" : "Connect wallet"}
          </button>
          <span className="text-steel">
            {hasProvider ? "Uses your browser wallet. OSROM never asks for a seed phrase." : "No browser wallet detected. Install an EVM wallet extension to sign transactions."}
          </span>
        </>
      ) : (
        <>
          <span className="flex items-center gap-2">
            <span aria-hidden className="size-1.5 rounded-full bg-violet" />
            <span className="data text-white">{shortHex(address!, 6, 4)}</span>
          </span>
          <label className="flex items-center gap-2 text-steel">
            Network
            <select
              className="field w-auto py-1"
              value={chain?.id ?? chainId}
              disabled={switching}
              onChange={(e) => switchChain({ chainId: Number(e.target.value) as never })}
            >
              {!supportedChains.some((c) => c.id === (chain?.id ?? chainId)) && <option value={chain?.id ?? chainId}>Unsupported ({chain?.id ?? chainId})</option>}
              {supportedChains.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.id})
                </option>
              ))}
            </select>
          </label>
          <button type="button" onClick={() => disconnect()} className="text-steel underline decoration-rule underline-offset-4 hover:text-white">
            Disconnect
          </button>
        </>
      )}
      {wrongChain && <span role="alert" className="text-warn">This module needs {requireChain!.map((id) => supportedChains.find((c) => c.id === id)?.name ?? id).join(" or ")}.</span>}
      {(error || switchError) && <span role="alert" className="text-fail">{(error || switchError)!.message.split("\n")[0]}</span>}
    </div>
  );
}
