"use client";

import { useMemo, useRef, useState } from "react";

type V = [number, number];
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1]];
const mul = (a: V, k: number): V => [a[0] * k, a[1] * k];
const dist = (a: V, b: V) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// A "good" (short, nearly orthogonal) basis and a "bad" basis of the SAME lattice,
// related by the unimodular matrix [[5,3],[3,2]] (determinant 1).
const G1: V = [2, 0.45];
const G2: V = [0.55, 1.9];
const B1: V = add(mul(G1, 5), mul(G2, 3));
const B2: V = add(mul(G1, 3), mul(G2, 2));

const SPAN = 10;

function babai(t: V, b1: V, b2: V): V {
  // Solve t = x*b1 + y*b2, round the coordinates, map back.
  const det = b1[0] * b2[1] - b2[0] * b1[1];
  const x = (t[0] * b2[1] - b2[0] * t[1]) / det;
  const y = (b1[0] * t[1] - t[0] * b1[1]) / det;
  return add(mul(b1, Math.round(x)), mul(b2, Math.round(y)));
}

export function LatticePlayground() {
  const [bad, setBad] = useState(false);
  const [t, setT] = useState<V>([3.3, 2.1]);
  const svg = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);

  const points = useMemo(() => {
    const pts: V[] = [];
    for (let i = -14; i <= 14; i++)
      for (let j = -14; j <= 14; j++) {
        const p = add(mul(G1, i), mul(G2, j));
        if (Math.abs(p[0]) <= SPAN + 1 && Math.abs(p[1]) <= SPAN + 1) pts.push(p);
      }
    return pts;
  }, []);

  const [b1, b2] = bad ? [B1, B2] : [G1, G2];
  const guess = babai(t, b1, b2);
  const closest = points.reduce((best, p) => (dist(p, t) < dist(best, t) ? p : best), points[0]);
  const exact = dist(guess, closest) < 1e-9;

  const toWorld = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 2 * SPAN - SPAN;
    const y = -(((e.clientY - r.top) / r.height) * 2 * SPAN - SPAN);
    setT([Math.max(-SPAN, Math.min(SPAN, x)), Math.max(-SPAN, Math.min(SPAN, y))]);
  };

  // Fundamental parallelogram of the active basis
  const para = [[0, 0], b1, add(b1, b2), b2].map(([x, y]) => `${x},${-y}`).join(" ");

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div>
        <svg
          ref={svg}
          viewBox={`${-SPAN} ${-SPAN} ${2 * SPAN} ${2 * SPAN}`}
          className="aspect-square w-full max-w-[640px] touch-none select-none bg-carbon"
          role="application"
          aria-label="Two-dimensional lattice. Drag, or use the arrow keys, to move the target point."
          tabIndex={0}
          onPointerDown={(e) => {
            dragging.current = true;
            (e.target as Element).setPointerCapture?.(e.pointerId);
            toWorld(e);
          }}
          onPointerMove={(e) => dragging.current && toWorld(e)}
          onPointerUp={() => (dragging.current = false)}
          onKeyDown={(e) => {
            const step = e.shiftKey ? 1 : 0.25;
            const d: Record<string, V> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
            if (d[e.key]) {
              e.preventDefault();
              setT((p) => [Math.max(-SPAN, Math.min(SPAN, p[0] + d[e.key][0])), Math.max(-SPAN, Math.min(SPAN, p[1] + d[e.key][1]))]);
            }
          }}
        >
          <polygon points={para} fill="var(--color-violet)" fillOpacity={0.08} stroke="var(--color-violet-dim)" strokeWidth={0.04} />
          {points.map((p, i) => (
            <circle key={i} cx={p[0]} cy={-p[1]} r={0.09} fill="var(--color-silver)" />
          ))}
          {[b1, b2].map((b, i) => (
            <line key={i} x1={0} y1={0} x2={b[0]} y2={-b[1]} stroke="var(--color-violet)" strokeWidth={0.07} />
          ))}
          <line x1={t[0]} y1={-t[1]} x2={closest[0]} y2={-closest[1]} stroke="var(--color-silver)" strokeWidth={0.04} strokeDasharray="0.15 0.12" />
          {!exact && <line x1={t[0]} y1={-t[1]} x2={guess[0]} y2={-guess[1]} stroke="var(--color-fail)" strokeWidth={0.05} />}
          <circle cx={closest[0]} cy={-closest[1]} r={0.22} fill="none" stroke="var(--color-white)" strokeWidth={0.05} />
          <circle cx={guess[0]} cy={-guess[1]} r={0.32} fill="none" stroke={exact ? "var(--color-violet)" : "var(--color-fail)"} strokeWidth={0.06} />
          <circle cx={t[0]} cy={-t[1]} r={0.18} fill="var(--color-white)" />
        </svg>
        <p className="mt-3 max-w-[640px] text-[0.8125rem] text-steel">
          Educational illustration in two dimensions, not a simulation of ML-KEM or ML-DSA. Those use module lattices with 256-coefficient polynomials in each of several dimensions, where no efficient algorithm, classical or quantum, is known to find close vectors.
        </p>
      </div>

      <div className="space-y-6">
        <div role="radiogroup" aria-label="Basis" className="flex gap-2">
          {[
            [false, "Short basis"],
            [true, "Long basis"],
          ].map(([v, l]) => (
            <button
              key={l as string}
              role="radio"
              aria-checked={bad === v}
              onClick={() => setBad(v as boolean)}
              className={`h-10 flex-1 border text-[0.9rem] ${bad === v ? "border-violet text-white" : "border-rule text-steel hover:text-white"}`}
            >
              {l as string}
            </button>
          ))}
        </div>
        <dl className="space-y-3">
          <div className="border-t border-rule pt-2">
            <dt className="text-label text-steel">Basis vectors</dt>
            <dd className="data mt-1 text-white">
              ({b1[0].toFixed(2)}, {b1[1].toFixed(2)}) and ({b2[0].toFixed(2)}, {b2[1].toFixed(2)})
            </dd>
          </div>
          <div className="border-t border-rule pt-2">
            <dt className="text-label text-steel">Distance to the true closest point</dt>
            <dd className="data mt-1 text-white">{dist(t, closest).toFixed(3)}</dd>
          </div>
          <div className="border-t border-rule pt-2">
            <dt className="text-label text-steel">Distance to Babai&apos;s rounding guess</dt>
            <dd className={`data mt-1 ${exact ? "text-violet" : "text-fail"}`}>
              {dist(t, guess).toFixed(3)} {exact ? "(optimal)" : "(wrong point)"}
            </dd>
          </div>
        </dl>
        <div className="prose-osrom text-[0.95rem] text-silver">
          <p>
            Both bases generate exactly the same grid of points. With the short basis, rounding the target&apos;s coordinates lands on the closest lattice point. With the long, skewed basis, the same procedure usually lands far away.
          </p>
          <p>
            Lattice cryptography exploits this gap. The public key is effectively a bad description of a lattice plus noise; the secret is a good one. In hundreds of dimensions, recovering a good basis from a bad one is believed to be infeasible.
          </p>
        </div>
      </div>
    </div>
  );
}
