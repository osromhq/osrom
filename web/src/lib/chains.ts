import { defineChain, type Address, type Chain } from "viem";
import { robinhood as viemRobinhood, robinhoodTestnet as viemRobinhoodTestnet, anvil, mainnet } from "viem/chains";

/**
 * Network configuration.
 *
 * Values verified on 2026-12-10 against viem's built-in chain definitions and public
 * documentation (docs.robinhood.com/chain, chainlist.org/chain/4663):
 *   - Robinhood Chain mainnet: chain id 4663, RPC https://rpc.mainnet.chain.robinhood.com,
 *     explorer https://robinhoodchain.blockscout.com
 *   - Robinhood Chain testnet: chain id 46630, RPC https://rpc.testnet.chain.robinhood.com,
 *     explorer https://explorer.testnet.chain.robinhood.com
 * The public RPCs are rate-limited and Robinhood recommends a provider for production.
 * Override with NEXT_PUBLIC_RPC_4663 / NEXT_PUBLIC_RPC_46630.
 */

export const robinhood = defineChain({
  ...viemRobinhood,
  rpcUrls: { default: { http: [process.env.NEXT_PUBLIC_RPC_4663 || "https://rpc.mainnet.chain.robinhood.com"] } },
});

export const robinhoodTestnet = defineChain({
  ...viemRobinhoodTestnet,
  rpcUrls: { default: { http: [process.env.NEXT_PUBLIC_RPC_46630 || "https://rpc.testnet.chain.robinhood.com"] } },
});

export const localAnvil = defineChain({ ...anvil, name: "Local Anvil" });

export const ENABLE_LOCAL = process.env.NEXT_PUBLIC_ENABLE_LOCAL_CHAIN === "true";

export const supportedChains = (ENABLE_LOCAL
  ? [robinhoodTestnet, robinhood, localAnvil]
  : [robinhoodTestnet, robinhood]) as unknown as readonly [Chain, ...Chain[]];

/** Chains the Radar can read (read-only, no wallet needed). */
export const radarChains: Chain[] = [robinhood, robinhoodTestnet, mainnet];

/**
 * Deployed contract addresses. Empty unless set by the deployer in .env.local.
 * Nothing is deployed by default; the UI reports "not deployed" when an address is missing
 * or when no bytecode exists at it.
 */
export const IDENTITY_ADDRESS: Partial<Record<number, Address>> = Object.fromEntries(
  (
    [
      [4663, process.env.NEXT_PUBLIC_IDENTITY_4663],
      [46630, process.env.NEXT_PUBLIC_IDENTITY_46630],
      [31337, process.env.NEXT_PUBLIC_IDENTITY_31337],
    ] as const
  ).filter(([, a]) => a && /^0x[0-9a-fA-F]{40}$/.test(a)),
) as Partial<Record<number, Address>>;

export const VAULT_ADDRESS: Partial<Record<number, Address>> = Object.fromEntries(
  (
    [
      [46630, process.env.NEXT_PUBLIC_VAULT_46630],
      [31337, process.env.NEXT_PUBLIC_VAULT_31337],
    ] as const
  ).filter(([, a]) => a && /^0x[0-9a-fA-F]{40}$/.test(a)),
) as Partial<Record<number, Address>>;

export function explorerTx(chain: Chain | undefined, hash: string) {
  const base = chain?.blockExplorers?.default.url;
  return base ? `${base}/tx/${hash}` : undefined;
}

export function explorerAddress(chain: Chain | undefined, address: string) {
  const base = chain?.blockExplorers?.default.url;
  return base ? `${base}/address/${address}` : undefined;
}

export function chainById(id: number): Chain | undefined {
  return [robinhood, robinhoodTestnet, localAnvil, mainnet].find((c) => c.id === id);
}

