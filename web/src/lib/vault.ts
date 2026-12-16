import { encodeAbiParameters, keccak256, toHex, type Address, type Hex } from "viem";
import type { LamportKey, LamportSignature } from "./crypto/lamport";

export const OPERATION_TYPEHASH = keccak256(
  toHex(
    "OSROMVault.Operation(uint256 chainId,address vault,uint256 nonce,address target,uint256 value,bytes32 dataHash,bytes32 nextPqRoot)",
  ),
);
export const RECOVERY_TYPEHASH = keccak256(
  toHex("OSROMVault.Recovery(uint256 chainId,address vault,uint256 nonce,address newOwner,bytes32 nextPqRoot)"),
);

/** Mirror of OSROMVault.operationDigest. Checked against the contract in scripts/e2e-anvil.mjs. */
export function operationDigest(p: { chainId: number; vault: Address; nonce: bigint; target: Address; value: bigint; data: Hex; nextPqRoot: Hex }): Hex {
  return keccak256(
    encodeAbiParameters(
      [
        { type: "bytes32" },
        { type: "uint256" },
        { type: "address" },
        { type: "uint256" },
        { type: "address" },
        { type: "uint256" },
        { type: "bytes32" },
        { type: "bytes32" },
      ],
      [OPERATION_TYPEHASH, BigInt(p.chainId), p.vault, p.nonce, p.target, p.value, keccak256(p.data), p.nextPqRoot],
    ),
  );
}

export function sigToArgs(sig: LamportSignature): [readonly Hex[], readonly Hex[]] {
  return [sig.revealed.map((b) => toHex(b)), sig.complement.map((b) => toHex(b))];
}

/** Serialises a one-time key so the user can store it. Contains secrets in plain text. */
export function exportLamportKey(key: LamportKey) {
  return JSON.stringify({ kind: "osrom-lamport-keccak-v1", root: toHex(key.root), secrets: key.secrets.map((s) => toHex(s)) });
}
