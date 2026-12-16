// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {OSROMIdentity} from "../src/OSROMIdentity.sol";
import {OSROMVault} from "../src/OSROMVault.sol";

/// @notice Deploys OSROMIdentity, and optionally an experimental OSROMVault.
///
/// Usage (local anvil):
///   anvil
///   forge script script/Deploy.s.sol --rpc-url http://127.0.0.1:8545 --broadcast --private-key <anvil key>
///
/// Robinhood Chain testnet (46630):
///   forge script script/Deploy.s.sol --rpc-url robinhood_testnet --broadcast --account <keystore>
///
/// Robinhood Chain mainnet (4663) is refused unless OSROM_CONFIRM_MAINNET=deploy-identity-to-4663.
/// OSROMVault can never be deployed to mainnet (its constructor reverts there).
///
/// Optional vault env: VAULT_OWNER (address), VAULT_PQ_ROOT (bytes32 Lamport-keccak root).
/// OSROMToken is intentionally not deployed by any script.
contract Deploy is Script {
    function run() external {
        if (block.chainid == 4663) {
            string memory confirm = vm.envOr("OSROM_CONFIRM_MAINNET", string(""));
            require(
                keccak256(bytes(confirm)) == keccak256("deploy-identity-to-4663"),
                "Mainnet deployment requires explicit OSROM_CONFIRM_MAINNET"
            );
        }

        address vaultOwner = vm.envOr("VAULT_OWNER", address(0));
        bytes32 vaultRoot = vm.envOr("VAULT_PQ_ROOT", bytes32(0));

        vm.startBroadcast();
        OSROMIdentity identity = new OSROMIdentity();
        console2.log("OSROMIdentity", address(identity));

        if (vaultOwner != address(0) && vaultRoot != bytes32(0)) {
            require(block.chainid != 4663, "Vault is disabled on mainnet");
            OSROMVault vault = new OSROMVault(vaultOwner, vaultRoot);
            console2.log("OSROMVault", address(vault));
        }
        vm.stopBroadcast();
    }
}
