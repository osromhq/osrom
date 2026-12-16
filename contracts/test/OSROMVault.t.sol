// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {OSROMVault} from "../src/OSROMVault.sol";
import {Lamport} from "./utils/Lamport.sol";

contract Target {
    uint256 public x;

    function set(uint256 v) external payable {
        x = v;
    }

    function boom() external pure {
        revert("boom");
    }
}

contract OSROMVaultTest is Test {
    OSROMVault vault;
    Target target;
    address owner = makeAddr("owner");
    uint256 seed = 1; // current one-time key seed

    function setUp() public {
        target = new Target();
        vault = new OSROMVault(owner, Lamport.root(seed));
    }

    function _exec(address to, uint256 value, bytes memory data) internal returns (bytes memory) {
        bytes32 next = Lamport.root(seed + 1);
        bytes32 digest = vault.operationDigest(to, value, data, next);
        (bytes32[256] memory rev, bytes32[256] memory comp) = Lamport.sign(seed, digest);
        vm.prank(owner);
        (bool ok, bytes memory out) = vault.execute(to, value, data, next, rev, comp);
        assertTrue(ok, "call failed");
        seed++;
        return out;
    }

    function test_constructor_blocksRobinhoodMainnet() public {
        vm.chainId(4663);
        vm.expectRevert(OSROMVault.MainnetDisabled.selector);
        new OSROMVault(owner, Lamport.root(1));
    }

    function test_constructor_validates() public {
        vm.expectRevert(OSROMVault.ZeroAddress.selector);
        new OSROMVault(address(0), Lamport.root(1));
        vm.expectRevert(OSROMVault.InvalidRoot.selector);
        new OSROMVault(owner, bytes32(0));
    }

    function test_execute_hybridAuthorisation() public {
        _exec(address(target), 0, abi.encodeCall(Target.set, (42)));
        assertEq(target.x(), 42);
        assertEq(vault.nonce(), 1);
        assertEq(vault.pqRoot(), Lamport.root(2));
        _exec(address(target), 0, abi.encodeCall(Target.set, (43)));
        assertEq(target.x(), 43);
    }

    function test_execute_rejectsNonOwnerEvenWithValidPqSig() public {
        bytes memory data = abi.encodeCall(Target.set, (1));
        bytes32 next = Lamport.root(2);
        (bytes32[256] memory rev, bytes32[256] memory comp) =
            Lamport.sign(1, vault.operationDigest(address(target), 0, data, next));
        vm.prank(makeAddr("attacker"));
        vm.expectRevert(OSROMVault.NotOwner.selector);
        vault.execute(address(target), 0, data, next, rev, comp);
    }

    function test_execute_rejectsOwnerWithoutPqSig() public {
        bytes memory data = abi.encodeCall(Target.set, (1));
        bytes32 next = Lamport.root(2);
        // Signed with the wrong one-time key.
        (bytes32[256] memory rev, bytes32[256] memory comp) =
            Lamport.sign(999, vault.operationDigest(address(target), 0, data, next));
        vm.prank(owner);
        vm.expectRevert(OSROMVault.InvalidPqSignature.selector);
        vault.execute(address(target), 0, data, next, rev, comp);
    }

    function test_execute_rejectsReplay() public {
        bytes memory data = abi.encodeCall(Target.set, (5));
        bytes32 next = Lamport.root(2);
        (bytes32[256] memory rev, bytes32[256] memory comp) =
            Lamport.sign(1, vault.operationDigest(address(target), 0, data, next));
        vm.startPrank(owner);
        vault.execute(address(target), 0, data, next, rev, comp);
        vm.expectRevert(OSROMVault.InvalidPqSignature.selector);
        vault.execute(address(target), 0, data, Lamport.root(3), rev, comp);
    }

    function test_execute_rejectsParameterSubstitution() public {
        bytes memory data = abi.encodeCall(Target.set, (5));
        bytes32 next = Lamport.root(2);
        (bytes32[256] memory rev, bytes32[256] memory comp) =
            Lamport.sign(1, vault.operationDigest(address(target), 0, data, next));
        vm.startPrank(owner);
        vm.expectRevert(OSROMVault.InvalidPqSignature.selector);
        vault.execute(address(target), 0, abi.encodeCall(Target.set, (6)), next, rev, comp);
        vm.expectRevert(OSROMVault.InvalidPqSignature.selector);
        vault.execute(address(target), 0, data, Lamport.root(77), rev, comp);
    }

    function test_execute_rejectsRootReuseOrZero() public {
        bytes memory data = "";
        bytes32 cur = vault.pqRoot();
        (bytes32[256] memory rev, bytes32[256] memory comp) =
            Lamport.sign(1, vault.operationDigest(address(target), 0, data, cur));
        vm.startPrank(owner);
        vm.expectRevert(OSROMVault.InvalidRoot.selector);
        vault.execute(address(target), 0, data, cur, rev, comp);
        vm.expectRevert(OSROMVault.InvalidRoot.selector);
        vault.execute(address(target), 0, data, bytes32(0), rev, comp);
    }

    function test_execute_digestBoundToChainAndVault() public {
        bytes memory data = abi.encodeCall(Target.set, (1));
        bytes32 next = Lamport.root(2);
        bytes32 d1 = vault.operationDigest(address(target), 0, data, next);
        OSROMVault other = new OSROMVault(owner, Lamport.root(1));
        assertTrue(d1 != other.operationDigest(address(target), 0, data, next));
        vm.chainId(46630);
        assertTrue(d1 != vault.operationDigest(address(target), 0, data, next));
    }

    /// A failed call must still spend the one-time key: the signature is public once submitted.
    function test_execute_failedCallStillConsumesKey() public {
        bytes memory data = abi.encodeCall(Target.boom, ());
        bytes32 next = Lamport.root(2);
        (bytes32[256] memory rev, bytes32[256] memory comp) =
            Lamport.sign(1, vault.operationDigest(address(target), 0, data, next));
        vm.prank(owner);
        (bool ok, bytes memory ret) = vault.execute(address(target), 0, data, next, rev, comp);
        assertFalse(ok);
        assertGt(ret.length, 0); // revert reason is returned
        assertEq(vault.nonce(), 1);
        assertEq(vault.pqRoot(), next);
        // The published signature cannot be used again.
        vm.prank(owner);
        vm.expectRevert(OSROMVault.InvalidPqSignature.selector);
        vault.execute(address(target), 0, data, Lamport.root(3), rev, comp);
    }

    function test_deposit_capAndValueTransfer() public {
        vm.deal(address(this), 1 ether);
        (bool ok,) = address(vault).call{value: 0.05 ether}("");
        assertTrue(ok);
        (ok,) = address(vault).call{value: 0.06 ether}("");
        assertFalse(ok); // cap exceeded
        _exec(address(target), 0.01 ether, abi.encodeCall(Target.set, (9)));
        assertEq(address(target).balance, 0.01 ether);
    }

    function test_recovery_flow() public {
        address newOwner = makeAddr("newOwner");
        bytes32 next = Lamport.root(2);
        (bytes32[256] memory rev, bytes32[256] memory comp) = Lamport.sign(1, vault.recoveryDigest(newOwner, next));
        vault.startRecovery(newOwner, next, rev, comp); // anyone may submit
        seed = 2;
        assertEq(vault.pendingOwner(), newOwner);

        vm.expectRevert(abi.encodeWithSelector(OSROMVault.RecoveryNotReady.selector, vault.recoveryReadyAt()));
        vault.finalizeRecovery();

        vm.warp(block.timestamp + 2 days);
        vault.finalizeRecovery();
        assertEq(vault.owner(), newOwner);

        owner = newOwner;
        _exec(address(target), 0, abi.encodeCall(Target.set, (77)));
        assertEq(target.x(), 77);
    }

    function test_recovery_ownerCanCancel() public {
        address thief = makeAddr("thief");
        bytes32 next = Lamport.root(2);
        (bytes32[256] memory rev, bytes32[256] memory comp) = Lamport.sign(1, vault.recoveryDigest(thief, next));
        vault.startRecovery(thief, next, rev, comp);
        vm.prank(owner);
        vault.cancelRecovery();
        vm.warp(block.timestamp + 3 days);
        vm.expectRevert(OSROMVault.NoPendingRecovery.selector);
        vault.finalizeRecovery();
        assertEq(vault.owner(), owner);
    }

    function test_gas_execute() public {
        bytes memory data = abi.encodeCall(Target.set, (1));
        bytes32 next = Lamport.root(2);
        (bytes32[256] memory rev, bytes32[256] memory comp) =
            Lamport.sign(1, vault.operationDigest(address(target), 0, data, next));
        vm.prank(owner);
        uint256 g = gasleft();
        vault.execute(address(target), 0, data, next, rev, comp);
        emit log_named_uint("vault execute gas (execution only, excl. ~16 KiB calldata cost)", g - gasleft());
    }
}
