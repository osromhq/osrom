"use client";

import Link from "next/link";
import { useState } from "react";
import { StatusTag } from "@/components/layout/Page";
import type { Status } from "@/lib/site";

type Node = {
  id: string;
  label: string;
  x: number;
  y: number;
  status: Status;
  where: string;
  body: string;
  facts: string[];
  href?: string;
};

const NODES: Node[] = [
  {
    id: "ui",
    label: "Application interface",
    x: 20,
    y: 60,
    status: "available",
    where: "Browser",
    body: "The Next.js application: Radar, Cipher, Verify, Identity, Vault and the Lab. It holds no server-side secrets and runs no backend for cryptography.",
    facts: ["Static and client-rendered routes", "Content Security Policy headers", "No analytics or tracking scripts"],
    href: "/app",
  },
  {
    id: "engine",
    label: "Cryptographic engine",
    x: 20,
    y: 190,
    status: "available",
    where: "Browser, Web Worker",
    body: "ML-KEM, ML-DSA and SLH-DSA from @noble/post-quantum, run in a dedicated Web Worker so the interface stays responsive. Randomness comes from crypto.getRandomValues.",
    facts: ["Checked against NIST ACVP vectors", "Library is self-audited, not independently audited", "Private keys never leave the tab"],
    href: "/lab",
  },
  {
    id: "pqid",
    label: "Post-quantum identity",
    x: 20,
    y: 320,
    status: "available",
    where: "Browser",
    body: "An ML-DSA or SLH-DSA key pair generated locally. Its public key, plus an optional signature proving possession, is what gets published.",
    facts: ["Generated client-side", "Not stored unless you export it", "Proof of possession signs an EIP-712 binding digest"],
    href: "/app/identity",
  },
  {
    id: "wallet",
    label: "User wallet",
    x: 320,
    y: 60,
    status: "available",
    where: "Browser extension",
    body: "Your existing EVM wallet (any injected EIP-1193 provider). It authorises transactions with ECDSA over secp256k1, which is the classical part of the system.",
    facts: ["Injected connector only", "OSROM never asks for a seed phrase", "Every transaction needs your explicit approval"],
  },
  {
    id: "verify",
    label: "Signature verification",
    x: 320,
    y: 190,
    status: "experimental",
    where: "Browser and contract",
    body: "ML-DSA proofs are verified in the browser. On-chain, only Lamport one-time signatures over keccak256 are verified (OSROMVerifier, inside the Vault). On-chain ML-DSA verification is not implemented.",
    facts: ["Off-chain ML-DSA: available", "On-chain Lamport-keccak: experimental", "On-chain ML-DSA: planned research"],
    href: "/research",
  },
  {
    id: "contracts",
    label: "Smart contract infrastructure",
    x: 620,
    y: 120,
    status: "experimental",
    where: "Robinhood Chain",
    body: "OSROMIdentity (key registry) and OSROMVault (hybrid account). Both are tested with Foundry unit, fuzz and invariant tests. Neither has been audited, and neither is deployed by default.",
    facts: ["No admin keys, no upgrade proxy", "Vault constructor refuses chain 4663", "Token contract exists as a template only"],
    href: "/technology",
  },
  {
    id: "registry",
    label: "On-chain registry",
    x: 620,
    y: 280,
    status: "experimental",
    where: "Robinhood Chain",
    body: "Versioned records of each account's post-quantum key: algorithm id, keccak commitment, status (active, rotated, revoked) and timestamps. Full keys and proofs are emitted in events.",
    facts: ["Status shown live on the Network page", "Registration does not make an EOA quantum-resistant"],
    href: "/network",
  },
];

const EDGES: [string, string, string][] = [
  ["ui", "engine", "calls"],
  ["engine", "pqid", "keys"],
  ["ui", "wallet", "sign"],
  ["pqid", "verify", "proof"],
  ["engine", "verify", "checks"],
  ["wallet", "contracts", "tx"],
  ["verify", "contracts", "Lamport"],
  ["contracts", "registry", "writes"],
];

const W = 190;
const H = 64;

export function ArchitectureMap() {
  const [sel, setSel] = useState("engine");
  const node = NODES.find((n) => n.id === sel)!;
  const byId = Object.fromEntries(NODES.map((n) => [n.id, n]));

  return (
    <div className="grid gap-10">
      <div className="min-w-0">
        <p className="mb-3 text-[0.8125rem] text-steel md:hidden" aria-hidden>
          Swipe sideways to see the whole diagram →
        </p>
        <div className="overflow-x-auto pb-2">
        <svg viewBox="0 0 830 400" className="block h-auto w-full min-w-[640px] md:min-w-0" role="group" aria-label="OSROM architecture. Select a component for details.">
          {EDGES.map(([a, b, label]) => {
            const A = byId[a];
            const B = byId[b];
            const x1 = A.x + W / 2;
            const y1 = A.y + H / 2;
            const x2 = B.x + W / 2;
            const y2 = B.y + H / 2;
            const active = sel === a || sel === b;
            return (
              <g key={a + b}>
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={active ? "var(--color-violet)" : "var(--color-rule)"} strokeWidth={active ? 1.4 : 1} />
                <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 6} textAnchor="middle" fontSize="12" fill="var(--color-silver)" fontFamily="var(--font-mono)" paintOrder="stroke" stroke="var(--color-obsidian)" strokeWidth={4}>
                  {label}
                </text>
              </g>
            );
          })}
          {NODES.map((n) => {
            const active = n.id === sel;
            const dash = n.status === "experimental" ? "4 3" : n.status === "planned" ? "1 3" : undefined;
            return (
              <g
                key={n.id}
                role="button"
                tabIndex={0}
                aria-pressed={active}
                aria-label={`${n.label}, ${n.status}`}
                onClick={() => setSel(n.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSel(n.id);
                  }
                }}
                className="cursor-pointer outline-none [&:focus-visible>rect]:stroke-violet"
              >
                <rect
                  x={n.x}
                  y={n.y}
                  width={W}
                  height={H}
                  fill="var(--color-obsidian)"
                  stroke={active ? "var(--color-violet)" : "var(--color-steel)"}
                  strokeDasharray={dash}
                  strokeWidth={active ? 1.5 : 1}
                />
                <text x={n.x + 14} y={n.y + 27} fill="var(--color-white)" fontSize="13" style={{ fontStretch: "90%", fontWeight: 500 }}>
                  {n.label}
                </text>
                <text x={n.x + 14} y={n.y + 46} fill="var(--color-steel)" fontSize="12">
                  {n.where}
                </text>
                <circle cx={n.x + W - 14} cy={n.y + 14} r="3.5" fill={n.status === "available" ? "var(--color-violet)" : "var(--color-warn)"} />
              </g>
            );
          })}
        </svg>
        </div>
        <p className="mt-3 text-[0.8125rem] text-steel">
          Solid outline: implemented. Dashed: experimental. Select a component, or tab to it and press Enter.
        </p>
      </div>

      <article aria-live="polite" className="min-w-0 max-w-[60rem] border-l border-rule pl-6">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <h3 className="heading text-[1.6rem]">{node.label}</h3>
          <StatusTag status={node.status} />
        </div>
        <p className="text-silver">{node.body}</p>
        <ul className="mt-5 space-y-2 text-[0.95rem]">
          {node.facts.map((f) => (
            <li key={f} className="border-t border-rule pt-2 text-steel">
              {f}
            </li>
          ))}
        </ul>
        {node.href && (
          <Link href={node.href} className="mt-6 inline-block text-white underline decoration-steel underline-offset-4 hover:decoration-violet">
            Open {node.label.toLowerCase()}
          </Link>
        )}
      </article>
    </div>
  );
}
