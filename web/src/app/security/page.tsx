import type { Metadata } from "next";
import { PageHeader, Section, Notice } from "@/components/layout/Page";
import { REPO_URL } from "@/lib/site";

export const metadata: Metadata = { title: "Security model" };

export default function SecurityPage() {
  return (
    <>
      <PageHeader
        title="Security model"
        lede="What OSROM protects, what it does not, and what you are trusting when you use it. Read this before using Identity or Vault."
      >
        <div className="mt-10 max-w-[48rem]">
          <Notice tone="warn" title="Status: research preview">
            No component of OSROM has been independently audited. Do not describe it, or anything built on it, as quantum-proof or production-secure.
          </Notice>
        </div>
      </PageHeader>

      <Section title="What stays private">
        <ul className="prose-osrom text-silver">
          <li>Post-quantum secret keys are generated in your browser with <code>crypto.getRandomValues</code>, held in memory, and discarded when you leave the page, unless you export them yourself.</li>
          <li>There is no backend. No key, message or signature is sent anywhere except the public values you choose to put on-chain.</li>
          <li>OSROM never asks for a seed phrase or for your wallet&apos;s private key, and never stores keys in localStorage or cookies.</li>
          <li>No analytics, tracking pixels or third-party scripts are loaded.</li>
        </ul>
      </Section>

      <Section title="What is not private">
        <ul className="prose-osrom text-silver">
          <li>RPC requests, including addresses you analyse in Radar, go to the configured RPC provider, which sees your IP address. Radar may also query the network&apos;s Blockscout explorer API.</li>
          <li>Everything registered on-chain (public keys, commitments, proofs, timestamps) is public and permanent.</li>
          <li>Exported key files are plain JSON. Anyone who obtains one can use the key.</li>
        </ul>
      </Section>

      <Section title="Trust assumptions">
        <div className="prose-osrom max-w-none text-silver">
          <table>
            <thead>
              <tr>
                <th>You trust</th>
                <th>For</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>@noble/post-quantum</td>
                <td>ML-KEM, ML-DSA, SLH-DSA</td>
                <td>Widely used and self-audited by its author. Not independently audited. Our tests check ML-KEM and ML-DSA against NIST ACVP vectors. Pure JavaScript cannot guarantee constant-time execution.</td>
              </tr>
              <tr>
                <td>Your browser</td>
                <td>Randomness, WebCrypto (HKDF, AES-GCM), isolation</td>
                <td>A compromised browser or malicious extension can read keys in memory.</td>
              </tr>
              <tr>
                <td>Your wallet</td>
                <td>ECDSA signing of transactions</td>
                <td>Classical. Not quantum-resistant.</td>
              </tr>
              <tr>
                <td>The RPC endpoint</td>
                <td>Chain data shown in Radar, Network, Identity</td>
                <td>Answers are displayed as received. A dishonest RPC could misreport state.</td>
              </tr>
              <tr>
                <td>The contracts&apos; code</td>
                <td>Registry and vault rules</td>
                <td>Unaudited, but immutable, with no admin roles, so the deployed code is the whole rulebook.</td>
              </tr>
              <tr>
                <td>Whoever serves this site</td>
                <td>The JavaScript you run</td>
                <td>A malicious deployment could exfiltrate keys. Build from source if that matters to you.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="Module by module">
        <div className="prose-osrom text-silver">
          <h3>Identity</h3>
          <ul>
            <li>Registering a post-quantum key does not make your EVM account quantum-resistant. The account remains controlled by ECDSA.</li>
            <li>The proof of possession is emitted but not verified on-chain. Anyone could register someone else&apos;s public key under their own account; consumers must verify the proof off-chain.</li>
            <li>Replay protection for relayed registrations uses per-account nonces, a deadline, and an EIP-712 domain bound to chain and contract.</li>
          </ul>
          <h3>Vault</h3>
          <ul>
            <li>Lamport keys are one-time. OSROM refuses to sign twice with the same key in a session, but cannot see keys you reuse elsewhere.</li>
            <li>Lose the current key file and the vault can never execute again. There is no classical override, by design.</li>
            <li>The constructor blocks Robinhood Chain mainnet and the balance is capped at 0.1 ETH.</li>
            <li>Someone holding both the ECDSA key and the PQ key controls the vault. Someone with only the PQ key can start a recovery, which the owner can cancel within two days.</li>
          </ul>
          <h3>Radar</h3>
          <ul>
            <li>Radar reports observed facts on one network. It never states that an address is safe; absence of exposure on one chain is weak evidence.</li>
          </ul>
        </div>
      </Section>

      <Section title="Web application hardening">
        <ul className="prose-osrom text-silver">
          <li>
            Content Security Policy: <code>default-src &apos;self&apos;</code>, <code>object-src &apos;none&apos;</code>, <code>frame-ancestors &apos;none&apos;</code>, <code>base-uri &apos;self&apos;</code>, <code>form-action &apos;self&apos;</code>, and <code>connect-src</code> limited to the configured RPC and explorer origins.
          </li>
          <li>
            Trade-off: <code>script-src</code> allows <code>&apos;unsafe-inline&apos;</code> because Next.js streams inline bootstrap scripts, and nonces would force dynamic rendering of every page. React escapes all rendered text, and the code never uses <code>dangerouslySetInnerHTML</code> or <code>eval</code>.
          </li>
          <li>Also set: <code>X-Content-Type-Options: nosniff</code>, <code>Referrer-Policy: strict-origin-when-cross-origin</code>, <code>Permissions-Policy</code> disabling camera, microphone and geolocation.</li>
          <li>All user input (addresses, hex, JSON files) is parsed and validated before use, and errors say what was wrong.</li>
        </ul>
      </Section>

      <Section id="disclosure" title="Reporting a vulnerability">
        <div className="prose-osrom text-silver">
          {REPO_URL ? (
            <p>
              Report privately through the repository&apos;s security advisories at <a href={`${REPO_URL}/security/advisories/new`}>{REPO_URL}</a>. Please do not open public issues for vulnerabilities.
            </p>
          ) : (
            <p>
              The project has not yet published a public repository or a security contact. Until it does, report issues privately to the maintainers, and do not disclose them publicly.
            </p>
          )}
        </div>
      </Section>
    </>
  );
}
