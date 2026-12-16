export type Status = "available" | "experimental" | "planned";

export type Route = { href: string; label: string; summary: string; status?: Status };

export const APP_MODULES: Route[] = [
  { href: "/app/radar", label: "Radar", summary: "See whether an address has exposed its public key on-chain.", status: "available" },
  { href: "/app/cipher", label: "Cipher", summary: "ML-KEM key encapsulation, with optional AES-256-GCM sealing.", status: "available" },
  { href: "/app/verify", label: "Verify", summary: "ML-DSA key generation, signing and verification.", status: "available" },
  { href: "/app/identity", label: "Identity", summary: "Publish a post-quantum public key against your account.", status: "experimental" },
  { href: "/app/vault", label: "Vault", summary: "Hybrid ECDSA + hash-based one-time-signature account. Testnet only.", status: "experimental" },
];

export const SITE_ROUTES: { group: string; routes: Route[] }[] = [
  {
    group: "Application",
    routes: [{ href: "/app", label: "Overview", summary: "All modules and their status." }, ...APP_MODULES],
  },
  {
    group: "Explore",
    routes: [
      { href: "/lab", label: "Quantum Lab", summary: "Benchmarks, size comparisons and a lattice you can manipulate." },
      { href: "/technology", label: "Technology", summary: "How the system is put together." },
      { href: "/network", label: "Network", summary: "Robinhood Chain status, read live." },
    ],
  },
  {
    group: "Reference",
    routes: [
      { href: "/research", label: "Research", summary: "Notes on quantum threats and on-chain verification." },
      { href: "/docs", label: "Docs", summary: "Install, run, deploy, integrate." },
      { href: "/security", label: "Security", summary: "Threat model, trust assumptions and limitations." },
    ],
  },
];

export const STATUS_LABEL: Record<Status, string> = {
  available: "Available",
  experimental: "Experimental",
  planned: "Planned",
};

export const REPO_URL = process.env.NEXT_PUBLIC_REPO_URL || "https://github.com/osromhq/osrom";

/** Official X account. */
export const X_URL = "https://x.com/osromhq";
