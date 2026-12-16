import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/Page";
import { RadarTool } from "./RadarTool";

export const metadata: Metadata = { title: "Radar — quantum exposure analysis" };

export default function RadarPage() {
  return (
    <>
      <PageHeader
        status="available"
        title="Radar"
        lede="Check whether an address has revealed its public key on-chain, what that key's security assumes, and what to consider before a quantum adversary exists. There is no score: exposure is a fact, the timeline is not."
      />
      <div className="wrap pb-28">
        <RadarTool />
      </div>
    </>
  );
}
