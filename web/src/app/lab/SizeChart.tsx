import { SIZES } from "@/lib/crypto/sizes";

/** Public key + signature/ciphertext, the bytes that travel or land on-chain. Logarithmic. */
export function SizeChart() {
  const rows = [...SIZES].sort((a, b) => a.publicKey + a.output - (b.publicKey + b.output));
  const max = Math.log10(Math.max(...rows.map((r) => r.publicKey + r.output)));
  const min = Math.log10(16);
  const w = (n: number) => `${((Math.log10(n) - min) / (max - min)) * 100}%`;
  return (
    <figure>
      <div className="space-y-2.5">
        {rows.map((r) => (
          <div key={r.name} className="grid grid-cols-[11rem_1fr_6.5rem] items-center gap-4">
            <span className={`text-[0.9rem] ${r.family === "Classical" ? "text-steel" : "text-white"}`}>{r.name}</span>
            <span className="relative h-[7px] bg-graphite">
              <span className={`absolute inset-y-0 left-0 ${r.family === "Classical" ? "bg-steel" : "bg-violet"}`} style={{ width: w(r.publicKey + r.output) }} />
            </span>
            <span className="data text-right text-silver">{(r.publicKey + r.output).toLocaleString("en-US")} B</span>
          </div>
        ))}
      </div>
      <figcaption className="mt-4 text-[0.8125rem] text-steel">
        Public key plus one signature (or ciphertext), in bytes, logarithmic scale. Values from FIPS 203, 204 and 205, checked against the library in the test suite.
      </figcaption>
    </figure>
  );
}
