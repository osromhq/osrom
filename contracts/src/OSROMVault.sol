// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {LamportKeccak} from "./OSROMVerifier.sol";

/// @title OSROMVault — EXPERIMENTAL hybrid-authorisation account
/// @notice Every operation needs BOTH a classical and a post-quantum authorisation:
///   1. the transaction is sent by `owner` (ECDSA/secp256k1, verified by the protocol), and
///   2. a Lamport-keccak one-time signature over the operation digest, verified in this contract.
///   Each operation names the next one-time key root, so the post-quantum key rotates on every use.
///
/// @dev Status: research prototype, unaudited.
///  - Deployment on Robinhood Chain mainnet (chain id 4663) is blocked in the constructor.
///  - The balance is capped at EXPERIMENT_BALANCE_CAP to discourage storing value.
///  - An adversary who can derive the owner's ECDSA key (e.g. with a large quantum computer)
///    still cannot execute operations without the current one-time PQ secret.
///  - An adversary who steals the PQ secret alone can only start a recovery, which the owner can
///    cancel during RECOVERY_DELAY. An adversary with BOTH secrets controls the vault.
///  - Losing the PQ secret chain means the vault can no longer execute. That is a deliberate
///    trade-off of having no classical bypass.
contract OSROMVault is ReentrancyGuard {
    uint256 public constant ROBINHOOD_MAINNET_CHAIN_ID = 4663;
    uint256 public constant EXPERIMENT_BALANCE_CAP = 0.1 ether;
    uint256 public constant RECOVERY_DELAY = 2 days;

    bytes32 public constant OPERATION_TYPEHASH = keccak256(
        "OSROMVault.Operation(uint256 chainId,address vault,uint256 nonce,address target,uint256 value,bytes32 dataHash,bytes32 nextPqRoot)"
    );
    bytes32 public constant RECOVERY_TYPEHASH = keccak256(
        "OSROMVault.Recovery(uint256 chainId,address vault,uint256 nonce,address newOwner,bytes32 nextPqRoot)"
    );

    address public owner;
    /// @notice Commitment to the current, unused one-time PQ key.
    bytes32 public pqRoot;
    /// @notice Incremented by every PQ-authorised action; part of every signed digest.
    uint256 public nonce;

    address public pendingOwner;
    uint256 public recoveryReadyAt;

    event Executed(
        uint256 indexed nonce, address indexed target, uint256 value, bytes32 dataHash, bytes32 nextPqRoot, bool success
    );
    event RecoveryStarted(uint256 indexed nonce, address indexed newOwner, uint256 readyAt, bytes32 nextPqRoot);
    event RecoveryCancelled(address indexed cancelledOwner);
    event OwnerChanged(address indexed previousOwner, address indexed newOwner);
    event Deposited(address indexed from, uint256 amount);

    error MainnetDisabled();
    error ZeroAddress();
    error InvalidRoot();
    error NotOwner();
    error InvalidPqSignature();
    error BalanceCapExceeded();
    error NoPendingRecovery();
    error RecoveryNotReady(uint256 readyAt);

    constructor(address owner_, bytes32 pqRoot_) {
        if (block.chainid == ROBINHOOD_MAINNET_CHAIN_ID) revert MainnetDisabled();
        if (owner_ == address(0)) revert ZeroAddress();
        if (pqRoot_ == bytes32(0)) revert InvalidRoot();
        owner = owner_;
        pqRoot = pqRoot_;
    }

    receive() external payable {
        if (address(this).balance > EXPERIMENT_BALANCE_CAP) revert BalanceCapExceeded();
        emit Deposited(msg.sender, msg.value);
    }

    // ------------------------------------------------------------------ digests

    function operationDigest(address target, uint256 value, bytes calldata data, bytes32 nextPqRoot)
        public
        view
        returns (bytes32)
    {
        return keccak256(
            abi.encode(
                OPERATION_TYPEHASH, block.chainid, address(this), nonce, target, value, keccak256(data), nextPqRoot
            )
        );
    }

    function recoveryDigest(address newOwner, bytes32 nextPqRoot) public view returns (bytes32) {
        return keccak256(abi.encode(RECOVERY_TYPEHASH, block.chainid, address(this), nonce, newOwner, nextPqRoot));
    }

    // ------------------------------------------------------------------ actions

    /// @notice Execute a call. Requires msg.sender == owner AND a valid one-time PQ signature.
    /// @dev A valid signature always consumes the one-time key, even when the call fails: a reverted
    ///      transaction would publish the signature without spending the key, and signing a different
    ///      digest with that key afterwards would expose two signatures from one Lamport key (forgeable).
    ///      Failure is reported through `success` and the returned data instead of a revert.
    function execute(
        address target,
        uint256 value,
        bytes calldata data,
        bytes32 nextPqRoot,
        bytes32[256] calldata revealed,
        bytes32[256] calldata complement
    ) external nonReentrant returns (bool success, bytes memory result) {
        if (msg.sender != owner) revert NotOwner();
        bytes32 digest = operationDigest(target, value, data, nextPqRoot);
        _consumePqKey(digest, nextPqRoot, revealed, complement);

        (success, result) = target.call{value: value}(data);
        emit Executed(nonce - 1, target, value, keccak256(data), nextPqRoot, success);
    }

    /// @notice Start moving ownership using only the PQ key (e.g. if the ECDSA key is lost or exposed).
    ///         The current owner can cancel during RECOVERY_DELAY.
    function startRecovery(
        address newOwner,
        bytes32 nextPqRoot,
        bytes32[256] calldata revealed,
        bytes32[256] calldata complement
    ) external {
        if (newOwner == address(0)) revert ZeroAddress();
        bytes32 digest = recoveryDigest(newOwner, nextPqRoot);
        _consumePqKey(digest, nextPqRoot, revealed, complement);
        pendingOwner = newOwner;
        recoveryReadyAt = block.timestamp + RECOVERY_DELAY;
        emit RecoveryStarted(nonce - 1, newOwner, recoveryReadyAt, nextPqRoot);
    }

    function cancelRecovery() external {
        if (msg.sender != owner) revert NotOwner();
        if (pendingOwner == address(0)) revert NoPendingRecovery();
        emit RecoveryCancelled(pendingOwner);
        pendingOwner = address(0);
        recoveryReadyAt = 0;
    }

    function finalizeRecovery() external {
        address next = pendingOwner;
        if (next == address(0)) revert NoPendingRecovery();
        if (block.timestamp < recoveryReadyAt) revert RecoveryNotReady(recoveryReadyAt);
        emit OwnerChanged(owner, next);
        owner = next;
        pendingOwner = address(0);
        recoveryReadyAt = 0;
    }

    // ------------------------------------------------------------------ internal

    function _consumePqKey(
        bytes32 digest,
        bytes32 nextPqRoot,
        bytes32[256] calldata revealed,
        bytes32[256] calldata complement
    ) private {
        if (nextPqRoot == bytes32(0) || nextPqRoot == pqRoot) revert InvalidRoot();
        if (!LamportKeccak.verify(digest, pqRoot, revealed, complement)) revert InvalidPqSignature();
        // Effects before interactions: the one-time key is spent before any external call.
        pqRoot = nextPqRoot;
        unchecked {
            ++nonce;
        }
    }
}
