import { ImageResponse } from "next/og";
import { BRAND_BG, markSvg } from "@/components/brand/emblem";

export const alt = "OSROM — Beyond the Classical Era";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Social preview: the split-ring mark, drawn from the same geometry as the site. */
export default function OpengraphImage() {
  const emblem = `data:image/svg+xml;base64,${Buffer.from(markSvg({ size: 440 })).toString("base64")}`;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", background: BRAND_BG, padding: "0 90px", gap: 80 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={emblem} width={440} height={440} alt="" style={{ margin: "0 40px" }} />
        <div style={{ display: "flex", flexDirection: "column", color: "#f4f4f5" }}>
          <div style={{ fontSize: 30, letterSpacing: 12, color: "#c8cbd2" }}>OSROM</div>
          <div style={{ fontSize: 64, lineHeight: 1.05, marginTop: 24, maxWidth: 460 }}>Beyond the Classical Era.</div>
          <div style={{ fontSize: 24, marginTop: 28, color: "#a0a6b0", maxWidth: 440 }}>Post-quantum cryptography for Robinhood Chain.</div>
        </div>
      </div>
    ),
    size,
  );
}
