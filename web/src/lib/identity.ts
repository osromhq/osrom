import { hashTypedData, keccak256, type Address, type Hex } from "viem";

/** Mirror of OSROMIdentity.bindingDigest — computed locally and cross-checked against the contract. */
export function bindingDigest(p: { chainId: number; contract: Address; account: Address; algorithm: number; publicKey: Hex; version: bigint }): Hex {
  return hashTypedData({
    domain: { name: "OSROMIdentity", version: "1", chainId: p.chainId, verifyingContract: p.contract },
    types: {
      PQKeyBinding: [
        { name: "account", type: "address" },
        { name: "algorithm", type: "uint16" },
        { name: "commitment", type: "bytes32" },
        { name: "version", type: "uint256" },
      ],
    },
    primaryType: "PQKeyBinding",
    message: { account: p.account, algorithm: p.algorithm, commitment: keccak256(p.publicKey), version: p.version },
  });
}

export const STATUS_NAMES = ["None", "Active", "Rotated", "Revoked"] as const;
