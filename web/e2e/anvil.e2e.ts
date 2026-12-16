/**
 * End-to-end test against a real EVM (anvil): deploys the compiled contracts and drives them with the
 * same TypeScript code the web app uses. Proves that browser-side digests, Lamport signatures and
 * ML-DSA proofs agree with the deployed Solidity.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  bytesToHex,
  createPublicClient,
  createWalletClient,
  hexToBytes,
  http,
  keccak256,
  parseEther,
  toHex,
  type Address,
  type Hex,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { foundry } from "viem/chains";
import { ml_dsa44 } from "@noble/post-quantum/ml-dsa.js";
import { osromIdentityAbi } from "@/lib/abi/OSROMIdentity";
import { osromVaultAbi } from "@/lib/abi/OSROMVault";
import { bindingDigest } from "@/lib/identity";
import { generateLamportKey, lamportSign } from "@/lib/crypto/lamport";
import { operationDigest, sigToArgs } from "@/lib/vault";
import { ALG_ID } from "@/lib/crypto/algIds";

const PORT = 8547;
const RPC = `http://127.0.0.1:${PORT}`;
// anvil's first two well-known development keys (public test keys, no value)
const DEPLOYER = privateKeyToAccount("0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80");
const OTHER = privateKeyToAccount("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");

const out = path.resolve(import.meta.dirname, "..", "..", "contracts", "out");
const bytecode = (name: string) => JSON.parse(fs.readFileSync(path.join(out, `${name}.sol`, `${name}.json`), "utf8")).bytecode.object as Hex;

function anvilBin() {
  if (process.env.ANVIL_BIN) return process.env.ANVIL_BIN;
  const home = path.join(os.homedir(), ".foundry", "bin", process.platform === "win32" ? "anvil.exe" : "anvil");
  return fs.existsSync(home) ? home : "anvil";
}

let anvil: ChildProcess;
const pub = createPublicClient({ chain: foundry, transport: http(RPC) });
const wallet = createWalletClient({ chain: foundry, transport: http(RPC), account: DEPLOYER });
const walletOther = createWalletClient({ chain: foundry, transport: http(RPC), account: OTHER });

async function deploy(name: string, abi: readonly unknown[], args: unknown[] = []) {
  const hash = await wallet.deployContract({ abi, bytecode: bytecode(name), args } as never);
  const r = await pub.waitForTransactionReceipt({ hash });
  expect(r.status).toBe("success");
  return r.contractAddress as Address;
}

beforeAll(async () => {
  anvil = spawn(anvilBin(), ["--port", String(PORT), "--silent"], { stdio: "ignore" });
  for (let i = 0; i < 60; i++) {
    try {
      await pub.getChainId();
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 250));
    }
  }
  throw new Error("anvil did not start");
});

afterAll(() => {
  anvil?.kill();
});

describe("OSROMIdentity on a live EVM", () => {
  it("registers an ML-DSA-44 key with a proof that verifies off-chain", async () => {
    const identity = await deploy("OSROMIdentity", osromIdentityAbi);
    const kp = ml_dsa44.keygen();
    const pk = bytesToHex(kp.publicKey);
    const alg = ALG_ID["ML-DSA-44"];

    const local = bindingDigest({ chainId: foundry.id, contract: identity, account: DEPLOYER.address, algorithm: alg, publicKey: pk, version: 1n });
    const onchain = await pub.readContract({ address: identity, abi: osromIdentityAbi, functionName: "bindingDigest", args: [DEPLOYER.address, alg, keccak256(pk), 1n] });
    expect(local).toBe(onchain);

    const proof = ml_dsa44.sign(hexToBytes(local), kp.secretKey);
    const hash = await wallet.writeContract({ address: identity, abi: osromIdentityAbi, functionName: "register", args: [alg, pk, bytesToHex(proof)] });
    const receipt = await pub.waitForTransactionReceipt({ hash });
    expect(receipt.status).toBe("success");

    const [version, rec] = await pub.readContract({ address: identity, abi: osromIdentityAbi, functionName: "activeKey", args: [DEPLOYER.address] });
    expect(version).toBe(1n);
    expect(rec.commitment).toBe(keccak256(pk));
    expect(await pub.readContract({ address: identity, abi: osromIdentityAbi, functionName: "isActiveKey", args: [DEPLOYER.address, pk] })).toBe(true);

    // A third party re-verifies the proof purely from the event log.
    const [log] = await pub.getContractEvents({ address: identity, abi: osromIdentityAbi, eventName: "KeyRegistered", fromBlock: 0n });
    const a = log.args;
    const digest = bindingDigest({ chainId: foundry.id, contract: identity, account: a.account!, algorithm: a.algorithm!, publicKey: a.publicKey!, version: a.version! });
    expect(ml_dsa44.verify(hexToBytes(a.possessionProof!), hexToBytes(digest), hexToBytes(a.publicKey!))).toBe(true);

    // Rotation and revocation
    const kp2 = ml_dsa44.keygen();
    await pub.waitForTransactionReceipt({ hash: await wallet.writeContract({ address: identity, abi: osromIdentityAbi, functionName: "rotate", args: [alg, bytesToHex(kp2.publicKey), "0x"] }) });
    expect((await pub.readContract({ address: identity, abi: osromIdentityAbi, functionName: "keyAt", args: [DEPLOYER.address, 1n] })).status).toBe(2); // Rotated
    await pub.waitForTransactionReceipt({ hash: await wallet.writeContract({ address: identity, abi: osromIdentityAbi, functionName: "revoke" }) });
    expect(await pub.readContract({ address: identity, abi: osromIdentityAbi, functionName: "activeVersion", args: [DEPLOYER.address] })).toBe(0n);
  });
});

describe("OSROMVault on a live EVM", () => {
  it("executes with a browser-generated Lamport signature and rejects replays", async () => {
    let key = generateLamportKey();
    const vault = await deploy("OSROMVault", osromVaultAbi, [DEPLOYER.address, toHex(key.root)]);
    await pub.waitForTransactionReceipt({ hash: await wallet.sendTransaction({ to: vault, value: parseEther("0.05") }) });

    const recipient = "0x000000000000000000000000000000000000bEEF" as Address;
    for (let round = 0; round < 2; round++) {
      const next = generateLamportKey();
      const nonce = await pub.readContract({ address: vault, abi: osromVaultAbi, functionName: "nonce" });
      const params = { chainId: foundry.id, vault, nonce, target: recipient, value: parseEther("0.001"), data: "0x" as Hex, nextPqRoot: toHex(next.root) };
      const local = operationDigest(params);
      const onchain = await pub.readContract({ address: vault, abi: osromVaultAbi, functionName: "operationDigest", args: [recipient, params.value, "0x", params.nextPqRoot] });
      expect(local).toBe(onchain);

      const [rev, comp] = sigToArgs(lamportSign(key, hexToBytes(local)));
      const args = [recipient, params.value, "0x", params.nextPqRoot, rev, comp] as never;

      // Valid PQ signature but wrong ECDSA sender: rejected.
      await expect(walletOther.writeContract({ address: vault, abi: osromVaultAbi, functionName: "execute", args })).rejects.toThrow();

      const hash = await wallet.writeContract({ address: vault, abi: osromVaultAbi, functionName: "execute", args });
      const r = await pub.waitForTransactionReceipt({ hash });
      expect(r.status).toBe("success");
      console.log(`  vault execute round ${round}: gasUsed=${r.gasUsed} (includes ~16 KiB calldata)`);

      // Replaying the same signature with the old key: rejected.
      await expect(wallet.writeContract({ address: vault, abi: osromVaultAbi, functionName: "execute", args })).rejects.toThrow();
      key = next;
    }
    expect(await pub.getBalance({ address: recipient })).toBe(parseEther("0.002"));
    expect(await pub.readContract({ address: vault, abi: osromVaultAbi, functionName: "pqRoot" })).toBe(toHex(key.root));
  });
});
