"use client";

import { useEffect, useState } from "react";
import { hexToBytes, isAddress, parseEther, parseEventLogs, toHex, type Address, type Hex } from "viem";
import { useAccount, useReadContracts, useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { osromVaultAbi } from "@/lib/abi/OSROMVault";
import { VAULT_ADDRESS, explorerTx } from "@/lib/chains";
import { generateLamportKey, lamportSign, lamportVerify, type LamportKey, type LamportSignature } from "@/lib/crypto/lamport";
import { operationDigest, sigToArgs, exportLamportKey } from "@/lib/vault";
import { formatBytes, shortHex } from "@/lib/crypto/hex";
import { keccak_256 } from "@noble/hashes/sha3.js";
import { Button, Notice } from "@/components/layout/Page";
import { WalletBar } from "@/components/web3/WalletBar";

const clock = () => performance.now();

function importKey(json: string): LamportKey {
  const j = JSON.parse(json);
  if (j.kind !== "osrom-lamport-keccak-v1" || !Array.isArray(j.secrets) || j.secrets.length !== 512) throw new Error("Not an OSROM one-time key file.");
  const secrets = j.secrets.map((s: string) => hexToBytes(s as Hex));
  const leaves = secrets.map((s: Uint8Array) => keccak_256(s));
  const packed = new Uint8Array(512 * 32);
  leaves.forEach((l: Uint8Array, i: number) => packed.set(l, i * 32));
  const root = keccak_256(packed);
  if (toHex(root) !== j.root) throw new Error("Key file is corrupted: its secrets do not hash to its root.");
  return { secrets, leaves, root };
}

function save(name: string, text: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

export function VaultTool() {
  const { address, chain } = useAccount();
  const vault = chain ? VAULT_ADDRESS[chain.id] : undefined;

  // ---- local, always-available demonstration
  const [key, setKey] = useState<LamportKey | null>(null);
  const [next, setNext] = useState<LamportKey | null>(null);
  const [usedRoots, setUsedRoots] = useState<Set<string>>(new Set());
  const [target, setTarget] = useState("0x000000000000000000000000000000000000dEaD");
  const [value, setValue] = useState("0");
  const [data, setData] = useState("0x");
  const [demo, setDemo] = useState<{ digest: Hex; sig: LamportSignature; valid: boolean; ms: number } | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const reads = useReadContracts({
    contracts: vault
      ? [
          { address: vault, abi: osromVaultAbi, functionName: "owner" },
          { address: vault, abi: osromVaultAbi, functionName: "pqRoot" },
          { address: vault, abi: osromVaultAbi, functionName: "nonce" },
        ]
      : [],
    query: { enabled: !!vault },
  });
  const [owner, pqRoot, nonce] = (reads.data ?? []).map((r) => r.result) as [Address | undefined, Hex | undefined, bigint | undefined];

  const { writeContract, data: txHash, isPending, error: writeErr, reset } = useWriteContract();
  const receipt = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: !!txHash } });
  // The key is spent whenever the PQ signature is valid; the inner call may still have failed.
  const executed = receipt.data
    ? parseEventLogs({ abi: osromVaultAbi, eventName: "Executed", logs: receipt.data.logs })[0]?.args
    : undefined;
  useEffect(() => {
    if (receipt.data) reads.refetch();
  }, [receipt.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const keyMatchesChain = key && pqRoot ? toHex(key.root) === pqRoot : false;

  const signOperation = () => {
    setErr(null);
    try {
      if (!key) throw new Error("Generate or import the current one-time key first.");
      if (usedRoots.has(toHex(key.root))) throw new Error("This one-time key has already signed. Signing a second message would reveal enough secrets to forge signatures. Use the next key.");
      if (!isAddress(target)) throw new Error("Target must be a valid address.");
      if (!/^0x([0-9a-fA-F]{2})*$/.test(data)) throw new Error("Calldata must be even-length hex starting with 0x.");
      const nxt = next ?? generateLamportKey();
      setNext(nxt);
      const digest = operationDigest({
        chainId: chain?.id ?? 46630,
        vault: vault ?? "0x0000000000000000000000000000000000000000",
        nonce: nonce ?? 0n,
        target: target as Address,
        value: parseEther(value || "0"),
        data: data as Hex,
        nextPqRoot: toHex(nxt.root),
      });
      const t0 = clock();
      const sig = lamportSign(key, hexToBytes(digest));
      const valid = lamportVerify(key.root, hexToBytes(digest), sig);
      setDemo({ digest, sig, valid, ms: clock() - t0 });
      setUsedRoots((u) => new Set(u).add(toHex(key.root)));
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  const submit = () => {
    if (!vault || !demo || !next) return;
    const [revealed, complement] = sigToArgs(demo.sig);
    reset();
    writeContract({
      address: vault,
      abi: osromVaultAbi,
      functionName: "execute",
      args: [target as Address, parseEther(value || "0"), data as Hex, toHex(next.root), revealed as never, complement as never],
    });
  };

  const advance = () => {
    setKey(next);
    setNext(null);
    setDemo(null);
  };

  return (
    <div className="space-y-12">
      <Notice tone="warn" title="Experimental. Do not hold value in this account.">
        OSROMVault is an unaudited research prototype. Its constructor refuses Robinhood Chain mainnet (4663) and it caps its balance at 0.1 ETH. Losing your one-time key file means losing control of the vault: there is deliberately no classical bypass.
      </Notice>

      <section className="space-y-5">
        <h2 className="heading text-h3">How authorisation works</h2>
        <div className="prose-osrom text-silver">
          <p>
            Each operation needs two signatures. Your wallet signs the transaction with ECDSA, as usual. A Lamport one-time signature over keccak256 signs the operation digest, and the contract verifies it on-chain. Lamport signatures rely only on hash preimage resistance, which Shor&apos;s algorithm does not affect.
          </p>
          <p>
            A Lamport key may sign exactly once. Every operation therefore names the root of the next key, and the contract rotates to it. In the Foundry test suite, one execution costs about 373,000 gas before calldata, and the signature adds 16 KiB of calldata. ML-DSA verification on-chain is not implemented: see Research.
          </p>
        </div>
      </section>

      <section className="space-y-6">
        <h2 className="heading text-h3">One-time keys</h2>
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => { setKey(generateLamportKey()); setNext(null); setDemo(null); }}>Generate current key</Button>
          <label className="inline-flex h-11 cursor-pointer items-center border border-rule px-5 text-[0.9rem] text-white hover:border-silver">
            Import key file
            <input
              type="file"
              accept="application/json"
              className="sr-only"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  setKey(importKey(await f.text()));
                  setNext(null);
                  setDemo(null);
                  setErr(null);
                } catch (x) {
                  setErr((x as Error).message);
                }
              }}
            />
          </label>
          {key && (
            <Button variant="ghost" onClick={() => save(`osrom-vault-key-${toHex(key.root).slice(2, 10)}.json`, exportLamportKey(key))}>
              Save current key file
            </Button>
          )}
        </div>
        {key && (
          <dl className="grid gap-6 md:grid-cols-3">
            <div className="border-t border-rule pt-2">
              <dt className="text-label text-steel">Current root</dt>
              <dd className="data mt-1 text-white">{shortHex(toHex(key.root))}</dd>
            </div>
            <div className="border-t border-rule pt-2">
              <dt className="text-label text-steel">Secret material</dt>
              <dd className="data mt-1 text-white">512 × 32 B = {formatBytes(512 * 32)}</dd>
            </div>
            <div className="border-t border-rule pt-2">
              <dt className="text-label text-steel">Status</dt>
              <dd className={`data mt-1 ${usedRoots.has(toHex(key.root)) ? "text-warn" : "text-violet"}`}>{usedRoots.has(toHex(key.root)) ? "Used. Do not sign again." : "Unused"}</dd>
            </div>
          </dl>
        )}
      </section>

      <section className="space-y-6">
        <h2 className="heading text-h3">Sign an operation</h2>
        <div className="grid gap-6 md:grid-cols-3">
          <label className="block">
            <span className="text-[0.875rem] text-steel">Target</span>
            <input className="field data" value={target} onChange={(e) => { setTarget(e.target.value); setDemo(null); }} spellCheck={false} />
          </label>
          <label className="block">
            <span className="text-[0.875rem] text-steel">Value (ETH)</span>
            <input className="field data" value={value} inputMode="decimal" onChange={(e) => { setValue(e.target.value); setDemo(null); }} />
          </label>
          <label className="block">
            <span className="text-[0.875rem] text-steel">Calldata</span>
            <input className="field data" value={data} onChange={(e) => { setData(e.target.value); setDemo(null); }} spellCheck={false} />
          </label>
        </div>
        <Button disabled={!key} onClick={signOperation}>
          Sign with the one-time key
        </Button>
        {demo && (
          <div className="space-y-3" aria-live="polite">
            <p className="data text-silver">Digest {shortHex(demo.digest, 14, 10)}, nonce {String(nonce ?? 0n)}, chain {chain?.id ?? "46630 (assumed)"}</p>
            <p className="data text-silver">
              Signature {formatBytes(512 * 32)} (256 revealed secrets + 256 complementary leaves). Signed and verified in {demo.ms.toFixed(1)} ms.
            </p>
            <p className={demo.valid ? "text-violet" : "text-fail"}>{demo.valid ? "Verified locally with the same algorithm the contract runs." : "Local verification failed."}</p>
            {next && (
              <div className="flex flex-wrap items-center gap-3">
                <Button variant="ghost" onClick={() => save(`osrom-vault-key-${toHex(next.root).slice(2, 10)}.json`, exportLamportKey(next))}>
                  Save next key file ({shortHex(toHex(next.root))})
                </Button>
                <span className="text-[0.875rem] text-steel">Save it before submitting: the vault will only accept the next key.</span>
              </div>
            )}
          </div>
        )}
      </section>

      <section className="space-y-6">
        <h2 className="heading text-h3">Submit to a deployed vault</h2>
        <WalletBar />
        {!vault ? (
          <p className="max-w-[64ch] text-steel">
            No OSROMVault is configured for {chain?.name ?? "the connected network"}. Deploy one to a local Anvil node or Robinhood Chain testnet with <code className="data text-white">forge script script/Deploy.s.sol</code> and set <code className="data text-white">NEXT_PUBLIC_VAULT_&lt;chainId&gt;</code>. Instructions are in the docs.
          </p>
        ) : (
          <>
            <dl className="grid gap-6 md:grid-cols-3">
              {[
                ["Vault", shortHex(vault)],
                ["Owner", owner ? `${shortHex(owner, 6, 4)}${address && owner.toLowerCase() === address.toLowerCase() ? " (you)" : ""}` : "…"],
                ["On-chain root and nonce", pqRoot ? `${shortHex(pqRoot)}, ${String(nonce)}` : "…"],
              ].map(([k, v]) => (
                <div key={k} className="border-t border-rule pt-2">
                  <dt className="text-label text-steel">{k}</dt>
                  <dd className="data mt-1 text-white">{v}</dd>
                </div>
              ))}
            </dl>
            {key && !keyMatchesChain && <p className="text-warn">Your current key does not match the vault&apos;s root. Import the key file whose root is {pqRoot ? shortHex(pqRoot) : "shown above"}.</p>}
            <div className="flex flex-wrap gap-3">
              <Button disabled={!demo?.valid || !keyMatchesChain || isPending || !owner || owner.toLowerCase() !== address?.toLowerCase()} onClick={submit}>
                {isPending ? "Confirm in your wallet…" : "Execute operation"}
              </Button>
              {receipt.data?.status === "success" && (
                <Button variant="ghost" onClick={advance}>
                  Make the next key current
                </Button>
              )}
            </div>
            <div aria-live="polite">
              {writeErr && <p className="text-fail">{writeErr.message.split("\n")[0]}</p>}
              {txHash && (
                <p className="data text-silver">
                  <a className="underline decoration-steel" href={explorerTx(chain, txHash)} target="_blank" rel="noopener noreferrer">
                    {shortHex(txHash)}
                  </a>{" "}
                  {receipt.isLoading
                    ? "pending…"
                    : receipt.data
                      ? receipt.data.status === "success"
                        ? executed?.success === false
                          ? `key spent, but the call to the target failed (gas used ${receipt.data.gasUsed})`
                          : `executed, gas used ${receipt.data.gasUsed}`
                        : "reverted"
                      : ""}
                </p>
              )}
              {receipt.data?.status === "reverted" && (
                <p className="text-warn">
                  The transaction reverted, so the key was not spent, but its signature is now public. Re-submit only this exact operation.
                  Never sign a different operation with this key: two signatures from one Lamport key let anyone forge a third.
                </p>
              )}
            </div>
          </>
        )}
      </section>

      {err && (
        <Notice tone="fail" title="Operation refused">
          {err}
        </Notice>
      )}
    </div>
  );
}
