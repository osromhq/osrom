"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const HoloMosaic = dynamic(() => import("@/components/fx/HoloMosaic"), { ssr: false });

/** Render scale, best first. After the last step fails too, the still poster in CSS takes over. */
const STEPS = [1.5, 1, 0.75];

/** The hero's one visual: a tilted lattice of metal tiles reflecting the brand spectrum. */
export function HeroLattice() {
  const [step, setStep] = useState(0);

  // Slow GPU: step down until the page keeps at least ~24 frames a second.
  useEffect(() => {
    if (step >= STEPS.length || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let frames = 0;
    let from = 0;
    const tick = (now: number) => {
      if (document.hidden || window.scrollY > window.innerHeight * 0.8) from = 0;
      else if (!from) {
        from = now;
        frames = 0;
      } else frames++;
      if (from && now - from > 2000) {
        // The first window includes loading, so it only counts once the canvas exists.
        const live = document.querySelector(".hero-lattice canvas");
        if (live && (frames * 1000) / (now - from) < 24) {
          setStep((s) => s + 1);
          return;
        }
        from = 0;
      }
      raf = requestAnimationFrame(tick);
    };
    const start = setTimeout(() => (raf = requestAnimationFrame(tick)), 3000);
    return () => {
      clearTimeout(start);
      cancelAnimationFrame(raf);
    };
  }, [step]);

  return (
    <div aria-hidden className="hero-lattice pointer-events-none absolute inset-0 -z-10">
      {step < STEPS.length && (
        <HoloMosaic key={step} color="#08090b" metalColor="#d9dbe6" spectrum="brand" tileSize={1.9} gap={0.07} roundness={0.08} bevel={0.5} rotation={33} intensity={1.15} saturation={0.75} glitter={0.6} grain={0.04} speed={0.35} mouseRadius={0.3} dpr={STEPS[step]} intro={false} />
      )}
    </div>
  );
}
