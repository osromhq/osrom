"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { LogoMark } from "@/components/brand/Logo";

const noop = () => () => {};

/**
 * Loading sequence driven by real readiness, not a timer:
 * fonts loaded → 40, scene first frame → 100. Shown once per session.
 */
export function Loader() {
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(true);
  const [gone, setGone] = useState(false);
  // Seen this session already? Read once on the client; the server renders the overlay.
  const seen = useSyncExternalStore(noop, () => sessionStorage.getItem("osrom:intro") === "1", () => false);

  useEffect(() => {
    if (seen) {
      window.dispatchEvent(new Event("osrom:intro-done"));
      return;
    }
    let p = 0;
    const bump = (to: number) => {
      p = Math.max(p, to);
      setProgress(p);
      if (p >= 100) finish();
    };
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      sessionStorage.setItem("osrom:intro", "1");
      setTimeout(() => {
        setVisible(false);
        window.dispatchEvent(new Event("osrom:intro-done"));
      }, 250);
      setTimeout(() => setGone(true), 1100);
    };
    document.fonts?.ready.then(() => bump(40));
    const onReady = () => bump(100);
    window.addEventListener("osrom:scene-ready", onReady);
    const safety = setTimeout(() => bump(100), 1600); // never hold the first paint for long
    return () => {
      window.removeEventListener("osrom:scene-ready", onReady);
      clearTimeout(safety);
    };
  }, [seen]);

  if (gone || seen) return null;
  return (
    <div
      aria-hidden
      className={`fixed inset-0 z-[60] flex items-center justify-center bg-obsidian transition-opacity duration-700 ${visible ? "opacity-100" : "pointer-events-none opacity-0"}`}
    >
      <div className="flex flex-col items-center gap-6">
        <LogoMark size={56} className="text-white" />
        <div className="flex w-48 items-center gap-4">
          <span className="relative h-px flex-1 bg-rule">
            <span className="absolute inset-y-0 left-0 bg-silver transition-[width] duration-500" style={{ width: `${progress}%` }} />
          </span>
          <span className="data w-8 text-right text-steel">{String(progress).padStart(3, "0")}</span>
        </div>
      </div>
    </div>
  );
}
