# OSROM contracts

Foundry project. See [ARCHITECTURE](../ARCHITECTURE.md) and [SECURITY](../SECURITY.md).

```bash
forge build
forge test -vv
forge script script/Deploy.s.sol --rpc-url http://127.0.0.1:8545 --broadcast --private-key <anvil key>
```

| File | Purpose |
|---|---|
| `src/OSROMIdentity.sol` | Post-quantum public-key registry (versioning, rotation, revocation, EIP-712 relayed registration). |
| `src/OSROMVerifier.sol` | `LamportKeccak` one-time signature verification. |
| `src/OSROMVault.sol` | Experimental hybrid ECDSA + Lamport account. Blocked on chain 4663. |
| `src/PQAlgorithms.sol` | Algorithm ids and key lengths. |
| `src/OSROMToken.sol` | ERC-20 template. Not deployed; no deploy script. |

Unaudited. Do not deploy to mainnet without an audit and explicit authorisation.
