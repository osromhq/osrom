"use client";
import type { BenchRow, BenchSubject, ops as OpsT } from "./ops";

type Ops = typeof OpsT;
type Pending = { resolve: (v: unknown) => void; reject: (e: Error) => void };

let worker: Worker | null = null;
let seq = 0;
const pending = new Map<number, Pending>();

function getWorker(): Worker | null {
  if (typeof window === "undefined" || typeof Worker === "undefined") return null;
  if (!worker) {
    worker = new Worker(new URL("./pq.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (e: MessageEvent<{ id: number; ok: boolean; result?: unknown; error?: string }>) => {
      const p = pending.get(e.data.id);
      if (!p) return;
      pending.delete(e.data.id);
      if (e.data.ok) p.resolve(e.data.result);
      else p.reject(new Error(e.data.error));
    };
    worker.onerror = (e) => {
      pending.forEach((p) => p.reject(new Error(e.message || "Cryptography worker failed.")));
      pending.clear();
      worker = null;
    };
  }
  return worker;
}

async function call<T>(op: string, args: unknown[]): Promise<T> {
  const w = getWorker();
  if (!w) {
    // Fallback: run on the main thread (e.g. Workers unavailable).
    const mod = await import("./ops");
    if (op === "benchmark") return mod.benchmark(args[0] as BenchSubject, args[1] as number) as T;
    return (mod.ops as unknown as Record<string, (...a: unknown[]) => T>)[op](...args);
  }
  const id = ++seq;
  return new Promise<T>((resolve, reject) => {
    pending.set(id, { resolve: resolve as (v: unknown) => void, reject });
    w.postMessage({ id, op, args });
  });
}

/** Post-quantum operations executed off the main thread. Keys never leave the browser. */
export const pq = new Proxy({} as { [K in keyof Ops]: (...a: Parameters<Ops[K]>) => Promise<ReturnType<Ops[K]>> }, {
  get: (_t, op: string) => (...args: unknown[]) => call(op, args),
});

export function runBenchmark(subject: BenchSubject, iterations: number) {
  return call<BenchRow[]>("benchmark", [subject, iterations]);
}
