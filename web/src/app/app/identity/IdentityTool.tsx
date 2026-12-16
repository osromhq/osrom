"use client";

import { useEffect, useMemo, useState } from "react";
import { bytesToHex, hexToBytes, keccak256, parseAbiItem, type Hex } from "viem";
import { useAccount, usePublicClient, useReadContract, useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { osromIdentityAbi } from "@/lib/abi/OSROMIdentity";
import { IDENTITY_ADDRESS, explorerTx, supportedChains } from "@/lib/chains";
import { ALG_ID, ALG_NAME_BY_ID, type AlgName } from "@/lib/crypto/algIds";
import type { SigName } from "@/lib/crypto/algorithms";
import { pq } from "@/lib/crypto/client";
import { bindingDigest, STATUS_NAMES } from "@/lib/identity";
import { shortHex } from "@/lib/crypto/hex";
import { Button, Notice } from "@/components/layout/Page";
import { HexField } from "@/components/app/Hex";
import { WalletBar } from "@/components/web3/WalletBar";

const SIG_ALGS: SigName[] = ["ML-DSA-44", "ML-DSA-65", "ML-DSA-87", "SLH-DSA-SHA2-128s", "SLH-DSA-SHA2-128f"];

type HistoryRow = { version: bigint; algorithm: number; commitment: Hex; txHash: Hex; blockNumber: bigint; event: "Registered" | "Revoked" };

export function IdentityTool() {
  const { address, chain, isConnected } = useAccount();
  const contract = chain ? IDENTITY_ADDRESS[chain.id] : undefined;
  const client = usePublicClient({ chainId: chain?.id });

  const [alg, setAlg] = useState<SigName>("ML-DSA-65");
  const [keys, setKeys] = useState<{ publicKey: Uint8Array; secretKey: Uint8Array } | null>(null);
  const [proof, setProof] = useState<{ digest: Hex; signature: Uint8Array; verified: boolean } | null>(null);
  const [ack, setAck] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryRow[] | null>(null);
  const [historyErr, setHistoryErr] = useState<string | null>(null);
  const [code, setCode] = useState<{ at: string; ok: boolean } | null>(null);
  const codeOk = contract && code?.at === `${chain?.id}:${contract}` ? code.ok : null;

  const enabled = !!contract && !!address && codeOk === true;

  const { data: active, refetch: refetchActive } = useReadContract({
    address: contract,
    abi: osromIdentityAbi,
    functionName: "activeKey",
    args: address ? [address] : undefined,
    query: { enabled },
  });
  const { data: count, refetch: refetchCount } = useReadContract({
    address: contract,
    abi: osromIdentityAbi,
    functionName: "keyCount",
    args: address ? [address] : undefined,
    query: { enabled },
  });

  const { writeContract, data: txHash, isPending: signing, error: writeError, reset } = useWriteContract();
  const receipt = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: !!txHash } });

  // Is there actually code at the configured address?
  useEffect(() => {
    if (!contract || !client) return;
    const at = `${chain?.id}:${contract}`;
    client
      .getCode({ address: contract })
      .then((c) => setCode({ at, ok: !!c && c !== "0x" }))
      .catch(() => setCode({ at, ok: false }));
  }, [contract, client, chain?.id]);

  // Registration history from events
  useEffect(() => {
    if (!enabled || !client || !address) return;
    let cancel = false;
    (async () => {
      try {
        setHistoryErr(null);
        const [reg, rev] = await Promise.all([
          client.getLogs({
            address: contract,
            event: parseAbiItem("event KeyRegistered(address indexed account, uint256 indexed version, uint16 indexed algorithm, bytes32 commitment, bytes publicKey, bytes possessionProof)"),
            args: { account: address },
            fromBlock: 0n,
          }),
          client.getLogs({ address: contract, event: parseAbiItem("event KeyRevoked(address indexed account, uint256 indexed version)"), args: { account: address }, fromBlock: 0n }),
        ]);
        if (cancel) return;
        const rows: HistoryRow[] = [
          ...reg.map((l) => ({ version: l.args.version!, algorithm: Number(l.args.algorithm), commitment: l.args.commitment!, txHash: l.transactionHash, blockNumber: l.blockNumber, event: "Registered" as const })),
          ...rev.map((l) => ({ version: l.args.version!, algorithm: 0, commitment: "0x" as Hex, txHash: l.transactionHash, blockNumber: l.blockNumber, event: "Revoked" as const })),
        ].sort((a, b) => Number(b.blockNumber - a.blockNumber));
        setHistory(rows);
      } catch (e) {
        if (!cancel) setHistoryErr(`Could not read registration events: ${(e as Error).message.split("\n")[0]}`);
      }
    })();
    return () => {
      cancel = true;
    };
  }, [enabled, client, address, contract, receipt.data]);

  useEffect(() => {
    if (receipt.data) {
      refetchActive();
      refetchCount();
    }
  }, [receipt.data, refetchActive, refetchCount]);

  const activeVersion = active?.[0] ?? 0n;
  const nextVersion = (count ?? 0n) + 1n;
  const pkHex = useMemo(() => (keys ? bytesToHex(keys.publicKey) : null), [keys]);

  const guard = async (label: string, fn: () => Promise<void>) => {
    setErr(null);
    setBusy(label);
    try {
      await fn();
    } catch (e) {
      setErr((e as Error).message.split("\n")[0]);
    } finally {
      setBusy(null);
    }
  };

  const makeProof = () =>
    guard("proof", async () => {
      if (!keys || !address || !chain || !contract || !pkHex) return;
      const algorithm = ALG_ID[alg as AlgName];
      const local = bindingDigest({ chainId: chain.id, contract, account: address, algorithm, publicKey: pkHex, version: nextVersion });
      if (client) {
        const onchain = await client.readContract({ address: contract, abi: osromIdentityAbi, functionName: "bindingDigest", args: [address, algorithm, keccak256(pkHex), nextVersion] });
        if (onchain !== local) throw new Error("The contract's binding digest differs from the locally computed one. Refusing to sign.");
      }
      const { signature } = await pq.sigSign(alg, hexToBytes(local), keys.secretKey);
      const { valid } = await pq.sigVerify(alg, signature, hexToBytes(local), keys.publicKey);
      setProof({ digest: local, signature, verified: valid });
    });

  const submit = (fn: "register" | "rotate") => {
    if (!contract || !pkHex || !proof) return;
    reset();
    writeContract({ address: contract, abi: osromIdentityAbi, functionName: fn, args: [ALG_ID[alg as AlgName], pkHex, bytesToHex(proof.signature)] });
  };

  const chainName = chain?.name ?? "this network";

  return (
    <div className="space-y-12">
      <WalletBar />

      <Notice tone="warn" title="Registering a key does not make your account quantum-resistant">
        Your account is still controlled by its ECDSA key. Registration publishes a post-quantum public key bound to your address, so applications and future account designs can require it. It is a commitment, not a protection by itself.
      </Notice>

      {isConnected && !contract && (
        <Notice title={`OSROMIdentity is not deployed on ${chainName}`}>
          No contract address is configured for chain {chain?.id}. You can still generate a key and a proof of possession below. To register, deploy the contract (see the docs) and set{" "}
          <code className="data text-white">NEXT_PUBLIC_IDENTITY_{chain?.id}</code>. Supported networks: {supportedChains.map((c) => c.name).join(", ")}.
        </Notice>
      )}
      {contract && codeOk === false && (
        <Notice tone="fail" title="No contract code at the configured address">
          {shortHex(contract)} on {chainName} has no bytecode, or the RPC could not be reached. Check the deployment and the RPC endpoint.
        </Notice>
      )}

      {enabled && (
        <section aria-labelledby="cur-h" className="grid gap-8 md:grid-cols-3">
          <h2 id="cur-h" className="sr-only">
            Current registry state
          </h2>
          <div className="border-t border-rule pt-2">
            <div className="text-label text-steel">Active key</div>
            <div className="data mt-1 text-white">{activeVersion === 0n ? "None" : `Version ${activeVersion}, ${ALG_NAME_BY_ID[active![1].algorithm] ?? active![1].algorithm}`}</div>
          </div>
          <div className="border-t border-rule pt-2">
            <div className="text-label text-steel">Commitment</div>
            <div className="data mt-1 text-white">{activeVersion === 0n ? "—" : shortHex(active![1].commitment)}</div>
          </div>
          <div className="border-t border-rule pt-2">
            <div className="text-label text-steel">Versions recorded</div>
            <div className="data mt-1 text-white">{(count ?? 0n).toString()}</div>
          </div>
        </section>
      )}

      <section aria-labelledby="key-h" className="space-y-6">
        <h2 id="key-h" className="heading text-h3">1. Post-quantum key</h2>
        <div className="flex flex-wrap items-end gap-4">
          <label className="block w-64">
            <span className="text-[0.875rem] text-steel">Algorithm</span>
            <select className="field" value={alg} onChange={(e) => { setAlg(e.target.value as SigName); setKeys(null); setProof(null); }}>
              {SIG_ALGS.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </label>
          <Button disabled={!!busy} onClick={() => guard("keygen", async () => { setProof(null); const k = await pq.sigKeygen(alg); setKeys(k); })}>
            {busy === "keygen" ? "Generating…" : keys ? "Generate a new key" : "Generate key"}
          </Button>
          <label className="text-[0.875rem] text-steel">
            or import a key pair exported from Verify
            <input
              type="file"
              accept="application/json"
              className="mt-1 block text-[0.875rem] file:mr-4 file:border file:border-rule file:bg-transparent file:px-3 file:py-1.5 file:text-white"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  const j = JSON.parse(await f.text());
                  if (!SIG_ALGS.includes(j.algorithm) || typeof j.publicKey !== "string" || typeof j.secretKey !== "string") throw new Error();
                  setAlg(j.algorithm);
                  setKeys({ publicKey: hexToBytes(`0x${j.publicKey.replace(/^0x/, "")}`), secretKey: hexToBytes(`0x${j.secretKey.replace(/^0x/, "")}`) });
                  setProof(null);
                } catch {
                  setErr("That file is not an OSROM key-pair export.");
                }
              }}
            />
          </label>
        </div>
        {keys && (
          <div className="grid gap-6 xl:grid-cols-2">
            <HexField label="Public key (will be published)" bytes={keys.publicKey} note={`Commitment keccak256: ${shortHex(keccak256(bytesToHex(keys.publicKey)))}`} />
            <HexField label="Secret key (never sent)" bytes={keys.secretKey} secret note="Export it from Verify if you need to keep it. OSROM does not store it." />
          </div>
        )}
      </section>

      <section aria-labelledby="proof-h" className="space-y-6">
        <h2 id="proof-h" className="heading text-h3">2. Proof of possession</h2>
        <p className="max-w-[64ch] text-[0.95rem] text-steel">
          Your post-quantum key signs an EIP-712 digest binding it to your address, the algorithm, the key commitment, version {nextVersion.toString()}, this chain and this contract. The proof is emitted on-chain for anyone to verify off-chain. The contract does not verify it.
        </p>
        <Button disabled={!keys || !enabled || !!busy} onClick={makeProof}>
          {busy === "proof" ? "Signing…" : "Create proof"}
        </Button>
        {!enabled && keys && <p className="text-[0.875rem] text-steel">Connect to a network where OSROMIdentity is deployed to create a proof bound to it.</p>}
        {proof && (
          <div className="space-y-4">
            <HexField label="Binding digest" bytes={hexToBytes(proof.digest)} />
            <HexField label={`${alg} signature over the digest`} bytes={proof.signature} />
            <p className={proof.verified ? "text-violet" : "text-fail"}>{proof.verified ? "Proof verified locally against the public key." : "Local verification failed. Do not submit."}</p>
          </div>
        )}
      </section>

      <section aria-labelledby="sub-h" className="space-y-6">
        <h2 id="sub-h" className="heading text-h3">3. Publish</h2>
        <label className="flex max-w-[64ch] items-start gap-3 text-[0.95rem]">
          <input type="checkbox" className="mt-1 size-4 accent-[var(--color-violet)]" checked={ack} onChange={(e) => setAck(e.target.checked)} />
          I understand this sends a transaction from my wallet, costs gas, is public and permanent, and does not by itself make my account quantum-resistant.
        </label>
        <div className="flex flex-wrap gap-3">
          {activeVersion === 0n ? (
            <Button disabled={!proof?.verified || !ack || signing || !enabled} onClick={() => submit("register")}>
              {signing ? "Confirm in your wallet…" : "Register key"}
            </Button>
          ) : (
            <Button disabled={!proof?.verified || !ack || signing || !enabled} onClick={() => submit("rotate")}>
              {signing ? "Confirm in your wallet…" : `Rotate to version ${nextVersion}`}
            </Button>
          )}
          {activeVersion !== 0n && (
            <Button
              variant="ghost"
              disabled={!ack || signing || !enabled}
              onClick={() => {
                if (!confirm(`Revoke version ${activeVersion}? Applications relying on it will stop accepting it.`)) return;
                reset();
                writeContract({ address: contract!, abi: osromIdentityAbi, functionName: "revoke" });
              }}
            >
              Revoke active key
            </Button>
          )}
        </div>

        <div aria-live="polite" className="space-y-2">
          {writeError && <p className="text-fail">{writeError.message.split("\n")[0]}</p>}
          {txHash && (
            <p className="data text-silver">
              Transaction{" "}
              <a className="underline decoration-steel" href={explorerTx(chain, txHash)} target="_blank" rel="noopener noreferrer">
                {shortHex(txHash)}
              </a>{" "}
              {receipt.isLoading && "pending…"}
              {receipt.data && (receipt.data.status === "success" ? `confirmed in block ${receipt.data.blockNumber}, gas used ${receipt.data.gasUsed}` : "reverted")}
              {receipt.error && `status unknown: ${receipt.error.message.split("\n")[0]}`}
            </p>
          )}
        </div>
      </section>

      {enabled && (
        <section aria-labelledby="hist-h">
          <h2 id="hist-h" className="heading text-h3">Registration history</h2>
          {historyErr && <p className="mt-3 text-fail">{historyErr}</p>}
          {history && history.length === 0 && <p className="mt-3 text-steel">No registrations for this account yet.</p>}
          {history && history.length > 0 && (
            <div className="prose-osrom max-w-none">
              <table>
                <thead>
                  <tr>
                    <th>Event</th>
                    <th>Version</th>
                    <th>Algorithm</th>
                    <th>Commitment</th>
                    <th>Block</th>
                    <th>Transaction</th>
                  </tr>
                </thead>
                <tbody className="data">
                  {history.map((h) => (
                    <tr key={h.txHash + h.event}>
                      <td>{h.event}</td>
                      <td>{h.version.toString()}</td>
                      <td>{h.event === "Registered" ? ALG_NAME_BY_ID[h.algorithm] ?? h.algorithm : "—"}</td>
                      <td>{h.event === "Registered" ? shortHex(h.commitment) : "—"}</td>
                      <td>{h.blockNumber.toString()}</td>
                      <td>
                        <a href={explorerTx(chain, h.txHash)} target="_blank" rel="noopener noreferrer">
                          {shortHex(h.txHash)}
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {active && activeVersion !== 0n && <p className="mt-3 text-[0.875rem] text-steel">Status of the active record: {STATUS_NAMES[active[1].status]}.</p>}
        </section>
      )}

      {err && (
        <Notice tone="fail" title="Operation failed">
          {err}
        </Notice>
      )}
    </div>
  );
}
