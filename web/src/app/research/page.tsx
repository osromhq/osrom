import type { Metadata } from "next";
import { PageHeader, Section } from "@/components/layout/Page";

export const metadata: Metadata = { title: "Research" };

export default function ResearchPage() {
  return (
    <>
      <PageHeader
        title="Research notes"
        lede="What a quantum adversary changes for blockchains, what it does not, and what post-quantum authorisation costs on an EVM chain today. Measurements here come from this repository's test suite; everything else is cited."
      />

      <Section title="The threat, precisely" aside="Two algorithms matter. One is devastating, the other is not.">
        <div className="prose-osrom text-silver">
          <p>
            <strong className="font-normal text-white">Shor&apos;s algorithm</strong> solves integer factoring and discrete logarithms, including the elliptic-curve discrete logarithm behind ECDSA over secp256k1, in polynomial time. A cryptographically relevant quantum computer running it would turn a public key into its private key. RSA, Diffie-Hellman, X25519, Ed25519 and secp256k1 all fall to it.
          </p>
          <p>
            <strong className="font-normal text-white">Grover&apos;s algorithm</strong> speeds up brute-force search quadratically. Against a 256-bit hash such as keccak256 or a 256-bit symmetric key, it leaves roughly 128 bits of security, and it parallelises poorly. Hashes and AES-256 remain sound.
          </p>
          <p>
            No machine capable of running Shor&apos;s algorithm at this scale exists. Published resource estimates vary by orders of magnitude and keep falling. Roetteler, Naehrig, Svore and Lauter (2017) estimated about 2,330 logical qubits for a 256-bit elliptic-curve discrete logarithm. Gidney (2025) estimated that RSA-2048 could be factored with fewer than one million noisy qubits in under a week. OSROM makes no prediction of dates.
          </p>
        </div>
      </Section>

      <Section title="What is exposed on an EVM chain" aside="The address hides the key. The first signature reveals it.">
        <div className="prose-osrom text-silver">
          <p>
            An Ethereum-style address is the last 20 bytes of <code>keccak256(publicKey)</code>. Until an account signs something, only that hash is public, and Grover does not make inverting it practical. Every transaction signature lets anyone recover the full public key. Because EVM chains share address derivation, a signature on any one chain exposes the key everywhere.
          </p>
          <ul>
            <li>Exposed: every EOA that has ever sent a transaction or produced an off-chain signature (permits, logins, typed data).</li>
            <li>Not directly exposed: contracts, which have no key. Their controllers, though, are usually EOAs.</li>
            <li>Harvest now, decrypt later: data encrypted today under classical key exchange can be stored and decrypted once a quantum computer exists. This affects confidentiality now, not in the future, and is the reason to adopt ML-KEM first.</li>
          </ul>
          <p>Radar reports which of these applies to an address, with its confidence, and never assigns a score.</p>
        </div>
      </Section>

      <Section title="Post-quantum signatures on-chain" aside="The cost is bytes first, computation second.">
        <div className="prose-osrom text-silver">
          <p>
            ML-DSA-44 has a 1,312-byte public key and a 2,420-byte signature: 3,732 bytes per verification, against 65 bytes for an ECDSA signature whose key is recovered for free by <code>ecrecover</code>. At the Ethereum calldata price of 16 gas per non-zero byte, that is up to 59,712 gas before any computation. Rollups such as Robinhood Chain price calldata differently (an L2 execution component plus an L1 data component), so the real cost depends on the network&apos;s fee parameters at the time.
          </p>
          <p>
            Verifying ML-DSA in the EVM requires polynomial arithmetic (number-theoretic transforms over a 23-bit prime) and SHAKE hashing, which the EVM has no precompile for. Public research verifiers exist: ZKNOX&apos;s ETHDILITHIUM reports about 8.1 million gas for a NIST-compliant ML-DSA-44 verification on its main branch, and Fireblocks has reported 1.23 million gas for a research verifier. Both are self-reported and neither is audited. Draft EIPs 8051 and 8355 propose precompiles; none is scheduled.
          </p>
          <p>
            We reviewed ETHDILITHIUM (December 2026) as a candidate for checking OSROMIdentity proofs on-chain and did not adopt it. It verifies against a pre-expanded public key (the matrix Â, t1 in NTT form and tr) that is computed off-chain and stored separately. Nothing on-chain proves that the expanded key comes from the registered 1,312-byte key, and without that link anyone could construct an expanded key that accepts a forged proof for someone else&apos;s public key. Recomputing Â on-chain needs SHAKE128 rejection sampling, which that library does not implement. OSROM does not claim on-chain ML-DSA verification; proofs remain verifiable by anyone off-chain from the registry&apos;s events.
          </p>
          <h3>What we did measure: Lamport over keccak256</h3>
          <p>
            Hash-based one-time signatures need nothing but <code>keccak256</code>, which the EVM prices cheaply. OSROMVerifier checks a Lamport signature over a 256-bit digest. From the Foundry test suite (Solidity 0.8.28, optimiser at 10,000 runs, Cancun):
          </p>
          <table>
            <thead>
              <tr>
                <th>Operation</th>
                <th>Execution gas</th>
                <th>Payload</th>
              </tr>
            </thead>
            <tbody className="data">
              <tr>
                <td>Lamport verification (library call via harness)</td>
                <td>314,412</td>
                <td>16,384 B signature, 32 B root</td>
              </tr>
              <tr>
                <td>OSROMVault.execute (verify, rotate, call)</td>
                <td>372,558</td>
                <td>16,384 B signature + call data</td>
              </tr>
              <tr>
                <td>OSROMIdentity.register, ML-DSA-65 key</td>
                <td>116,790</td>
                <td>1,952 B key emitted in an event</td>
              </tr>
            </tbody>
          </table>
          <p>
            Execution gas excludes the intrinsic calldata cost. The trade-off is severe: each Lamport key signs once, so the account must rotate on every operation and the user must safely store a chain of 16 KiB secrets. Winternitz or Merkle-tree (XMSS-style) constructions shrink signatures and allow many signatures per key, at the cost of more hashing and state management. These are the natural next experiments.
          </p>
        </div>
      </Section>

      <Section title="Account designs" aside="Where post-quantum authorisation can live.">
        <div className="prose-osrom text-silver">
          <h3>Hybrid authorisation (implemented, experimental)</h3>
          <p>
            OSROMVault requires the ECDSA owner to send the transaction and a valid PQ signature over the same operation. Breaking either scheme alone is not enough to move funds. A PQ-only recovery path, delayed by two days and cancellable by the owner, covers an ECDSA key that is lost or exposed.
          </p>
          <h3>Account abstraction</h3>
          <p>
            With ERC-4337, a smart account&apos;s <code>validateUserOp</code> can run any verification logic, including a PQ verifier, so the account does not depend on ECDSA at all. The bundler still submits the transaction with its own ECDSA key, but it cannot forge the user&apos;s operation. The limit is the verification gas budget and calldata size. EIP-7702 lets an existing EOA delegate to such code, but the original ECDSA key keeps full authority over the account, so it does not remove exposure on its own.
          </p>
          <h3>Registries and migration</h3>
          <p>
            Publishing a PQ public key in advance (OSROMIdentity) does not protect an account today. It creates a record, made before any quantum adversary existed, that a future migration could honour, for example a protocol-level rule that lets an exposed account move assets only with a signature from its pre-registered PQ key. Whether any chain adopts such a rule is outside OSROM&apos;s control.
          </p>
        </div>
      </Section>

      <Section title="Open questions">
        <ul className="prose-osrom text-silver">
          <li>Measured gas for ML-DSA-44 verification in the EVM, and for a Falcon or SLH-DSA alternative, on Robinhood Chain&apos;s actual fee model.</li>
          <li>Winternitz (WOTS+) one-time signatures with keccak256, to cut the 16 KiB signature by roughly an order of magnitude.</li>
          <li>Stateful many-time hash-based signatures (XMSS/LMS) for accounts, and safe client-side state handling.</li>
          <li>Proofs of possession verified on-chain, or by a succinct proof, rather than only off-chain.</li>
          <li>Independent audit of the browser library choice and of every contract in this repository.</li>
        </ul>
      </Section>

      <Section title="References">
        <ul className="prose-osrom text-[0.95rem] text-silver">
          <li>NIST FIPS 203, Module-Lattice-Based Key-Encapsulation Mechanism Standard (August 2024).</li>
          <li>NIST FIPS 204, Module-Lattice-Based Digital Signature Standard (August 2024).</li>
          <li>NIST FIPS 205, Stateless Hash-Based Digital Signature Standard (August 2024).</li>
          <li>P. W. Shor, Polynomial-Time Algorithms for Prime Factorization and Discrete Logarithms on a Quantum Computer (1994).</li>
          <li>L. K. Grover, A fast quantum mechanical algorithm for database search (1996).</li>
          <li>M. Roetteler, M. Naehrig, K. Svore, K. Lauter, Quantum resource estimates for computing elliptic curve discrete logarithms (ASIACRYPT 2017).</li>
          <li>C. Gidney, How to factor 2048 bit RSA integers with less than a million noisy qubits (2025).</li>
          <li>L. Lamport, Constructing Digital Signatures from a One Way Function (SRI CSL-98, 1979).</li>
          <li>ERC-4337 Account Abstraction; EIP-7702 Set Code for EOAs; EIP-712 Typed structured data hashing.</li>
        </ul>
      </Section>
    </>
  );
}
