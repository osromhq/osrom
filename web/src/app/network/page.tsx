import type { Metadata } from "next";
import { PageHeader, Section } from "@/components/layout/Page";
import { NetworkStatus } from "@/components/network/NetworkStatus";
import { IDENTITY_ADDRESS, VAULT_ADDRESS } from "@/lib/chains";
import { CopyValue } from "@/components/app/CopyValue";

export const metadata: Metadata = { title: "Network" };

const CONFIG = [
  ["Network", "Robinhood Chain", "Robinhood Chain Testnet"],
  ["Chain ID", "4663 (0x1237)", "46630 (0xb626)"],
  ["Default RPC", "https://rpc.mainnet.chain.robinhood.com", "https://rpc.testnet.chain.robinhood.com"],
  ["Explorer", "https://robinhoodchain.blockscout.com", "https://explorer.testnet.chain.robinhood.com"],
  ["Gas token", "ETH", "ETH (testnet)"],
  ["Stack", "Arbitrum Orbit L2", "Arbitrum Orbit L2"],
];

export default function NetworkPage() {
  const deployments = [
    ["OSROMIdentity", IDENTITY_ADDRESS[4663], IDENTITY_ADDRESS[46630]],
    ["OSROMVault", undefined, VAULT_ADDRESS[46630]],
  ] as const;
  return (
    <>
      <PageHeader
        title="Network"
        lede="OSROM targets Robinhood Chain. Everything on this page is read live from public RPC endpoints by your browser. Nothing is cached, estimated or filled in."
      />
      <Section title="Live status" aside="Polled every 20 seconds while this tab is visible.">
        <NetworkStatus />
      </Section>
      <Section
        title="Configuration"
        aside={
          <>
            Verified on 10 December 2026 against viem&apos;s chain definitions and Robinhood&apos;s public documentation. The public RPCs are rate-limited; Robinhood recommends a provider for production. Override them with <code className="data">NEXT_PUBLIC_RPC_4663</code> and <code className="data">NEXT_PUBLIC_RPC_46630</code>.
          </>
        }
      >
        <div className="prose-osrom max-w-none">
          <table>
            <thead>
              <tr>
                <th></th>
                <th>Mainnet</th>
                <th>Testnet</th>
              </tr>
            </thead>
            <tbody>
              {CONFIG.map(([k, a, b]) => (
                <tr key={k}>
                  <td className="text-steel">{k}</td>
                  <td className="data break-all">{a.startsWith("https://") ? <CopyValue value={a} /> : a}</td>
                  <td className="data break-all">{b.startsWith("https://") ? <CopyValue value={b} /> : b}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
      <Section title="Contract deployments" aside="Addresses appear only once a deployer configures them. The live panel above confirms that bytecode actually exists at each one.">
        <div className="prose-osrom max-w-none">
          <table>
            <thead>
              <tr>
                <th>Contract</th>
                <th>Mainnet (4663)</th>
                <th>Testnet (46630)</th>
              </tr>
            </thead>
            <tbody>
              {deployments.map(([name, m, t]) => (
                <tr key={name}>
                  <td>{name}</td>
                  <td className="data">{name === "OSROMVault" ? "Disabled by design" : m ?? "Not deployed"}</td>
                  <td className="data">{t ?? "Not deployed"}</td>
                </tr>
              ))}
              <tr>
                <td>OSROMToken</td>
                <td className="data">Not deployed</td>
                <td className="data">Not deployed</td>
              </tr>
            </tbody>
          </table>
          <p className="mt-4 text-steel">
            Mainnet deployment requires explicit authorisation from the project owner. The deploy script refuses chain 4663 unless <code>OSROM_CONFIRM_MAINNET</code> is set, and OSROMVault&apos;s constructor reverts there unconditionally.
          </p>
        </div>
      </Section>
    </>
  );
}
