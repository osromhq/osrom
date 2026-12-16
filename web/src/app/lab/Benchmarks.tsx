"use client";

import { useState } from "react";
import { runBenchmark } from "@/lib/crypto/client";
import type { BenchRow, BenchSubject } from "@/lib/crypto/ops";
import { Button, Notice } from "@/components/layout/Page";

const SUBJECTS: { s: BenchSubject; slow?: boolean; default?: boolean }[] = [
  { s: "ML-KEM-512", default: true },
  { s: "ML-KEM-768", default: true },
  { s: "ML-KEM-1024" },
  { s: "X25519", default: true },
  { s: "ML-DSA-44", default: true },
  { s: "ML-DSA-65", default: true },
  { s: "ML-DSA-87" },
  { s: "SLH-DSA-SHA2-128f", slow: true },
  { s: "SLH-DSA-SHA2-128s", slow: true },
  { s: "Ed25519", default: true },
  { s: "ECDSA secp256k1", default: true },
];

function toCsv(rows: BenchRow[]) {
  const head = ["subject", "classical", "operation", "iterations", "median_ms", "min_ms", "public_key_bytes", "secret_key_bytes", "output_bytes", "output"];
  return [head.join(","), ...rows.map((r) => [r.subject, r.classical, r.operation, r.iterations, r.medianMs.toFixed(4), r.minMs.toFixed(4), r.publicKeyBytes, r.secretKeyBytes, r.outputBytes, r.outputLabel].join(","))].join("\n");
}

function save(name: string, type: string, text: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

export function Benchmarks() {
  const [sel, setSel] = useState<Set<BenchSubject>>(new Set(SUBJECTS.filter((x) => x.default).map((x) => x.s)));
  const [iters, setIters] = useState(20);
  const [rows, setRows] = useState<BenchRow[]>([]);
  const [running, setRunning] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [meta, setMeta] = useState<Record<string, unknown> | null>(null);

  const run = async () => {
    setErr(null);
    setRows([]);
    const out: BenchRow[] = [];
    const startedAt = new Date().toISOString();
    try {
      for (const { s, slow } of SUBJECTS) {
        if (!sel.has(s)) continue;
        setRunning(s);
        const r = await runBenchmark(s, slow ? Math.max(1, Math.min(3, Math.round(iters / 10))) : iters);
        out.push(...r);
        setRows([...out]);
      }
      setMeta({
        startedAt,
        finishedAt: new Date().toISOString(),
        userAgent: navigator.userAgent,
        hardwareConcurrency: navigator.hardwareConcurrency,
        library: "@noble/post-quantum, @noble/curves (pure JavaScript, Web Worker)",
        note: "Median wall-clock time per operation measured with performance.now(). Browser timers may be coarsened for privacy.",
      });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setRunning(null);
    }
  };

  const maxMs = Math.max(1e-6, ...rows.map((r) => r.medianMs));

  return (
    <div className="space-y-8">
      <fieldset>
        <legend className="mb-3 text-[0.875rem] text-steel">Algorithms</legend>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {SUBJECTS.map(({ s, slow }) => (
            <label key={s} className="flex items-center gap-2 text-[0.95rem]">
              <input
                type="checkbox"
                className="size-4 accent-[var(--color-violet)]"
                checked={sel.has(s)}
                onChange={(e) => {
                  const n = new Set(sel);
                  if (e.target.checked) n.add(s);
                  else n.delete(s);
                  setSel(n);
                }}
              />
              {s}
              {slow && <span className="text-[0.8125rem] text-warn">slow</span>}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-wrap items-end gap-6">
        <label className="block w-44">
          <span className="text-[0.875rem] text-steel">Iterations per operation</span>
          <select className="field" value={iters} onChange={(e) => setIters(Number(e.target.value))}>
            {[5, 20, 50, 100].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <Button onClick={run} disabled={!!running || sel.size === 0}>
          {running ? `Running ${running}…` : "Run benchmark"}
        </Button>
        {rows.length > 0 && !running && (
          <>
            <Button variant="ghost" onClick={() => save("osrom-benchmark.json", "application/json", JSON.stringify({ meta, results: rows }, null, 2))}>
              Export JSON
            </Button>
            <Button variant="ghost" onClick={() => save("osrom-benchmark.csv", "text/csv", toCsv(rows))}>
              Export CSV
            </Button>
          </>
        )}
      </div>
      <p className="text-[0.875rem] text-steel">SLH-DSA runs at most 3 iterations: a single SHA2-128s signature can take a second or more in JavaScript.</p>

      {err && (
        <Notice tone="fail" title="Benchmark failed">
          {err}
        </Notice>
      )}

      {rows.length > 0 && (
        <div className="overflow-x-auto" aria-live="polite">
          <table className="w-full min-w-[720px] border-collapse text-[0.9rem]">
            <caption className="sr-only">Benchmark results measured in this browser</caption>
            <thead>
              <tr className="border-b border-rule text-left text-steel">
                <th className="py-2 pr-4 font-normal">Algorithm</th>
                <th className="py-2 pr-4 font-normal">Operation</th>
                <th className="py-2 pr-4 text-right font-normal">Median</th>
                <th className="w-[34%] py-2 pr-4 font-normal">
                  <span className="sr-only">Relative time</span>
                </th>
                <th className="py-2 pr-4 text-right font-normal">Public key</th>
                <th className="py-2 text-right font-normal">Signature or ciphertext</th>
              </tr>
            </thead>
            <tbody className="data">
              {rows.map((r) => (
                <tr key={r.subject + r.operation} className="border-b border-rule">
                  <td className={`py-2 pr-4 ${r.classical ? "text-steel" : "text-white"}`}>{r.subject}</td>
                  <td className="py-2 pr-4 text-silver">{r.operation}</td>
                  <td className="py-2 pr-4 text-right text-white">{r.medianMs < 1 ? r.medianMs.toFixed(3) : r.medianMs.toFixed(1)} ms</td>
                  <td className="py-2 pr-4">
                    <span className="block h-[5px] bg-graphite">
                      <span className={`block h-full ${r.classical ? "bg-steel" : "bg-violet"}`} style={{ width: `${Math.max(0.5, (Math.log10(1 + r.medianMs * 100) / Math.log10(1 + maxMs * 100)) * 100)}%` }} />
                    </span>
                  </td>
                  <td className="py-2 pr-4 text-right text-silver">{r.publicKeyBytes.toLocaleString("en-US")} B</td>
                  <td className="py-2 text-right text-silver">{r.outputBytes.toLocaleString("en-US")} B</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-[0.8125rem] text-steel">Bars use a logarithmic scale. Classical algorithms in grey. Results depend on your device and browser; they are not a statement about native implementations.</p>
        </div>
      )}
    </div>
  );
}
