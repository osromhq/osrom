"use client";

import dynamic from "next/dynamic";
import { useEffect, useSyncExternalStore } from "react";
import { LogoMark } from "@/components/brand/Logo";

const LatticeScene = dynamic(() => import("./scene/LatticeScene"), { ssr: false });

let webglCache: boolean | null = null;
function hasWebGL() {
  if (webglCache !== null) return webglCache;
  try {
    const c = document.createElement("canvas");
    webglCache = !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    webglCache = false;
  }
  return webglCache;
}

/** Static fallback when WebGL is unavailable: a lattice drawn in SVG. */
function StaticLattice() {
  const pts: [number, number][] = [];
  for (let i = -8; i <= 8; i++) for (let j = -6; j <= 6; j++) pts.push([500 + i * 58 + j * 18, 400 + j * 52]);
  return (
    <svg viewBox="0 0 1000 800" preserveAspectRatio="xMidYMid slice" className="h-full w-full opacity-40" aria-hidden>
      {pts.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={1.6} fill="var(--color-silver)" />
      ))}
      <foreignObject x="440" y="340" width="120" height="120">
        <LogoMark size={120} mono className="text-white/30" />
      </foreignObject>
    </svg>
  );
}

export function SceneLayer() {
  const mode = useSyncExternalStore(
    () => () => {},
    () => (hasWebGL() ? "webgl" : "static"),
    () => "pending",
  );
  useEffect(() => {
    if (mode === "static") window.dispatchEvent(new Event("osrom:scene-ready"));
  }, [mode]);
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden>
      {mode === "webgl" && <LatticeScene />}
      {mode === "static" && <StaticLattice />}
      {/* Vignette keeps text legible over the field */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_35%,var(--color-obsidian)_95%)]" />
    </div>
  );
}
