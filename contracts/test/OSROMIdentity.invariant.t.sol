// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {OSROMIdentity} from "../src/OSROMIdentity.sol";
import {PQAlgorithms} from "../src/PQAlgorithms.sol";

contract IdentityHandler is Test {
    OSROMIdentity public id;
    address[] public actors;

    constructor(OSROMIdentity id_) {
        id = id_;
        for (uint256 i; i < 4; ++i) actors.push(makeAddr(string(abi.encodePacked("actor", i))));
    }

    function actorCount() external view returns (uint256) {
        return actors.length;
    }

    function _actor(uint256 s) internal view returns (address) {
        return actors[s % actors.length];
    }

    function _alg(uint256 s) internal pure returns (uint16 alg, uint256 len) {
        uint16[4] memory algs = [
            PQAlgorithms.ML_DSA_44,
            PQAlgorithms.ML_DSA_65,
            PQAlgorithms.SLH_DSA_SHAKE_128F,
            PQAlgorithms.ML_KEM_768
        ];
        alg = algs[s % 4];
        len = PQAlgorithms.publicKeyLength(alg);
    }

    function register(uint256 actorSeed, uint256 algSeed, uint8 fill) external {
        address a = _actor(actorSeed);
        if (id.activeVersion(a) != 0) return;
        (uint16 alg, uint256 len) = _alg(algSeed);
        bytes memory pk = new bytes(len);
        pk[0] = bytes1(fill);
        vm.prank(a);
        id.register(alg, pk, "");
    }

    function rotate(uint256 actorSeed, uint256 algSeed, uint8 fill) external {
        address a = _actor(actorSeed);
        if (id.activeVersion(a) == 0) return;
        (uint16 alg, uint256 len) = _alg(algSeed);
        bytes memory pk = new bytes(len);
        pk[0] = bytes1(fill);
        vm.prank(a);
        id.rotate(alg, pk, "");
    }

    function revoke(uint256 actorSeed) external {
        address a = _actor(actorSeed);
        if (id.activeVersion(a) == 0) return;
        vm.prank(a);
        id.revoke();
    }
}

contract OSROMIdentityInvariantTest is Test {
    OSROMIdentity id;
    IdentityHandler handler;

    function setUp() public {
        id = new OSROMIdentity();
        handler = new IdentityHandler(id);
        targetContract(address(handler));
    }

    /// At most one Active record per account, and it is exactly the one activeVersion points to.
    function invariant_singleActiveKeyMatchesPointer() public view {
        for (uint256 i; i < handler.actorCount(); ++i) {
            address a = handler.actors(i);
            uint256 count = id.keyCount(a);
            uint256 active = id.activeVersion(a);
            assertLe(active, count);
            uint256 activeSeen;
            for (uint256 v = 1; v <= count; ++v) {
                OSROMIdentity.KeyRecord memory r = id.keyAt(a, v);
                assertTrue(r.status != OSROMIdentity.Status.None);
                if (r.status == OSROMIdentity.Status.Active) {
                    activeSeen++;
                    assertEq(v, active);
                } else {
                    assertGt(r.retiredAt, 0);
                }
            }
            assertEq(activeSeen, active == 0 ? 0 : 1);
        }
    }
}
