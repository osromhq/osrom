// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {OSROMIdentity} from "../src/OSROMIdentity.sol";
import {PQAlgorithms} from "../src/PQAlgorithms.sol";

contract OSROMIdentityTest is Test {
    OSROMIdentity id;
    address alice = makeAddr("alice");

    event KeyRegistered(
        address indexed account,
        uint256 indexed version,
        uint16 indexed algorithm,
        bytes32 commitment,
        bytes publicKey,
        bytes possessionProof
    );
    event KeyRotated(address indexed account, uint256 indexed previousVersion, uint256 indexed newVersion);
    event KeyRevoked(address indexed account, uint256 indexed version);

    function setUp() public {
        id = new OSROMIdentity();
    }

    function _pk(uint256 len, uint8 fill) internal pure returns (bytes memory b) {
        b = new bytes(len);
        for (uint256 i; i < len; ++i) b[i] = bytes1(fill);
    }

    function test_register() public {
        bytes memory pk = _pk(1952, 1);
        vm.expectEmit(true, true, true, true);
        emit KeyRegistered(alice, 1, PQAlgorithms.ML_DSA_65, keccak256(pk), pk, "");
        vm.prank(alice);
        uint256 v = id.register(PQAlgorithms.ML_DSA_65, pk, "");
        assertEq(v, 1);
        assertEq(id.activeVersion(alice), 1);
        assertTrue(id.isActiveKey(alice, pk));
        OSROMIdentity.KeyRecord memory r = id.keyAt(alice, 1);
        assertEq(r.algorithm, PQAlgorithms.ML_DSA_65);
        assertEq(uint8(r.status), uint8(OSROMIdentity.Status.Active));
        assertEq(r.commitment, keccak256(pk));
    }

    function test_register_revertsIfActive() public {
        vm.startPrank(alice);
        id.register(PQAlgorithms.ML_DSA_44, _pk(1312, 1), "");
        vm.expectRevert(abi.encodeWithSelector(OSROMIdentity.ActiveKeyExists.selector, 1));
        id.register(PQAlgorithms.ML_DSA_44, _pk(1312, 2), "");
    }

    function test_register_rejectsUnknownAlgorithm() public {
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(OSROMIdentity.UnknownAlgorithm.selector, uint16(0x7777)));
        id.register(0x7777, _pk(32, 1), "");
    }

    function test_register_rejectsWrongLength() public {
        vm.prank(alice);
        vm.expectRevert(
            abi.encodeWithSelector(OSROMIdentity.InvalidPublicKeyLength.selector, PQAlgorithms.ML_DSA_65, 1952, 1951)
        );
        id.register(PQAlgorithms.ML_DSA_65, _pk(1951, 1), "");
    }

    function test_register_rejectsOversizedProof() public {
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(OSROMIdentity.ProofTooLarge.selector, 49_857));
        id.register(PQAlgorithms.SLH_DSA_SHAKE_128F, _pk(32, 1), new bytes(49_857));
    }

    function test_rotate() public {
        bytes memory pk1 = _pk(1312, 1);
        bytes memory pk2 = _pk(2592, 2);
        vm.startPrank(alice);
        id.register(PQAlgorithms.ML_DSA_44, pk1, "");
        vm.warp(block.timestamp + 100);
        vm.expectEmit(true, true, true, true);
        emit KeyRotated(alice, 1, 2);
        uint256 v = id.rotate(PQAlgorithms.ML_DSA_87, pk2, "");
        vm.stopPrank();
        assertEq(v, 2);
        assertEq(id.keyCount(alice), 2);
        assertEq(uint8(id.keyAt(alice, 1).status), uint8(OSROMIdentity.Status.Rotated));
        assertEq(id.keyAt(alice, 1).retiredAt, block.timestamp);
        assertFalse(id.isActiveKey(alice, pk1));
        assertTrue(id.isActiveKey(alice, pk2));
    }

    function test_rotate_revertsWithoutActive() public {
        vm.prank(alice);
        vm.expectRevert(OSROMIdentity.NoActiveKey.selector);
        id.rotate(PQAlgorithms.ML_DSA_44, _pk(1312, 1), "");
    }

    function test_revoke_thenRegisterAgain() public {
        vm.startPrank(alice);
        id.register(PQAlgorithms.ML_KEM_768, _pk(1184, 1), "");
        vm.expectEmit(true, true, false, false);
        emit KeyRevoked(alice, 1);
        id.revoke();
        assertEq(id.activeVersion(alice), 0);
        assertEq(uint8(id.keyAt(alice, 1).status), uint8(OSROMIdentity.Status.Revoked));
        vm.expectRevert(OSROMIdentity.NoActiveKey.selector);
        id.revoke();
        uint256 v = id.register(PQAlgorithms.ML_KEM_768, _pk(1184, 2), "");
        assertEq(v, 2);
    }

    function test_othersCannotTouchRecords() public {
        vm.prank(alice);
        id.register(PQAlgorithms.ML_DSA_44, _pk(1312, 1), "");
        address mallory = makeAddr("mallory");
        vm.prank(mallory);
        vm.expectRevert(OSROMIdentity.NoActiveKey.selector);
        id.revoke();
        assertEq(id.activeVersion(alice), 1);
    }

    // ------------------------------------------------------------- registerFor (EIP-712)

    function _registerSig(uint256 signerKey, address account, uint16 alg, bytes memory pk, uint256 nonce, uint256 deadline)
        internal
        view
        returns (bytes memory)
    {
        bytes32 structHash =
            keccak256(abi.encode(id.REGISTER_TYPEHASH(), account, alg, keccak256(pk), nonce, deadline));
        bytes32 digest = keccak256(abi.encodePacked("\x19\x01", id.domainSeparator(), structHash));
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(signerKey, digest);
        return abi.encodePacked(r, s, v);
    }

    function test_registerFor() public {
        (address bob, uint256 bobKey) = makeAddrAndKey("bob");
        bytes memory pk = _pk(1952, 3);
        uint256 deadline = block.timestamp + 1 hours;
        bytes memory sig = _registerSig(bobKey, bob, PQAlgorithms.ML_DSA_65, pk, 0, deadline);
        id.registerFor(bob, PQAlgorithms.ML_DSA_65, pk, "", deadline, sig);
        assertTrue(id.isActiveKey(bob, pk));
        assertEq(id.nonces(bob), 1);

        // Replay of the same signature fails (nonce consumed).
        vm.expectRevert(OSROMIdentity.InvalidAccountSignature.selector);
        id.registerFor(bob, PQAlgorithms.ML_DSA_65, pk, "", deadline, sig);
    }

    function test_registerFor_rejectsExpired() public {
        (address bob, uint256 bobKey) = makeAddrAndKey("bob");
        bytes memory pk = _pk(1952, 3);
        uint256 deadline = block.timestamp + 10;
        bytes memory sig = _registerSig(bobKey, bob, PQAlgorithms.ML_DSA_65, pk, 0, deadline);
        vm.warp(deadline + 1);
        vm.expectRevert(abi.encodeWithSelector(OSROMIdentity.SignatureExpired.selector, deadline));
        id.registerFor(bob, PQAlgorithms.ML_DSA_65, pk, "", deadline, sig);
    }

    function test_registerFor_rejectsWrongSigner() public {
        (address bob,) = makeAddrAndKey("bob");
        (, uint256 eveKey) = makeAddrAndKey("eve");
        bytes memory pk = _pk(1952, 3);
        uint256 deadline = block.timestamp + 1 hours;
        bytes memory sig = _registerSig(eveKey, bob, PQAlgorithms.ML_DSA_65, pk, 0, deadline);
        vm.expectRevert(OSROMIdentity.InvalidAccountSignature.selector);
        id.registerFor(bob, PQAlgorithms.ML_DSA_65, pk, "", deadline, sig);
    }

    function test_registerFor_rejectsSubstitutedKey() public {
        (address bob, uint256 bobKey) = makeAddrAndKey("bob");
        uint256 deadline = block.timestamp + 1 hours;
        bytes memory sig = _registerSig(bobKey, bob, PQAlgorithms.ML_DSA_65, _pk(1952, 3), 0, deadline);
        vm.expectRevert(OSROMIdentity.InvalidAccountSignature.selector);
        id.registerFor(bob, PQAlgorithms.ML_DSA_65, _pk(1952, 4), "", deadline, sig);
    }

    function test_bindingDigestDependsOnAllFields() public view {
        bytes32 c = keccak256("c");
        bytes32 base = id.bindingDigest(alice, 2, c, 1);
        assertTrue(base != id.bindingDigest(address(1), 2, c, 1));
        assertTrue(base != id.bindingDigest(alice, 3, c, 1));
        assertTrue(base != id.bindingDigest(alice, 2, keccak256("d"), 1));
        assertTrue(base != id.bindingDigest(alice, 2, c, 2));
    }

    function testFuzz_algorithmTable(uint16 alg, uint16 len) public {
        uint256 expected = PQAlgorithms.publicKeyLength(alg);
        vm.assume(len <= 3000);
        vm.prank(alice);
        if (expected == 0) {
            vm.expectRevert(abi.encodeWithSelector(OSROMIdentity.UnknownAlgorithm.selector, alg));
        } else if (len != expected) {
            vm.expectRevert(
                abi.encodeWithSelector(OSROMIdentity.InvalidPublicKeyLength.selector, alg, expected, uint256(len))
            );
        }
        id.register(alg, new bytes(len), "");
    }

    function test_gas_registerMlDsa65() public {
        bytes memory pk = _pk(1952, 9);
        vm.prank(alice);
        uint256 g = gasleft();
        id.register(PQAlgorithms.ML_DSA_65, pk, "");
        emit log_named_uint("register ML-DSA-65 key gas (execution only)", g - gasleft());
    }
}
