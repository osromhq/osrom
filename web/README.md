# OSROM web

Next.js 16 application. See the repository [README](../README.md), [ARCHITECTURE](../ARCHITECTURE.md) and [SECURITY](../SECURITY.md).

```bash
npm install
npm run dev        # development server
npm test           # unit + NIST ACVP known-answer tests
npm run e2e:anvil  # requires `forge build` in ../contracts and anvil
npm run build      # production build
```

After changing contracts: `cd ../contracts && forge build && cd ../web && npm run sync-abi`.
