/// <reference lib="webworker" />
import { benchmark, ops, type BenchSubject } from "./ops";

type Req = { id: number; op: string; args: unknown[] };

self.onmessage = (e: MessageEvent<Req>) => {
  const { id, op, args } = e.data;
  try {
    let result: unknown;
    if (op === "benchmark") {
      result = benchmark(args[0] as BenchSubject, args[1] as number);
    } else if (op in ops) {
      result = (ops as unknown as Record<string, (...a: unknown[]) => unknown>)[op](...args);
    } else {
      throw new Error(`Unknown operation ${op}`);
    }
    (self as unknown as Worker).postMessage({ id, ok: true, result });
  } catch (err) {
    (self as unknown as Worker).postMessage({ id, ok: false, error: err instanceof Error ? err.message : String(err) });
  }
};
