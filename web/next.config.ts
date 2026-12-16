import { networkInterfaces } from "node:os";
import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

function origin(url: string | undefined) {
  try {
    return url ? new URL(url).origin : null;
  } catch {
    return null;
  }
}

// Network origins the browser may contact. Keep in sync with src/lib/chains.ts.
const connect = [
  "'self'",
  origin(process.env.NEXT_PUBLIC_RPC_4663) ?? "https://rpc.mainnet.chain.robinhood.com",
  origin(process.env.NEXT_PUBLIC_RPC_46630) ?? "https://rpc.testnet.chain.robinhood.com",
  "https://robinhoodchain.blockscout.com",
  "https://explorer.testnet.chain.robinhood.com",
  "https://ethereum.reth.rs", // viem's default Ethereum mainnet RPC (Radar)
  ...(process.env.NEXT_PUBLIC_ENABLE_LOCAL_CHAIN === "true" ? ["http://127.0.0.1:8545", "http://localhost:8545"] : []),
  ...(isDev ? ["ws:", "wss:"] : []),
];

const csp = [
  "default-src 'self'",
  // Next.js streams inline bootstrap scripts; nonces would force dynamic rendering of every page.
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src ${connect.join(" ")}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

// Dev only: let phones and tablets on the same Wi-Fi open the dev server via this machine's LAN address.
const lanAddresses = isDev
  ? Object.values(networkInterfaces())
      .flat()
      .filter((i) => i && i.family === "IPv4" && !i.internal)
      .map((i) => i!.address)
  : [];

const nextConfig: NextConfig = {
  allowedDevOrigins: lanAddresses,
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};

export default nextConfig;
