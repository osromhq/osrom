import { createPublicClient, http, parseAbiItem, type Chain, type Hash } from "viem";
import { IDENTITY_ADDRESS } from "./chains";

export type ChainProbe =
  | {
      ok: true;
      chainId: number;
      chainIdMatches: boolean;
      blockNumber: bigint;
      blockTimestamp: bigint;
      gasPrice: bigint;
      latencyMs: number;
      identity: IdentityProbe;
      checkedAt: number;
    }
  | { ok: false; error: string; checkedAt: number };

export type IdentityProbe =
  | { state: "unconfigured" }
  | { state: "no-code"; address: `0x${string}` }
  | {
      state: "deployed";
      address: `0x${string}`;
      recent: { blockNumber: bigint; txHash: Hash; account: `0x${string}`; version: bigint }[];
      windowBlocks: bigint;
    }
  | { state: "error"; address: `0x${string}`; error: string };

const keyRegistered = parseAbiItem(
  "event KeyRegistered(address indexed account, uint256 indexed version, uint16 indexed algorithm, bytes32 commitment, bytes publicKey, bytes possessionProof)",
);

const clients = new Map<number, ReturnType<typeof createPublicClient>>();
export function publicClient(chain: Chain) {
  let c = clients.get(chain.id);
  if (!c) {
    c = createPublicClient({ chain, transport: http(undefined, { timeout: 10_000, retryCount: 0 }) });
    clients.set(chain.id, c);
  }
  return c;
}

function describeError(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (/fetch failed|Failed to fetch|NetworkError|ERR_/i.test(msg))
    return "The RPC endpoint could not be reached. It may be blocked by your network or DNS, rate-limited, or offline.";
  if (/timed? ?out/i.test(msg)) return "The RPC endpoint did not answer within 10 seconds.";
  if (/429|rate/i.test(msg)) return "The RPC endpoint is rate-limiting requests. Try again shortly or configure a provider RPC.";
  return msg.split("\n")[0].slice(0, 200);
}

/** Reads live network facts. Nothing is cached or inferred: a failure is reported as a failure. */
export async function probeChain(chain: Chain): Promise<ChainProbe> {
  const client = publicClient(chain);
  const t0 = performance.now();
  try {
    const chainId = await client.getChainId();
    const latencyMs = performance.now() - t0;
    const [block, gasPrice] = await Promise.all([client.getBlock({ blockTag: "latest" }), client.getGasPrice()]);
    const identity = await probeIdentity(chain, block.number);
    return {
      ok: true,
      chainId,
      chainIdMatches: chainId === chain.id,
      blockNumber: block.number,
      blockTimestamp: block.timestamp,
      gasPrice,
      latencyMs,
      identity,
      checkedAt: Date.now(),
    };
  } catch (e) {
    return { ok: false, error: describeError(e), checkedAt: Date.now() };
  }
}

async function probeIdentity(chain: Chain, head: bigint): Promise<IdentityProbe> {
  const address = IDENTITY_ADDRESS[chain.id];
  if (!address) return { state: "unconfigured" };
  const client = publicClient(chain);
  try {
    const code = await client.getCode({ address });
    if (!code || code === "0x") return { state: "no-code", address };
    const windowBlocks = 50_000n;
    const fromBlock = head > windowBlocks ? head - windowBlocks : 0n;
    const logs = await client.getLogs({ address, event: keyRegistered, fromBlock, toBlock: head });
    return {
      state: "deployed",
      address,
      windowBlocks,
      recent: logs
        .slice(-8)
        .reverse()
        .map((l) => ({ blockNumber: l.blockNumber, txHash: l.transactionHash, account: l.args.account!, version: l.args.version! })),
    };
  } catch (e) {
    return { state: "error", address, error: describeError(e) };
  }
}
