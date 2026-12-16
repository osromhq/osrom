/**
 * OSROM brand components: the split-ring mark (see emblem.ts).
 */
import { useId } from "react";
import { halfPath } from "./emblem";

/** The mark, filled with the site gradient; `mono` fills both halves with currentColor. */
export function LogoMark({ size = 28, title = "OSROM", className, mono = false }: { size?: number; title?: string; className?: string; mono?: boolean }) {
  const id = useId().replace(/[^a-zA-Z0-9-]/g, "");
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={title} className={className}>
      <title>{title}</title>
      {!mono && (
        <defs>
          <linearGradient id={`${id}a`} gradientUnits="userSpaceOnUse" x1="8" y1="8" x2="56" y2="34">
            <stop offset="0" stopColor="#ff6bd0" />
            <stop offset="1" stopColor="#9286ff" />
          </linearGradient>
          <linearGradient id={`${id}b`} gradientUnits="userSpaceOnUse" x1="8" y1="58" x2="56" y2="28">
            <stop offset="0" stopColor="#5ee6e0" />
            <stop offset="1" stopColor="#8576ff" />
          </linearGradient>
        </defs>
      )}
      <path d={halfPath(1)} fill={mono ? "currentColor" : `url(#${id}a)`} />
      <path d={halfPath(-1)} fill={mono ? "currentColor" : `url(#${id}b)`} />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-3 text-white ${className ?? ""}`}>
      <LogoMark size={26} />
      <span className="font-[family-name:var(--font-jost)] text-[0.95rem] font-normal tracking-[0.32em]">OSROM</span>
    </span>
  );
}
