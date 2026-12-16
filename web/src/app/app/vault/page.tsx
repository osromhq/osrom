import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/Page";
import { VaultTool } from "./VaultTool";

export const metadata: Metadata = { title: "Vault — experimental hybrid account" };

export default function VaultPage() {
  return (
    <>
      <PageHeader
        status="experimental"
        title="Vault"
        lede="A research account that needs an ECDSA signature and a hash-based post-quantum signature for every action, verified on-chain. Built to measure what post-quantum authorisation costs on an EVM chain today, not to store funds."
      />
      <div className="wrap pb-28">
        <VaultTool />
      </div>
    </>
  );
}
