import { describe, expect, it } from "vitest";
import { keccak256, recoverPublicKey, serializeTransaction, parseGwei } from "viem";
import { privateKeyToAccount, publicKeyToAddress } from "viem/accounts";
import { assess, parseAddress, type RadarFacts } from "../radar";
import { robinhood } from "../chains";

const base: RadarFacts = {
  address: "0x000000000000000000000000000000000000dEaD",
  chain: robinhood,
  kind: "eoa",
  outgoingCount: 0,
  balanceWei: 0n,
};

describe("radar assessment", () => {
  it("rejects malformed addresses", () => {
    expect(() => parseAddress("0x1234")).toThrow(/not a valid EVM address/);
    expect(parseAddress("0x000000000000000000000000000000000000dead")).toBe("0x000000000000000000000000000000000000dEaD");
  });

  it("an EOA that has sent transactions is exposed with high confidence", () => {
    const r = assess({ ...base, outgoingCount: 3 });
    expect(r.exposure).toBe("exposed");
    expect(r.confidence).toBe("high");
  });

  it("an unused EOA is never called safe", () => {
    const r = assess(base);
    expect(r.exposure).toBe("not-observed");
    expect(r.confidence).toBe("low");
    expect(JSON.stringify(r)).not.toMatch(/quantum-safe|quantum safe|secure/i);
    expect(r.limitations.length).toBeGreaterThan(1);
  });

  it("contracts are not given an ECDSA verdict", () => {
    expect(assess({ ...base, kind: "contract" }).exposure).toBe("not-applicable");
  });

  it("no numeric score anywhere", () => {
    const r = assess({ ...base, outgoingCount: 1 });
    expect(Object.keys(r)).not.toContain("score");
  });
});

describe("public-key recovery from a signed transaction (the mechanism Radar relies on)", () => {
  it("recovers the signer's key from an EIP-1559 transaction", async () => {
    const acct = privateKeyToAccount("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");
    const tx = { type: "eip1559" as const, chainId: 4663, nonce: 0, to: acct.address, value: 1n, gas: 21000n, maxFeePerGas: parseGwei("1"), maxPriorityFeePerGas: 0n };
    const signed = await acct.signTransaction(tx);
    const { parseTransaction } = await import("viem");
    const p = parseTransaction(signed);
    const pub = await recoverPublicKey({ hash: keccak256(serializeTransaction(tx)), signature: { r: p.r!, s: p.s!, yParity: p.yParity! } });
    expect(publicKeyToAddress(pub)).toBe(acct.address);
    expect(pub).toBe(acct.publicKey);
  });
});
