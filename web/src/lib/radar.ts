import {
  getAddress,
  isAddress,
  keccak256,
  recoverPublicKey,
  serializeTransaction,
  type Address,
  type Chain,
  type Hash,
  type Hex,
  type Transaction,
  type TransactionSerializable,
} from "viem";
import { publicKeyToAddress } from "viem/accounts";
import { publicClient } from "./network";

export type AccountKind = "eoa" | "contract" | "delegated-eoa";

export type RadarFacts = {
  address: Address;
  chain: Chain;
  kind: AccountKind;
  outgoingCount: number; // EOA nonce = number of transactions it has sent
  balanceWei: bigint;
  delegateTo?: Address;
};

export type RecoveredKey = { publicKey: Hex; txHash: Hash; source: "explorer" | "manual" };

export type Finding = { title: string; body: string; tone: "neutral" | "warn" | "fail" | "ok" };

export type RadarReport = {
  exposure: "exposed" | "not-observed" | "not-applicable";
  exposureText: string;
  assumptions: Finding[];
  risks: Finding[];
  migration: string[];
  confidence: "high" | "medium" | "low";
  limitations: string[];
};

export function parseAddress(input: string): Address {
  const s = input.trim();
  if (!isAddress(s, { strict: false })) throw new Error("That is not a valid EVM address. It should be 0x followed by 40 hexadecimal characters.");
  return getAddress(s);
}

export async function gatherFacts(address: Address, chain: Chain): Promise<RadarFacts> {
  const c = publicClient(chain);
  const [code, nonce, balance] = await Promise.all([
    c.getCode({ address }),
    c.getTransactionCount({ address }),
    c.getBalance({ address }),
  ]);
  let kind: AccountKind = "eoa";
  let delegateTo: Address | undefined;
  if (code && code !== "0x") {
    // EIP-7702: an EOA whose code is 0xef0100 || delegate address
    if (code.toLowerCase().startsWith("0xef0100") && code.length === 2 + 46) {
      kind = "delegated-eoa";
      delegateTo = getAddress(`0x${code.slice(8)}`);
    } else kind = "contract";
  }
  return { address, chain, kind, outgoingCount: nonce, balanceWei: balance, delegateTo };
}

/** Pure assessment from on-chain facts. No scores: categorical, with reasons. */
export function assess(f: RadarFacts, recovered?: RecoveredKey | null): RadarReport {
  const limitations = [
    `Only ${f.chain.name} was read. The same key controls this address on every EVM network; a transaction on any of them exposes it.`,
    "Off-chain signatures (logins, permits, typed-data approvals) also reveal the public key and are not visible on-chain.",
    "The analysis depends on the RPC endpoint's answers, which were not independently verified.",
  ];

  if (f.kind === "contract") {
    return {
      exposure: "not-applicable",
      exposureText:
        "This is a smart contract. It has no private key of its own. Its security depends on its code and on whoever is authorised to control it, such as owners, multisig signers or upgrade admins, whose keys are usually ECDSA.",
      assumptions: [
        { title: "Authorisation logic", body: "Defined by the contract's code. Read it to find which keys can move funds or upgrade it.", tone: "neutral" },
        { title: "Controller keys", body: "If the controllers are EOAs, the ECDSA exposure analysis applies to each of them. Analyse those addresses too.", tone: "warn" },
      ],
      risks: [
        { title: "Upgrade and admin keys", body: "A quantum adversary who derives an admin's private key could act as that admin, including upgrading code if the contract allows it.", tone: "warn" },
      ],
      migration: [
        "List every key with authority over the contract and analyse each address.",
        "Prefer authorisation that can be rotated without moving assets.",
        "Track account-abstraction and protocol proposals for post-quantum signature verification.",
      ],
      confidence: "medium",
      limitations: ["Contract internals and controllers were not analysed.", ...limitations.slice(2)],
    };
  }

  const exposed = f.outgoingCount > 0 || !!recovered;
  const delegated = f.kind === "delegated-eoa";

  const assumptions: Finding[] = [
    { title: "ECDSA over secp256k1", body: "Transactions are authorised by an elliptic-curve signature. Security assumes the discrete logarithm problem on secp256k1 is hard. Shor's algorithm breaks that assumption on a large fault-tolerant quantum computer.", tone: "warn" },
    { title: "keccak256 address derivation", body: "The address is a hash of the public key. Grover's algorithm only gives a quadratic speed-up against hashes, so the hash itself is not the weak point.", tone: "neutral" },
  ];
  if (delegated)
    assumptions.push({ title: "EIP-7702 delegation", body: `Code is delegated to ${f.delegateTo}. The original ECDSA key can still sign for this account, so delegation does not remove ECDSA exposure.`, tone: "warn" });

  const risks: Finding[] = exposed
    ? [
        { title: "Key derivation from the public key", body: "Because the public key is visible, a future adversary with a cryptographically relevant quantum computer could compute the private key and sign as this account. No such computer is known to exist today.", tone: "fail" },
        { title: "Long-lived balances", body: "Assets held at an exposed address stay exposed until they are moved to an account with a different authorisation scheme.", tone: "warn" },
      ]
    : [
        { title: "Exposure on first use", body: "The first transaction this address sends will reveal its public key. Until then an attacker would need to invert keccak256, which quantum algorithms do not make practical.", tone: "warn" },
        { title: "Mempool window", body: "Once a transaction is broadcast, the key is visible before inclusion. A sufficiently fast quantum attacker could, in principle, race it.", tone: "neutral" },
      ];

  return {
    exposure: exposed ? "exposed" : "not-observed",
    exposureText: exposed
      ? recovered
        ? `Exposed. The public key was recovered from transaction ${recovered.txHash} and matches this address.`
        : `Exposed. This address has sent ${f.outgoingCount.toLocaleString("en-US")} transaction${f.outgoingCount === 1 ? "" : "s"} on ${f.chain.name}. Each signature allows anyone to recover its public key.`
      : `No outgoing transactions on ${f.chain.name}. That does not prove the key is unexposed: see the limitations below.`,
    assumptions,
    risks,
    migration: [
      "Avoid reusing exposed addresses for long-term holdings; new addresses expose nothing until they send.",
      "Publish a post-quantum public key now (OSROM Identity) so applications can bind future authorisation to it.",
      "Follow account-abstraction designs that let a smart account verify post-quantum or hybrid signatures, and plan a migration path for assets.",
      "Use ML-KEM (or hybrid X25519 + ML-KEM) for any long-lived encrypted data, which is exposed to harvest-now-decrypt-later collection today.",
    ],
    confidence: exposed ? "high" : "low",
    limitations,
  };
}

// ------------------------------------------------------------------ public-key recovery

function toSerializable(tx: Transaction): TransactionSerializable {
  const base = { to: tx.to ?? undefined, nonce: tx.nonce, value: tx.value, data: tx.input, gas: tx.gas, ...(tx.chainId !== undefined ? { chainId: tx.chainId } : {}) } as { chainId: number } & Record<string, unknown>;
  switch (tx.type) {
    case "legacy":
      return { ...base, type: "legacy", gasPrice: tx.gasPrice };
    case "eip2930":
      return { ...base, type: "eip2930", gasPrice: tx.gasPrice, accessList: tx.accessList };
    case "eip1559":
      return { ...base, type: "eip1559", maxFeePerGas: tx.maxFeePerGas, maxPriorityFeePerGas: tx.maxPriorityFeePerGas, accessList: tx.accessList };
    case "eip7702":
      return { ...base, type: "eip7702", maxFeePerGas: tx.maxFeePerGas, maxPriorityFeePerGas: tx.maxPriorityFeePerGas, accessList: tx.accessList, authorizationList: tx.authorizationList };
    default:
      throw new Error(`Transaction type "${tx.type}" is not supported for public-key recovery.`);
  }
}

export async function recoverFromTx(chain: Chain, hash: Hash, expected: Address): Promise<Hex> {
  const tx = await publicClient(chain).getTransaction({ hash });
  if (getAddress(tx.from) !== expected) throw new Error("That transaction was not sent by this address.");
  const unsigned = serializeTransaction(toSerializable(tx));
  const yParity = tx.yParity ?? (tx.v !== undefined ? Number((tx.v - (tx.chainId ? BigInt(tx.chainId) * 2n + 35n : 27n)) & 1n) : 0);
  const pub = await recoverPublicKey({ hash: keccak256(unsigned), signature: { r: tx.r, s: tx.s, yParity } });
  if (publicKeyToAddress(pub) !== expected) throw new Error("Recovered key does not match the address; the transaction format may be unsupported.");
  return pub;
}

/** Finds one transaction sent by the address via the network's Blockscout API, if reachable. */
export async function findOutgoingTx(chain: Chain, address: Address): Promise<Hash | null> {
  const api = chain.blockExplorers?.default.url;
  if (!api || !/blockscout|explorer\.testnet\.chain\.robinhood/.test(api)) return null;
  const r = await fetch(`${api}/api/v2/addresses/${address}/transactions?filter=from`, { signal: AbortSignal.timeout(10_000) });
  if (!r.ok) return null;
  const j = (await r.json()) as { items?: { hash: Hash; from?: { hash: string } }[] };
  const hit = j.items?.find((t) => t.from?.hash?.toLowerCase() === address.toLowerCase());
  return hit?.hash ?? null;
}
