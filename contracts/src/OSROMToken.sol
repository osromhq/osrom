// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC20Permit} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Permit.sol";

/// @title OSROMToken — proposed $OSROM ERC-20 (NOT DEPLOYED, NOT APPROVED)
/// @notice Minimal fixed-supply token template. It has no owner, no minting after construction,
///         no pause, no blocklist and no fee logic.
/// @dev No supply, allocation or economic design has been decided. The total supply and recipient
///      are constructor arguments with no defaults, and no deployment script exists for this
///      contract. Do not deploy it until the token design has been explicitly approved.
contract OSROMToken is ERC20, ERC20Permit {
    error ZeroRecipient();
    error ZeroSupply();

    constructor(address recipient, uint256 totalSupply_) ERC20("OSROM", "OSROM") ERC20Permit("OSROM") {
        if (recipient == address(0)) revert ZeroRecipient();
        if (totalSupply_ == 0) revert ZeroSupply();
        _mint(recipient, totalSupply_);
    }
}
