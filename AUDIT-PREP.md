# Audit preparation

This document is for an independent security firm. **OSROM has not been audited.** Nothing in this file is an audit result. It records what the authors know, so auditors can spend their time on what the authors do not.

## Before engaging an auditor

- [ ] Put the repository under version control and **freeze a commit hash** for the audit.
- [ ] Decide which contracts are in scope (see below). Recommended for a first engagement: OSROMIdentity, OSROMVerifier, OSROMVault, PQAlgorithms.
- [ ] Decide the deployment target (Robinhood Chain testnet 46630 or mainnet 4663) and confirm its EVM version (contracts compile for Cancun).
- [ ] Resolve or accept finding A-2 below; it is a design question for the owner, not a code bug.
- [ ] Name a security contact and a disclosure process (SECURITY.md currently has none).

## Scope

| File | Non-comment lines | Notes |
|---|---|---|
| `contracts/src/OSROMIdentity.sol` | 141 | Registry, EIP-712 relayed registration, nonces |
| `contracts/src/OSROMVault.sol` | ~118 | Hybrid ECDSA + Lamport account; blocked on 4663 |
| `contracts/src/OSROMVerifier.sol` | 25 | `LamportKeccak.verify` |
| `contracts/src/PQAlgorithms.sol` | 37 | Algorithm ids, key lengths |
| `contracts/src/OSROMToken.sol` | 12 | ERC-20 template; optional, not deployed |

Out of scope: the web application (but see "Client-side" below), OpenZeppelin v5.4.0, forge-std, and the vendored research copies in `contracts/lib/zknox-*` and `contracts/lib/sstore2`. Those are not imported by any file in `src/`.

Compiler: solc 0.8.28, optimizer 10,000 runs, `evm_version = cancun`. No proxies, no admin roles, no upgradeability.

## How to run

```bash
cd contracts && forge build && forge test -vv          # 41 tests: unit, fuzz (512 runs), invariant (128 x 64)
cd ../web && npm install && npm test && npm run e2e:anvil
```

`npm run e2e:anvil` deploys the contracts to a local anvil node and drives them through the same TypeScript the browser uses: digest construction, Lamport signing and ML-DSA proofs.

## Intended invariants

**OSROMIdentity**
1. For every account, at most one record has status Active, and it is the one `activeVersion` points to. Fuzzed in `OSROMIdentity.invariant.t.sol`.
2. Records are append-only: versions increase by one, and a retired record is never reactivated.
3. Only the account (directly, or through a valid EIP-712 signature with an unused nonce and an unexpired deadline) can change its own records.
4. The stored commitment equals `keccak256(publicKey)` of the key emitted in `KeyRegistered`.
5. `bindingDigest` is unique per (chain, contract, account, algorithm, commitment, version).

**OSROMVault**
1. `execute` requires both `msg.sender == owner` and a valid Lamport signature under the current `pqRoot`.
2. Every accepted PQ signature changes `pqRoot` to a different non-zero value and increments `nonce`. This happens before any external call, and it holds whether or not the call succeeds.
3. A signed digest commits to chain id, vault address, nonce, target, value, calldata hash and next root (or, for recovery, new owner and next root).
4. Ownership changes only through `finalizeRecovery`, after `RECOVERY_DELAY`, following a PQ-authorised `startRecovery` that the owner did not cancel.
5. The constructor reverts on chain id 4663.

**LamportKeccak**
1. `verify(d, root, revealed, complement)` returns true only if, for each bit i of d (most significant first), `keccak256(revealed[i])` is the leaf at 2i+bit, and `complement[i]` is the other leaf, and `keccak256(abi.encodePacked(all 512 leaves)) == root`.

## Known issues and design questions (from the authors' own review)

**A-1 (fixed 2026-12-11). A reverted execute leaked a one-time signature without spending the key.**
`execute` used to revert the whole transaction when the target call failed. The Lamport signature was then public in a failed transaction while `pqRoot` was unchanged. If the owner then signed a *different* digest with the same key, two signatures from one key would be public, which allows forging a `startRecovery` signature (that path needs no ECDSA). Fix: a valid signature now always spends the key, and the call's outcome is returned and emitted as `success`. Test: `test_execute_failedCallStillConsumesKey`. **Residual:** a transaction can still revert *before* `_consumePqKey` completes (wrong sender, out of gas, invalid signature) with a valid signature in its calldata. The client warns the user to re-submit only the identical operation. Auditors should consider whether the contract can do more here.

**A-2 (open, design). If the PQ secret is stolen on its own, a thief can permanently disable `execute`.**
A thief holding only the current PQ secret can call `startRecovery`, which rotates `pqRoot` to a root the thief chose. The owner can cancel the ownership change, but `pqRoot` stays rotated. The owner can no longer execute, and the thief can restart recovery after each cancellation. Letting the ECDSA owner reset `pqRoot` on cancel would remove the protection the vault exists for, because a quantum adversary with the ECDSA key could then replace the PQ key. Options to evaluate: a separate long-term PQ recovery key; a recovery that does not rotate `pqRoot` until finalisation; or accepting the loss of liveness as the cost of a compromised PQ factor. Funds at risk are bounded by `EXPERIMENT_BALANCE_CAP`.

**A-3 (known limitation). The balance cap is not a hard limit.**
`receive` enforces the 0.1 ETH cap, but ETH can arrive without executing any vault code: as the beneficiary of `selfdestruct` (still possible after Cancun), or as a block-reward recipient on chains that pay one. The vault has no `fallback`, so ETH sent with calldata reverts. The cap is a discouragement, not a guarantee.

**A-4 (by design). Identity proofs of possession are not verified on-chain.**
Anyone can register any public key under their own address. Consumers must verify `possessionProof` against `bindingDigest` off-chain. We reviewed ZKNOX ETHDILITHIUM as a possible on-chain verifier and did not adopt it: it verifies against a pre-expanded key computed off-chain, and nothing on-chain binds that expansion to the registered 1,312-byte key. With such a verifier, forged "verified" proofs for someone else's key would be possible.

**A-5 (by design). One-time key reuse across sessions is not detectable on-chain.**
The client refuses to sign twice with one key in a browser session, but a user who imports the same key file in two sessions can sign two digests. Documented in the UI and in SECURITY.md.

## Questions we would like auditors to answer

1. Are the EIP-712 type strings and encodings in OSROMIdentity and OSROMVault consistent with the TypeScript mirrors in `web/src/lib/identity.ts` and `web/src/lib/vault.ts`? The e2e test checks one case of each.
2. Is the Lamport construction (512 leaves committed by a single keccak256 over their concatenation; 256 revealed preimages plus 256 complement leaves) sound for 256-bit digests at the claimed security level?
3. Is `registerFor` safe against signature malleability and smart-contract-wallet signers (ERC-1271 via `SignatureChecker`)?
4. Is A-2 acceptable, and if not, which mitigation is preferred?
5. Is there any path in which a single compromised factor moves funds?

## Client-side (recommended as a separate, smaller review)

- `web/src/lib/crypto/`: wrappers around `@noble/post-quantum` 0.8. That library is self-audited by its author and not independently audited.
- `web/src/lib/crypto/lamport.ts`: key generation (CSPRNG), signing, zeroisation.
- `web/src/lib/crypto/aead.ts`: HKDF-SHA256 and AES-256-GCM key derivation from ML-KEM shared secrets.
- `web/next.config.ts`: Content Security Policy (note: `script-src 'unsafe-inline'`).

Known-answer coverage: NIST ACVP vectors for ML-KEM (keyGen, encaps, decaps), ML-DSA (keyGen, sigVer) and SLH-DSA (keyGen, sigVer for SHA2/SHAKE-128s/f, external pure interface). The Lamport implementation is cross-checked byte-for-byte between Solidity and TypeScript.
