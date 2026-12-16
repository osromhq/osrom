// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title LamportKeccak (OSROMVerifier)
/// @notice On-chain verification of Lamport one-time signatures built on keccak256.
///
/// @dev Construction (Lamport, 1979), parameterised for a 256-bit message digest:
///   - Private key: 512 random 32-byte values sk[i][b], i in [0,256), b in {0,1}.
///   - Public leaves: pk[i][b] = keccak256(sk[i][b]).
///   - Public-key commitment ("root"): keccak256(pk[0][0] ‖ pk[0][1] ‖ … ‖ pk[255][1]).
///   - To sign digest d, for each bit i (most significant first) with value b,
///     reveal sk[i][b] and supply the opposite leaf pk[i][1-b].
///
/// Security rests only on keccak256 preimage resistance, which quantum algorithms (Grover)
/// weaken from 256 to roughly 128 bits; Shor's algorithm does not apply. Each key MUST sign
/// at most one message: signing two different digests reveals enough secrets to forge.
/// Callers are responsible for rotating to a fresh root after every use.
///
/// This is an experimental research component. It has not been audited.
library LamportKeccak {
    uint256 internal constant BITS = 256;

    /// @param digest   The 32-byte message digest that was signed.
    /// @param root     The signer's public-key commitment.
    /// @param revealed revealed[i] = sk[i][bit_i(digest)].
    /// @param complement complement[i] = pk[i][1 - bit_i(digest)].
    function verify(
        bytes32 digest,
        bytes32 root,
        bytes32[256] calldata revealed,
        bytes32[256] calldata complement
    ) internal pure returns (bool) {
        bytes32[512] memory leaves;
        uint256 d = uint256(digest);
        for (uint256 i; i < BITS; ++i) {
            uint256 bit = (d >> (255 - i)) & 1;
            bytes32 h = keccak256(abi.encodePacked(revealed[i]));
            if (bit == 0) {
                leaves[2 * i] = h;
                leaves[2 * i + 1] = complement[i];
            } else {
                leaves[2 * i] = complement[i];
                leaves[2 * i + 1] = h;
            }
        }
        return keccak256(abi.encodePacked(leaves)) == root;
    }
}
