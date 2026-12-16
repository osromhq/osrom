# Security model

OSROM is a research preview. **No component has been independently audited.** Do not describe OSROM, or anything built on it, as quantum-proof, unhackable, audited or production-secure.

## What is protected

- Post-quantum secret keys are generated in the browser with `crypto.getRandomValues`, held in memory, and discarded on navigation unless the user exports them.
- No backend. No key material is transmitted anywhere. Only public values the user explicitly submits go on-chain.
- OSROM never requests seed phrases or wallet private keys, and never stores keys in `localStorage` or cookies.
- No analytics or third-party scripts.

## What is not protected

- **The user's EVM account.** It is controlled by ECDSA over secp256k1, which Shor's algorithm breaks. Registering a PQ key in OSROMIdentity does not change that.
- **RPC privacy.** Addresses analysed in Radar, and all chain reads, go to the configured RPC provider (and, for Radar's history lookup, the Blockscout explorer API), which sees the user's IP address.
- **Exported key files.** They are plain JSON.

## Trust assumptions

| Component | Trusted for | Notes |
|---|---|---|
| `@noble/post-quantum` 0.8 | ML-KEM, ML-DSA, SLH-DSA | Self-audited by its author at 0.6.1, not independently audited. ML-KEM, ML-DSA and SLH-DSA are checked against NIST ACVP vectors in `web/src/lib/crypto/__tests__`. JavaScript gives no constant-time guarantees. |
| `@noble/curves`, `@noble/hashes` | Classical baselines, keccak256 | Independently audited libraries. |
| Browser | CSPRNG, WebCrypto HKDF and AES-GCM, memory isolation | A malicious extension can read page memory. |
| Wallet | ECDSA transaction signing | Classical. |
| RPC endpoint | Every chain fact displayed | Shown as received. |
| Contracts | Registry and vault rules | Immutable, no admin, no proxy. Unaudited. |
| Site operator | The JavaScript served | Build from source if this matters. |

## Contracts

### OSROMIdentity
- Account ownership is proven classically (transaction sender, or EIP-712 signature via `SignatureChecker`).
- Proof of possession of the PQ key is **emitted, not verified on-chain**. Anyone can register someone else's PQ public key under their own address. Consumers must verify `possessionProof` off-chain against `bindingDigest`.
- Relayed registration (`registerFor`) is replay-protected by per-account nonces (OZ `Nonces`), a deadline, and an EIP-712 domain bound to chain id and contract address.
- Public-key lengths are validated against a fixed table per algorithm. Proofs are capped at 49,856 bytes.
- Invariant tested: at most one Active record per account, always the one `activeVersion` points to.

### OSROMVault (experimental)
- Hybrid: `msg.sender == owner` (ECDSA) **and** a Lamport-keccak one-time signature verified in-contract.
- The digest binds chain id, vault address, nonce, target, value, calldata hash and the next key root. State (root, nonce) is updated before the external call. `nonReentrant` is applied. A valid PQ signature always spends the key, even if the call fails (outcome reported in `Executed.success`), so a published signature is never left usable.
- One-time keys: the contract refuses to reuse the current root as the next root. The client refuses to sign twice with one key in a session, but cannot detect reuse elsewhere. **Signing two different digests with one Lamport key enables forgery.**
- PQ-only recovery after a two-day delay, cancellable by the ECDSA owner. Both keys compromised means total loss of control. A stolen PQ key alone can permanently block `execute` (AUDIT-PREP.md A-2, open).
- Loss of the current key file means the vault can never execute again. No classical override exists, by design.
- The constructor reverts on chain id 4663, and the balance is capped at 0.1 ETH.

### OSROMToken
- Template only. Not deployed. No owner, mint, pause, blocklist or fees.

## Web application hardening

- CSP via `next.config.ts`: `default-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'self'`, `connect-src` restricted to the configured RPC and explorer origins, `worker-src 'self' blob:`.
- **Trade-off:** `script-src` includes `'unsafe-inline'`. Next.js streams inline bootstrap scripts, and a nonce-based CSP would force dynamic rendering of every page. Mitigations: React escaping everywhere, no `dangerouslySetInnerHTML`, no `eval` in production, no third-party scripts.
- `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, a restrictive `Permissions-Policy`.
- All external input (addresses, hex, JSON files, RPC responses) is validated before use.

## Reporting a vulnerability

The project has not yet published a public repository or a security contact. Once a repository exists, use its private security advisories. Do not disclose vulnerabilities publicly before a fix.
