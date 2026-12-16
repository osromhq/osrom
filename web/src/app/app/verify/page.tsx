import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/Page";
import { VerifyTool } from "./VerifyTool";

export const metadata: Metadata = { title: "Verify — post-quantum signatures" };

export default function VerifyPage() {
  return (
    <>
      <PageHeader
        status="available"
        title="Verify"
        lede="Generate ML-DSA (FIPS 204) or SLH-DSA (FIPS 205) keys, sign, and verify. Verification is the real algorithm running on your input, so a tampered byte fails for the same reason it would anywhere else."
      />
      <div className="wrap pb-28">
        <VerifyTool />
      </div>
    </>
  );
}
