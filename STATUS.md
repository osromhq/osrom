# Implementation status report

Date: 2026-12-10. Labels: **Available** = implemented and tested. **Experimental** = implemented and tested, unaudited, not for value. **Planned** = not implemented.

## Modules

| Module | Status | Notes |
|---|---|---|
| Cinematic homepage (7 chapters) | Available | WebGL particle morph (cloud → torus → lattice → logo), GSAP + Lenis, loader driven by real readiness, opt-in synthesised sound, reduced-motion mode, SVG fallback without WebGL, adaptive DPR. |
| Radar | Available | Nonce, code and EIP-7702 checks on Robinhood mainnet, testnet and Ethereum; public-key recovery from a signed tx (explorer lookup or pasted hash). No scores. |
| Cipher (ML-KEM-512/768/1024) | Available | KeyGen, encaps, decaps, tamper demo (implicit rejection), timings, sizes, import of an external key, HKDF → AES-256-GCM sealing. |
| Verify (ML-DSA-44/65/87, SLH-DSA-SHA2-128s/f) | Available | KeyGen, sign with context, verify arbitrary input, import/export of keys and signature bundles. |
| Lab | Available | Benchmarks in a Web Worker (PQ and classical), JSON/CSV export, size chart, interactive 2-D lattice / Babai rounding illustration. |
| Network | Available | Live chain id, block, latency, gas price, contract bytecode check, registry events. Reports unreachable RPCs as unreachable. |
| Identity | Experimental | Register / rotate / revoke with an ML-DSA or SLH-DSA proof of possession over an EIP-712 binding digest, cross-checked with the contract. Usable only where a deployment is configured. |
| Vault | Experimental | Hybrid ECDSA + on-chain Lamport-keccak; key files; local signing always works; execution needs a configured testnet or local deployment. |
| On-chain ML-DSA verification | Planned | Existing EVM verifiers reviewed (ZKNOX ETHDILITHIUM, 2026-12-11) and not adopted: the expanded key is not bound to the registered key on-chain. See AUDIT-PREP.md A-4 and /research. |
| $OSROM token | Planned | Template contract only. No supply, allocation, utility or deployment decided. |

## Verification performed

| Check | Result |
|---|---|
| `forge test` (contracts) | 41/41 passing: unit, fuzz (512 runs each), invariant (128 runs × depth 64) |
| `npm test` (web) | 169/169 passing, including NIST ACVP vectors for ML-KEM keyGen/encaps/decaps, ML-DSA keyGen/sigVer and SLH-DSA keyGen/sigVer |
| `npm run e2e:anvil` | 2/2 passing: real deployments on anvil driven by the browser code paths |
| `npm run typecheck`, `npm run lint` | Clean |
| `npm run build` | Passing; all 15 routes prerendered as static |
| Browser flows (Playwright, production build) | 20/20: every route, Cipher encaps/decaps/tamper/AES-GCM, Verify valid/tampered, Lab benchmark, Vault one-time refusal, Radar validation, menu keyboard; no console errors |
| Browser rendering | Homepage chapters screenshotted in headless Chromium (Direct3D 11 / ANGLE) at 1440×900 |

Measured gas (Foundry, execution only, excluding calldata): Lamport verify 314,412; vault execute 372,558; register an ML-DSA-65 key 116,790.

## Known limitations

- **Audit package ready, audit not done.** AUDIT-PREP.md lists scope, invariants and the authors' own findings (A-1 fixed; A-2 open design question).
- **Unaudited.** Contracts, app, and the choice of `@noble/post-quantum` (self-audited, not independently audited).
- **No public deployment.** Identity and Vault work on chains you configure. Nothing is deployed to Robinhood Chain.
- **Live RPC not verified from the build machine.** On the development network, DNS for `*.chain.robinhood.com` resolved to an ISP block page (certificate for `*.ioh.co.id`). The network values come from viem's definitions and public documentation; the UI reports such failures as "unreachable". Use a provider RPC or different DNS to see live data.
- **Blockscout lookups** (Radar's history) may be blocked by the explorer's bot protection or CORS; Radar then asks for a pasted transaction hash.
- **Proof of possession is not verified on-chain.**
- **Lamport keys are one-time**; key loss locks the vault.
- **CSP** allows `'unsafe-inline'` scripts (static rendering trade-off; see SECURITY.md).
- **Timing** in JavaScript is not constant-time; browser timers may be coarsened, so benchmark numbers are indicative.
- Manual testing of real wallet flows (MetaMask etc.) against a deployed contract was not performed in this environment; the equivalent contract calls are covered by the anvil e2e test.

## Assumptions made

- Robinhood Chain mainnet 4663 and testnet 46630 with the RPCs and explorers listed in README.
- Injected wallets only, to avoid third-party relays and project ids.
- Contracts are immutable; new versions deploy alongside.
- The reference sites were used for category (QYBER) and presentation quality (Quantum Stretch) only; no content, assets or code were copied.
