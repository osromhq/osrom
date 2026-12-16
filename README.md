# OSROM — Beyond the Classical Era

Post-quantum cryptography research infrastructure for Robinhood Chain.

OSROM has two parts. A cinematic site explains why elliptic-curve signatures will not survive a large quantum computer. A working application lets you use the NIST post-quantum standards today: ML-KEM (FIPS 203), ML-DSA (FIPS 204) and SLH-DSA (FIPS 205), in the browser, plus an on-chain key registry and an experimental hybrid account.

> **Status: research preview.** Nothing here has been independently audited. No contract has been deployed to any public network. Nothing here makes an existing account quantum-resistant on its own. See [SECURITY.md](SECURITY.md).

```
osrom/
├── web/          Next.js 16 app: cinematic homepage, /app modules, Lab, docs pages
│   ├── src/lib/crypto/   ML-KEM / ML-DSA / SLH-DSA / Lamport wrappers, Web Worker, NIST ACVP tests
│   ├── src/components/home/scene/   WebGL particle scene (React Three Fiber + GLSL)
│   └── e2e/      end-to-end tests against a local anvil node
├── contracts/    Foundry: OSROMIdentity, OSROMVault, OSROMVerifier, PQAlgorithms, OSROMToken
├── ARCHITECTURE.md
├── SECURITY.md
└── STATUS.md     implementation status report and known limitations
```

## Requirements

- Node.js 20.19 or later (developed on 24.x)
- Foundry (`forge`, `anvil`, `cast`), from https://getfoundry.sh

## Run locally

```bash
cd contracts
forge build                 # fetch deps first if lib/ is empty: forge install
forge test -vv              # 41 tests: unit, fuzz, invariant

cd ../web
npm install
cp .env.example .env.local  # optional; everything works with defaults
npm run dev                 # http://localhost:3000
```

## Checks

```bash
cd web
npm run typecheck
npm run lint
npm test                    # NIST ACVP known-answer tests, tamper tests, radar logic
npm run e2e:anvil           # deploys contracts to a throwaway anvil node and drives them
npm run build
```

## Deploy

**Web.** `npm run build && npm start`, or any Next.js host. Set the `NEXT_PUBLIC_*` variables from `.env.example`. All of them are public; never put a key in them.

**Contracts, local:**

```bash
anvil
cd contracts
forge script script/Deploy.s.sol --rpc-url http://127.0.0.1:8545 --broadcast --private-key <anvil test key>
```

**Contracts, Robinhood Chain testnet (46630):**

```bash
cast wallet import osrom-deployer --interactive
forge script script/Deploy.s.sol --rpc-url robinhood_testnet --broadcast --account osrom-deployer
```

Then set `NEXT_PUBLIC_IDENTITY_46630` (and `NEXT_PUBLIC_VAULT_46630` if you deployed a vault).

**Mainnet (4663)** needs explicit authorisation. The script refuses unless `OSROM_CONFIRM_MAINNET=deploy-identity-to-4663` is set, and `OSROMVault` cannot be deployed there at all. `OSROMToken` has no deploy script.

## Network configuration

| | Mainnet | Testnet |
|---|---|---|
| Chain ID | 4663 | 46630 |
| RPC | https://rpc.mainnet.chain.robinhood.com | https://rpc.testnet.chain.robinhood.com |
| Explorer | https://robinhoodchain.blockscout.com | https://explorer.testnet.chain.robinhood.com |

Checked on 2026-12-10 against viem's built-in chain definitions and public documentation. The public RPCs are rate-limited; use a provider for production.

## The token

`$OSROM` is a proposed ticker. `contracts/src/OSROMToken.sol` is a fixed-supply ERC-20 template with no owner and no minting after construction. No supply, allocation, utility or deployment has been decided, and none is implied anywhere in the app.
