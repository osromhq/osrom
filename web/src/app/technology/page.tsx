import type { Metadata } from "next";
import { PageHeader, Section, StatusTag } from "@/components/layout/Page";
import { ArchitectureMap } from "@/components/home/ArchitectureMap";
import type { Status } from "@/lib/site";

export const metadata: Metadata = { title: "Technology" };

const STATUS: [string, Status, string][] = [
  ["ML-KEM-512/768/1024 in the browser", "available", "Key generation, encapsulation, decapsulation. Checked against NIST ACVP vectors."],
  ["ML-DSA-44/65/87 in the browser", "available", "Key generation, signing, verification, context strings. Checked against NIST ACVP vectors."],
  ["SLH-DSA (SHA2-128s/f, SHAKE-128s/f)", "available", "Signing and verification in Verify and the Lab. Checked against NIST ACVP keyGen and sigVer vectors for all four parameter sets."],
  ["HKDF → AES-256-GCM sealing", "available", "WebCrypto, session key bound to a hash of the KEM ciphertext."],
  ["Radar exposure analysis", "available", "Nonce, code and delegation checks; public-key recovery from signed transactions."],
  ["OSROMIdentity registry", "experimental", "Contract complete and tested (unit, fuzz, invariant). Unaudited. Not deployed."],
  ["OSROMVault hybrid account", "experimental", "Lamport-keccak verified on-chain. Testnet and local only. Unaudited."],
  ["On-chain ML-DSA verification", "planned", "Research item. Existing EVM verifiers reviewed; none adopted because the expanded key is not bound to the registered key on-chain. See Research."],
  ["$OSROM token", "planned", "Template contract only. No supply, allocation or deployment has been decided."],
];

export default function TechnologyPage() {
  return (
    <>
      <PageHeader
        title="Technology"
        lede="A browser-side cryptographic engine, two Solidity contracts and a read-only network layer. No backend holds keys, and no server signs anything."
      />
      <Section title="Architecture" aside="Select a component to see what it does and how complete it is.">
        <ArchitectureMap />
      </Section>
      <Section title="Implementation status">
        <ul className="border-b border-rule">
          {STATUS.map(([t, s, d]) => (
            <li key={t} className="grid gap-2 border-t border-rule py-4 md:grid-cols-[1fr_8rem_1.3fr] md:items-baseline md:gap-6">
              <span className="text-white">{t}</span>
              <span>
                <StatusTag status={s} />
              </span>
              <span className="text-[0.95rem] text-steel">{d}</span>
            </li>
          ))}
        </ul>
      </Section>
      <Section title="Stack">
        <div className="prose-osrom">
          <h3>Frontend</h3>
          <p>
            Next.js 16 (App Router), React 19, TypeScript and Tailwind CSS 4. The homepage scene is a single <code>THREE.Points</code> object with a custom GLSL shader, rendered through React Three Fiber. Each particle carries four target positions (genesis cloud, elliptic-curve torus, lattice, logo); the shader interpolates between them from a scroll position supplied by GSAP ScrollTrigger and smoothed by Lenis.
          </p>
          <h3>Cryptography</h3>
          <p>
            <code>@noble/post-quantum</code> for ML-KEM (FIPS 203), ML-DSA (FIPS 204) and SLH-DSA (FIPS 205); <code>@noble/curves</code> for the classical baselines; <code>@noble/hashes</code> for keccak256. Operations run in a module Web Worker. Randomness is <code>crypto.getRandomValues</code>. The test suite checks ML-KEM, ML-DSA and SLH-DSA against vectors from NIST&apos;s ACVP server.
          </p>
          <h3>Blockchain</h3>
          <p>
            Solidity 0.8.28, Foundry, and OpenZeppelin Contracts 5.4 (EIP712, Nonces, SignatureChecker, ReentrancyGuard, ERC20). viem and wagmi with an injected-wallet connector only.
          </p>
          <h3>Contracts</h3>
          <table>
            <thead>
              <tr>
                <th>Contract</th>
                <th>Role</th>
                <th>Admin</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <code>OSROMIdentity</code>
                </td>
                <td>Versioned PQ key records per account; register, rotate, revoke, relayed registration via EIP-712 with nonces and deadlines.</td>
                <td>None</td>
              </tr>
              <tr>
                <td>
                  <code>OSROMVerifier</code>
                </td>
                <td>Library: Lamport one-time signature verification over keccak256.</td>
                <td>None</td>
              </tr>
              <tr>
                <td>
                  <code>OSROMVault</code>
                </td>
                <td>Hybrid ECDSA + Lamport account with per-operation key rotation, replay-protected digests and a timelocked PQ-only recovery.</td>
                <td>None</td>
              </tr>
              <tr>
                <td>
                  <code>PQAlgorithms</code>
                </td>
                <td>Immutable table of algorithm ids and public-key lengths.</td>
                <td>None</td>
              </tr>
              <tr>
                <td>
                  <code>OSROMToken</code>
                </td>
                <td>Fixed-supply ERC-20 template. Not deployed, not approved.</td>
                <td>None</td>
              </tr>
            </tbody>
          </table>
          <h3>Upgradeability</h3>
          <p>
            None of the contracts is upgradeable. A registry that someone can upgrade is a registry that someone can rewrite; immutability keeps the trust model to &ldquo;the code you can read&rdquo;. A new version would be deployed alongside, and applications would choose which to trust.
          </p>
        </div>
      </Section>
    </>
  );
}
