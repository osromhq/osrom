// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {OSROMToken} from "../src/OSROMToken.sol";

contract OSROMTokenTest is Test {
    function test_fixedSupplyNoOwner() public {
        address r = makeAddr("r");
        OSROMToken t = new OSROMToken(r, 123);
        assertEq(t.totalSupply(), 123);
        assertEq(t.balanceOf(r), 123);
        assertEq(t.symbol(), "OSROM");
    }

    function test_rejectsZeroArgs() public {
        vm.expectRevert(OSROMToken.ZeroRecipient.selector);
        new OSROMToken(address(0), 1);
        vm.expectRevert(OSROMToken.ZeroSupply.selector);
        new OSROMToken(address(1), 0);
    }
}
