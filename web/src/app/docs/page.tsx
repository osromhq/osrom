import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, Section } from "@/components/layout/Page";

export const metadata: Metadata = { title: "Documentation" };

const Code = ({ children }: { children: string }) => (
  <pre>
    <code>{children.trim()}</code>
  </pre>
);

const DOC_SECTIONS = [
  ["#setup", "Setup"],
  ["#test", "Tests"],
  ["#local", "Local chain"],
  ["#testnet", "Testnet deployment"],
  ["#env", "Environment"],
  ["#integrate", "Integrating"],
  ["#formats", "File formats"],
] as const;

export default function DocsPage() {
  return (
    <>
      <PageHeader title="Documentation" lede="Run OSROM locally, test it, deploy the contracts to a test network, and read the registry from your own application." />

      <nav aria-label="On this page" className="wrap pb-6 2xl:hidden">
        <ul className="flex flex-wrap gap-x-6 gap-y-2 text-[0.95rem] text-steel">
          {DOC_SECTIONS.map(([h, l]) => (
            <li key={h}>
              <a className="hover:text-white" href={h}>
                {l}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="relative 2xl:[&>section]:pr-[calc(var(--gutter)+15rem)]">
      <aside aria-label="On this page" className="absolute inset-y-0 hidden w-52 2xl:block" style={{ right: "max(var(--gutter), calc((100vw - 1680px) / 2 + var(--gutter)))" }}>
        <nav className="sticky top-28 border-l border-rule pl-5 pt-14">
          <p className="mb-4 text-label uppercase tracking-[0.18em] text-steel">On this page</p>
          <ul className="space-y-2.5 text-[0.95rem] text-silver">
            {DOC_SECTIONS.map(([h, l]) => (
              <li key={h}>
                <a className="hover:text-white" href={h}>
                  {l}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </aside>
      <Section id="setup" title="Setup" aside="Node.js 20.19 or later. Foundry for the contracts.">
        <div className="prose-osrom text-silver">
          <p>The repository has two parts: <code>web/</code> (Next.js) and <code>contracts/</code> (Foundry).</p>
          <Code>{`
cd web
npm install
npm run dev          # http://localhost:3000
          `}</Code>
          <p>Install Foundry from getfoundry.sh, then:</p>
          <Code>{`
cd contracts
forge build
          `}</Code>
        </div>
      </Section>

      <Section id="test" title="Tests">
        <div className="prose-osrom text-silver">
          <Code>{`
cd contracts && forge test -vv        # unit, fuzz and invariant tests
cd web && npm test                    # NIST ACVP vectors, round trips, radar logic
cd web && npm run lint && npm run typecheck
cd web && npm run e2e:anvil           # deploys to a local anvil node and exercises both contracts
          `}</Code>
          <p>
            The web suite checks ML-KEM key generation, encapsulation and decapsulation, ML-DSA key generation and signature verification against a subset of the official vectors from NIST&apos;s ACVP server, stored in <code>src/lib/crypto/__tests__/acvp-vectors.json</code>. It also checks the Lamport implementation against a root computed by the Solidity tests, so the browser and the contract are known to agree.
          </p>
        </div>
      </Section>

      <Section id="local" title="Local chain" aside="The safest place to try Identity and Vault.">
        <div className="prose-osrom text-silver">
          <Code>{`
anvil                                                   # terminal 1
cd contracts
forge script script/Deploy.s.sol --rpc-url http://127.0.0.1:8545 \\
  --broadcast --private-key <one of anvil's printed test keys>
          `}</Code>
          <p>
            Put the printed address in <code>web/.env.local</code> as <code>NEXT_PUBLIC_IDENTITY_31337</code>, set <code>NEXT_PUBLIC_ENABLE_LOCAL_CHAIN=true</code>, restart <code>npm run dev</code>, and add the Anvil network (chain id 31337, RPC http://127.0.0.1:8545) to your wallet.
          </p>
          <p>
            To deploy a vault as well, generate a one-time key on the <Link href="/app/vault">Vault</Link> page, save the key file, and pass its root:
          </p>
          <Code>{`
VAULT_OWNER=0xYourAddress VAULT_PQ_ROOT=0x<root> \\
  forge script script/Deploy.s.sol --rpc-url http://127.0.0.1:8545 --broadcast --private-key <key>
          `}</Code>
        </div>
      </Section>

      <Section id="testnet" title="Testnet deployment" aside="Robinhood Chain testnet, chain id 46630.">
        <div className="prose-osrom text-silver">
          <p>Fund a deployer address with testnet ETH from a Robinhood Chain faucet, import it into a Foundry keystore, then:</p>
          <Code>{`
cast wallet import osrom-deployer --interactive
forge script script/Deploy.s.sol --rpc-url robinhood_testnet --broadcast --account osrom-deployer
          `}</Code>
          <p>
            Set <code>NEXT_PUBLIC_IDENTITY_46630</code> (and <code>NEXT_PUBLIC_VAULT_46630</code>) to the printed addresses. The Network page will confirm the bytecode is there.
          </p>
          <p>
            Mainnet (4663): the script refuses unless <code>OSROM_CONFIRM_MAINNET=deploy-identity-to-4663</code> is set, and that should only happen after an audit and an explicit decision by the project owner. The vault cannot be deployed to mainnet.
          </p>
        </div>
      </Section>

      <Section id="env" title="Environment variables" aside="All are public (NEXT_PUBLIC_). Never put a private key in the web app's environment.">
        <div className="prose-osrom max-w-none text-silver">
          <table>
            <thead>
              <tr>
                <th>Variable</th>
                <th>Purpose</th>
              </tr>
            </thead>
            <tbody>
              {[
                ["NEXT_PUBLIC_RPC_4663", "RPC URL for Robinhood Chain mainnet. Defaults to the public endpoint."],
                ["NEXT_PUBLIC_RPC_46630", "RPC URL for the testnet. Defaults to the public endpoint."],
                ["NEXT_PUBLIC_IDENTITY_4663 / _46630 / _31337", "OSROMIdentity address per chain. Unset means not deployed."],
                ["NEXT_PUBLIC_VAULT_46630 / _31337", "OSROMVault address per chain."],
                ["NEXT_PUBLIC_ENABLE_LOCAL_CHAIN", "true to offer the local Anvil chain (31337) in the wallet switcher."],
                ["NEXT_PUBLIC_REPO_URL", "Source repository link shown in the footer."],
              ].map(([k, v]) => (
                <tr key={k}>
                  <td>
                    <code>{k}</code>
                  </td>
                  <td>{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section id="integrate" title="Integrating with the registry">
        <div className="prose-osrom text-silver">
          <p>Read an account&apos;s active key and check a key you were given against it:</p>
          <Code>{`
import { createPublicClient, http, keccak256 } from "viem";
import { robinhoodTestnet } from "viem/chains";
import { osromIdentityAbi } from "./OSROMIdentity"; // web/src/lib/abi

const client = createPublicClient({ chain: robinhoodTestnet, transport: http() });

const [version, record] = await client.readContract({
  address: IDENTITY, abi: osromIdentityAbi, functionName: "activeKey", args: [account],
});
// record: { algorithm, status, registeredAt, retiredAt, commitment }

const ok = await client.readContract({
  address: IDENTITY, abi: osromIdentityAbi, functionName: "isActiveKey", args: [account, publicKey],
});
          `}</Code>
          <p>
            To verify the proof of possession, fetch the <code>KeyRegistered</code> event for that version, recompute <code>bindingDigest(account, algorithm, commitment, version)</code> and verify <code>possessionProof</code> over the 32 digest bytes with the registered algorithm. Algorithm identifiers are listed in <code>contracts/src/PQAlgorithms.sol</code>: 0x0001 to 0x0003 for ML-DSA-44/65/87, 0x0010 to 0x001b for SLH-DSA, 0x0020 to 0x0022 for ML-KEM.
          </p>
          <p>Remember the registry&apos;s limits: possession proofs are not checked on-chain, and the account remains ECDSA-controlled.</p>
        </div>
      </Section>

      <Section id="formats" title="File formats">
        <div className="prose-osrom text-silver">
          <p>Signature bundle (Verify):</p>
          <Code>{`{ "algorithm": "ML-DSA-65", "publicKey": "<hex>", "message": "<utf-8>", "context": "<utf-8>", "signature": "<hex>" }`}</Code>
          <p>Key pair (Verify, Identity). Contains the secret key in plain text:</p>
          <Code>{`{ "algorithm": "ML-DSA-65", "publicKey": "<hex>", "secretKey": "<hex>" }`}</Code>
          <p>Vault one-time key. Contains 512 secrets in plain text. The root is checked on import:</p>
          <Code>{`{ "kind": "osrom-lamport-keccak-v1", "root": "0x…", "secrets": ["0x…", … 512 entries] }`}</Code>
        </div>
      </Section>
      </div>
    </>
  );
}
