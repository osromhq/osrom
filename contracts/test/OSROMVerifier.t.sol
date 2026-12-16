// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {LamportKeccak} from "../src/OSROMVerifier.sol";
import {Lamport} from "./utils/Lamport.sol";

contract VerifierHarness {
    function verify(bytes32 d, bytes32 r, bytes32[256] calldata rev, bytes32[256] calldata comp)
        external
        pure
        returns (bool)
    {
        return LamportKeccak.verify(d, r, rev, comp);
    }
}

contract OSROMVerifierTest is Test {
    VerifierHarness h = new VerifierHarness();

    function test_validSignatureVerifies() public view {
        bytes32 d = keccak256("hello");
        (bytes32[256] memory rev, bytes32[256] memory comp) = Lamport.sign(1, d);
        assertTrue(h.verify(d, Lamport.root(1), rev, comp));
    }

    function test_gas_verify() public {
        bytes32 d = keccak256("gas");
        bytes32 r = Lamport.root(7);
        (bytes32[256] memory rev, bytes32[256] memory comp) = Lamport.sign(7, d);
        uint256 g = gasleft();
        bool ok = h.verify(d, r, rev, comp);
        uint256 used = g - gasleft();
        assertTrue(ok);
        emit log_named_uint("lamport verify gas (incl. external call, excl. tx calldata)", used);
    }

    function testFuzz_validSignatureVerifies(uint256 seed, bytes32 d) public view {
        (bytes32[256] memory rev, bytes32[256] memory comp) = Lamport.sign(seed, d);
        assertTrue(h.verify(d, Lamport.root(seed), rev, comp));
    }

    function testFuzz_otherDigestRejected(uint256 seed, bytes32 d, bytes32 other) public view {
        vm.assume(d != other);
        (bytes32[256] memory rev, bytes32[256] memory comp) = Lamport.sign(seed, d);
        assertFalse(h.verify(other, Lamport.root(seed), rev, comp));
    }

    function testFuzz_wrongKeyRejected(uint256 seed, uint256 otherSeed, bytes32 d) public view {
        vm.assume(seed != otherSeed);
        (bytes32[256] memory rev, bytes32[256] memory comp) = Lamport.sign(seed, d);
        assertFalse(h.verify(d, Lamport.root(otherSeed), rev, comp));
    }

    function testFuzz_tamperedRevealRejected(uint256 seed, bytes32 d, uint8 index, bytes32 junk) public view {
        (bytes32[256] memory rev, bytes32[256] memory comp) = Lamport.sign(seed, d);
        vm.assume(rev[index] != junk);
        rev[index] = junk;
        assertFalse(h.verify(d, Lamport.root(seed), rev, comp));
    }

    function testFuzz_tamperedComplementRejected(uint256 seed, bytes32 d, uint8 index, bytes32 junk) public view {
        (bytes32[256] memory rev, bytes32[256] memory comp) = Lamport.sign(seed, d);
        vm.assume(comp[index] != junk);
        comp[index] = junk;
        assertFalse(h.verify(d, Lamport.root(seed), rev, comp));
    }

    /// @dev Cross-check vector shared with the TypeScript implementation (web/src/lib/crypto/lamport.ts).
    ///      Both sides derive secrets as keccak256(abi.encode("osrom.test.lamport", seed, i, b)).
    function test_crossImplementationVector() public pure {
        assertEq(Lamport.root(42), CROSS_VECTOR_ROOT_SEED_42);
    }

    bytes32 constant CROSS_VECTOR_ROOT_SEED_42 =
        0xd82ed7d3e51ceb823c614c9f56706db2dab0794d60e1b641288d2cf272c52ca8;
}
