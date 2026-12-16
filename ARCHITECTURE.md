# Architecture

## Boundary

Everything secret lives in the browser tab. Only public keys, commitments, signatures and the user's own wallet transactions cross into the chain. There is no OSROM backend.

```
 Browser tab                                              Robinhood Chain
 ┌──────────────────────────────────────────────┐        ┌───────────────────────────┐
 │ Next.js UI ──calls──▶ Web Worker (pq.worker)  │        │ OSROMIdentity (registry)  │
 │   │                  ML-KEM / ML-DSA / SLH-DSA│        │ OSROMVault (experimental) │
 │   │                  ed25519 / secp256k1      │        │   └─ LamportKeccak lib    │
 │   ├─ WebCrypto (HKDF, AES-256-GCM)           │        └─────────────▲─────────────┘
 │   ├─ Lamport-keccak (main thread, tiny)      │                      │
 │   └─ wagmi/viem ──▶ injected wallet (ECDSA) ─┼── signed tx ─────────┘
 │        └─ viem public client ────────────────┼── eth_* reads (RPC)
 └──────────────────────────────────────────────┘
```

## Web (`web/`)

| Path | Role |
|---|---|
| `src/app/page.tsx` → `components/home/HomeExperience.tsx` | Seven-chapter scroll narrative. GSAP ScrollTrigger drives `sceneState`; Lenis smooths scrolling (disabled for reduced motion). |
| `components/home/scene/LatticeScene.tsx` | One `THREE.Points` with four position attributes (genesis cloud, elliptic-curve torus, skewed lattice, logo). A GLSL vertex shader interpolates with per-particle stagger, turbulence and a cursor field. Adaptive DPR; particle count by device. |
| `components/home/SceneLayer.tsx` | Lazy-loads the scene; static SVG fallback without WebGL. |
| `lib/crypto/ops.ts`, `pq.worker.ts`, `client.ts` | All PQ operations and benchmarks, run in a module Web Worker with a main-thread fallback. |
| `lib/crypto/lamport.ts`, `lib/vault.ts` | TypeScript mirrors of `OSROMVerifier` and `OSROMVault.operationDigest`. |
| `lib/identity.ts` | Mirror of `OSROMIdentity.bindingDigest` (EIP-712). Cross-checked against the contract before signing. |
| `lib/radar.ts` | Exposure facts (nonce, code, EIP-7702 delegation), categorical assessment, public-key recovery from signed transactions. |
| `lib/network.ts` | Live chain probes. Failures are reported verbatim, never replaced with placeholders. |
| `lib/chains.ts` | Robinhood Chain mainnet/testnet definitions, env-configured RPCs and contract addresses. |

### Routes

`/`, `/app`, `/app/radar`, `/app/cipher`, `/app/verify`, `/app/identity`, `/app/vault`, `/lab`, `/technology`, `/network`, `/research`, `/docs`, `/security`.

## Contracts (`contracts/`)

| Contract | Notes |
|---|---|
| `PQAlgorithms` | Immutable id → public-key-length table (FIPS 203/204/205). |
| `OSROMIdentity` | Per-account versioned records `{algorithm, status, registeredAt, retiredAt, commitment}`. `register`, `rotate`, `revoke`, `registerFor` (EIP-712 + nonce + deadline). Full keys and proofs in `KeyRegistered` events. No admin. |
| `OSROMVerifier` (`LamportKeccak`) | Verifies a Lamport one-time signature over a 256-bit digest against a keccak commitment of 512 leaves. |
| `OSROMVault` | ECDSA owner + Lamport signature per operation; key rotates every operation; timelocked PQ-only recovery; blocked on chain 4663; 0.1 ETH cap. |
| `OSROMToken` | ERC-20 + Permit template, fixed supply from constructor arguments. Not deployed. |

### Decisions

- **No upgradeability.** A mutable registry would add a party who can rewrite keys. New versions deploy alongside.
- **No on-chain ML-DSA.** Not implemented and not claimed. Lamport-keccak was chosen for the vault because it needs only keccak256 and its security argument is simple; its cost is measured in `forge test` gas logs.
- **Proof of possession off-chain.** Emitted for public verification; on-chain verification would require the missing ML-DSA verifier.

## Tests

| Suite | What it covers |
|---|---|
| `contracts/test/*.t.sol` | 41 tests: registry semantics, EIP-712 replay and expiry, substitution, Lamport fuzzing (valid, wrong digest, wrong key, tampered parts), vault hybrid authorisation, replay, parameter binding, recovery, mainnet block, balance cap, invariant on active records, gas measurements. |
| `web/src/lib/crypto/__tests__` | NIST ACVP vectors: ML-KEM keyGen/encaps/decaps (incl. implicit rejection), ML-DSA keyGen/sigVer; SLH-DSA keyGen/sigVer; tamper and context tests; AEAD; size table vs library; Lamport cross-vector with Solidity. |
| `web/src/lib/__tests__/radar.test.ts` | Assessment never calls an address safe, no scores; public-key recovery from a signed EIP-1559 transaction. |
| `web/e2e/anvil.e2e.ts` | Deploys to anvil; registers an ML-DSA key with a proof re-verified from logs; rotates, revokes; executes vault operations signed by the browser code; rejects wrong sender and replay. |
