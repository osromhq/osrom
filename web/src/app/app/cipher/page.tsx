import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/Page";
import { CipherTool } from "./CipherTool";

export const metadata: Metadata = { title: "Cipher — ML-KEM key encapsulation" };

export default function CipherPage() {
  return (
    <>
      <PageHeader
        status="available"
        title="Cipher"
        lede="ML-KEM (FIPS 203) lets two parties agree on a secret that a future quantum computer cannot recover from the public exchange. Every step below runs in a Web Worker in your browser; no key leaves this tab."
      />
      <div className="wrap pb-28">
        <CipherTool />
      </div>
    </>
  );
}
