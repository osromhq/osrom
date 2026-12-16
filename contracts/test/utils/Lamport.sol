// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice Test-only Lamport-keccak key generation and signing. Secrets are derived from a seed so
///         tests are reproducible; never derive real keys this way.
library Lamport {
    function secret(uint256 seed, uint256 i, uint256 b) internal pure returns (bytes32) {
        return keccak256(abi.encode("osrom.test.lamport", seed, i, b));
    }

    function root(uint256 seed) internal pure returns (bytes32) {
        bytes32[512] memory leaves;
        for (uint256 i; i < 256; ++i) {
            leaves[2 * i] = keccak256(abi.encodePacked(secret(seed, i, 0)));
            leaves[2 * i + 1] = keccak256(abi.encodePacked(secret(seed, i, 1)));
        }
        return keccak256(abi.encodePacked(leaves));
    }

    function sign(uint256 seed, bytes32 digest)
        internal
        pure
        returns (bytes32[256] memory revealed, bytes32[256] memory complement)
    {
        uint256 d = uint256(digest);
        for (uint256 i; i < 256; ++i) {
            uint256 bit = (d >> (255 - i)) & 1;
            revealed[i] = secret(seed, i, bit);
            complement[i] = keccak256(abi.encodePacked(secret(seed, i, 1 - bit)));
        }
    }
}
