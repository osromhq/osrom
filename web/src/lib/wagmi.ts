import { createConfig, http } from "wagmi";
import { injected } from "wagmi/connectors";
import { supportedChains } from "./chains";

/**
 * Wallet connection uses injected EIP-1193 providers (browser extension wallets) only.
 * No third-party relay, no project id, no analytics.
 */
export const wagmiConfig = createConfig({
  chains: supportedChains,
  connectors: [injected({ shimDisconnect: true })],
  transports: Object.fromEntries(supportedChains.map((c) => [c.id, http(undefined, { timeout: 12_000, retryCount: 1 })])),
  ssr: true,
});

declare module "wagmi" {
  interface Register {
    config: typeof wagmiConfig;
  }
}
