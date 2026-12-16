import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/Page";
import { IdentityTool } from "./IdentityTool";

export const metadata: Metadata = { title: "Identity — post-quantum key registry" };

export default function IdentityPage() {
  return (
    <>
      <PageHeader
        status="experimental"
        title="Identity"
        lede="Bind a post-quantum public key to your account in the OSROMIdentity registry, with versioning, rotation and revocation. The contract is tested but unaudited, and it is only usable on networks where it has been deployed."
      />
      <div className="wrap pb-28">
        <IdentityTool />
      </div>
    </>
  );
}
