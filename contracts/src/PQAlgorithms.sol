// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title PQAlgorithms
/// @notice Fixed table of post-quantum algorithm identifiers and their public-key sizes.
/// @dev The table is immutable: there is no admin who can add or alter algorithms.
///      Sizes follow FIPS 203 (ML-KEM), FIPS 204 (ML-DSA) and FIPS 205 (SLH-DSA).
library PQAlgorithms {
    // FIPS 204 — ML-DSA (module-lattice digital signatures)
    uint16 internal constant ML_DSA_44 = 0x0001;
    uint16 internal constant ML_DSA_65 = 0x0002;
    uint16 internal constant ML_DSA_87 = 0x0003;

    // FIPS 205 — SLH-DSA (stateless hash-based signatures)
    uint16 internal constant SLH_DSA_SHA2_128S = 0x0010;
    uint16 internal constant SLH_DSA_SHA2_128F = 0x0011;
    uint16 internal constant SLH_DSA_SHAKE_128S = 0x0012;
    uint16 internal constant SLH_DSA_SHAKE_128F = 0x0013;
    uint16 internal constant SLH_DSA_SHA2_192S = 0x0014;
    uint16 internal constant SLH_DSA_SHA2_192F = 0x0015;
    uint16 internal constant SLH_DSA_SHAKE_192S = 0x0016;
    uint16 internal constant SLH_DSA_SHAKE_192F = 0x0017;
    uint16 internal constant SLH_DSA_SHA2_256S = 0x0018;
    uint16 internal constant SLH_DSA_SHA2_256F = 0x0019;
    uint16 internal constant SLH_DSA_SHAKE_256S = 0x001a;
    uint16 internal constant SLH_DSA_SHAKE_256F = 0x001b;

    // FIPS 203 — ML-KEM (module-lattice key encapsulation); encapsulation keys
    uint16 internal constant ML_KEM_512 = 0x0020;
    uint16 internal constant ML_KEM_768 = 0x0021;
    uint16 internal constant ML_KEM_1024 = 0x0022;

    /// @notice Expected public-key length in bytes, or 0 if the identifier is unknown.
    function publicKeyLength(uint16 algorithm) internal pure returns (uint256) {
        if (algorithm == ML_DSA_44) return 1312;
        if (algorithm == ML_DSA_65) return 1952;
        if (algorithm == ML_DSA_87) return 2592;
        if (algorithm >= SLH_DSA_SHA2_128S && algorithm <= SLH_DSA_SHAKE_128F) return 32;
        if (algorithm >= SLH_DSA_SHA2_192S && algorithm <= SLH_DSA_SHAKE_192F) return 48;
        if (algorithm >= SLH_DSA_SHA2_256S && algorithm <= SLH_DSA_SHAKE_256F) return 64;
        if (algorithm == ML_KEM_512) return 800;
        if (algorithm == ML_KEM_768) return 1184;
        if (algorithm == ML_KEM_1024) return 1568;
        return 0;
    }

    /// @notice True for signature algorithms (ML-DSA, SLH-DSA); false for ML-KEM and unknown ids.
    function isSignatureScheme(uint16 algorithm) internal pure returns (bool) {
        return (algorithm >= ML_DSA_44 && algorithm <= ML_DSA_87)
            || (algorithm >= SLH_DSA_SHA2_128S && algorithm <= SLH_DSA_SHAKE_256F);
    }
}
