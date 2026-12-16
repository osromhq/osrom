import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, Section } from "@/components/layout/Page";
import { Benchmarks } from "./Benchmarks";
import { LatticePlayground } from "./LatticePlayground";
import { SizeChart } from "./SizeChart";

export const metadata: Metadata = { title: "Quantum Lab" };

export default function LabPage() {
  return (
    <>
      <PageHeader
        title="Quantum Lab"
        lede="Measure post-quantum algorithms on your own device, compare them with the classical schemes they replace, and get a feel for the geometry that makes lattice cryptography work."
      />
      <Section title="Benchmark" aside="Real operations, run in a Web Worker. Nothing is precomputed. Export the results to compare devices.">
        <Benchmarks />
      </Section>
      <Section title="What it costs in bytes" aside="Post-quantum security is paid for in size. On a blockchain, size is gas.">
        <SizeChart />
      </Section>
      <Section title="A lattice you can hold" aside="Why a good basis is a secret key.">
        <LatticePlayground />
      </Section>
      <Section title="Hands-on demonstrations">
        <ul className="grid gap-px bg-rule md:grid-cols-3">
          {[
            ["/app/cipher", "ML-KEM", "Generate keys, encapsulate, decapsulate, and seal a message with the shared secret."],
            ["/app/verify", "ML-DSA and SLH-DSA", "Sign, verify and tamper. Import and export keys and signatures."],
            ["/app/vault", "Lamport-keccak", "The hash-based one-time signature that OSROMVault verifies on-chain."],
          ].map(([href, t, d]) => (
            <li key={href} className="bg-obsidian">
              <Link href={href} className="group block h-full p-6">
                <span className="heading block text-[1.4rem] group-hover:text-violet">{t}</span>
                <span className="mt-2 block text-[0.95rem] text-steel">{d}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}
