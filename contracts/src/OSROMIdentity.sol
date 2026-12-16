// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {SignatureChecker} from "@openzeppelin/contracts/utils/cryptography/SignatureChecker.sol";
import {Nonces} from "@openzeppelin/contracts/utils/Nonces.sol";
import {PQAlgorithms} from "./PQAlgorithms.sol";

/// @title OSROMIdentity
/// @notice Associates post-quantum public keys with EVM accounts, with versioning,
///         rotation, revocation and an auditable event history.
///
/// @dev Trust model (read before relying on this contract):
///  - Account ownership is proven by the EVM transaction signature (ECDSA/secp256k1) or,
///    for `registerFor`, by an EIP-712 signature checked with SignatureChecker (EOA or ERC-1271).
///    That proof is classical: it is NOT quantum-resistant.
///  - Registering a post-quantum key does NOT make the underlying account quantum-resistant.
///    It publishes a commitment that applications can check later.
///  - Proof of possession of the PQ private key is NOT verified on-chain (on-chain ML-DSA or
///    SLH-DSA verification is not implemented here). An optional PQ signature over
///    `bindingDigest(...)` is emitted so anyone can verify it off-chain.
///  - No admin, no upgrade path, no pause. Only the account (or its EIP-712 signature) can change
///    its own records.
contract OSROMIdentity is EIP712, Nonces {
    enum Status {
        None,
        Active,
        Rotated,
        Revoked
    }

    struct KeyRecord {
        uint16 algorithm;
        Status status;
        uint40 registeredAt;
        uint40 retiredAt;
        bytes32 commitment; // keccak256(publicKey)
    }

    bytes32 public constant BINDING_TYPEHASH =
        keccak256("PQKeyBinding(address account,uint16 algorithm,bytes32 commitment,uint256 version)");
    bytes32 public constant REGISTER_TYPEHASH = keccak256(
        "RegisterKey(address account,uint16 algorithm,bytes32 commitment,uint256 nonce,uint256 deadline)"
    );

    /// @dev Version n of an account is stored at index n-1.
    mapping(address account => KeyRecord[]) private _keys;
    /// @notice Version number of the account's active key, or 0 if none is active.
    mapping(address account => uint256) public activeVersion;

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

    error UnknownAlgorithm(uint16 algorithm);
    error InvalidPublicKeyLength(uint16 algorithm, uint256 expected, uint256 actual);
    error ActiveKeyExists(uint256 version);
    error NoActiveKey();
    error SignatureExpired(uint256 deadline);
    error InvalidAccountSignature();
    error ProofTooLarge(uint256 length);

    /// @dev Largest SLH-DSA signature (SHA2/SHAKE-256f) is 49 856 bytes.
    uint256 public constant MAX_PROOF_LENGTH = 49_856;

    constructor() EIP712("OSROMIdentity", "1") {}

    // ------------------------------------------------------------------ writes

    /// @notice Register the caller's first (or next, after revocation) post-quantum key.
    function register(uint16 algorithm, bytes calldata publicKey, bytes calldata possessionProof)
        external
        returns (uint256 version)
    {
        uint256 current = activeVersion[msg.sender];
        if (current != 0) revert ActiveKeyExists(current);
        return _setKey(msg.sender, algorithm, publicKey, possessionProof);
    }

    /// @notice Replace the caller's active key. The old key is marked Rotated.
    function rotate(uint16 algorithm, bytes calldata publicKey, bytes calldata possessionProof)
        external
        returns (uint256 version)
    {
        if (activeVersion[msg.sender] == 0) revert NoActiveKey();
        return _setKey(msg.sender, algorithm, publicKey, possessionProof);
    }

    /// @notice Revoke the caller's active key without replacing it.
    function revoke() external {
        uint256 current = activeVersion[msg.sender];
        if (current == 0) revert NoActiveKey();
        KeyRecord storage rec = _keys[msg.sender][current - 1];
        rec.status = Status.Revoked;
        rec.retiredAt = uint40(block.timestamp);
        activeVersion[msg.sender] = 0;
        emit KeyRevoked(msg.sender, current);
    }

    /// @notice Register or rotate a key on behalf of `account`, authorised by its EIP-712 signature.
    ///         Lets a relayer pay gas. Replay-protected by a per-account nonce and a deadline.
    function registerFor(
        address account,
        uint16 algorithm,
        bytes calldata publicKey,
        bytes calldata possessionProof,
        uint256 deadline,
        bytes calldata signature
    ) external returns (uint256 version) {
        if (block.timestamp > deadline) revert SignatureExpired(deadline);
        bytes32 structHash = keccak256(
            abi.encode(REGISTER_TYPEHASH, account, algorithm, keccak256(publicKey), _useNonce(account), deadline)
        );
        if (!SignatureChecker.isValidSignatureNow(account, _hashTypedDataV4(structHash), signature)) {
            revert InvalidAccountSignature();
        }
        return _setKey(account, algorithm, publicKey, possessionProof);
    }

    // ------------------------------------------------------------------ views

    function keyCount(address account) external view returns (uint256) {
        return _keys[account].length;
    }

    function keyAt(address account, uint256 version) external view returns (KeyRecord memory) {
        return _keys[account][version - 1];
    }

    function activeKey(address account) external view returns (uint256 version, KeyRecord memory record) {
        version = activeVersion[account];
        if (version != 0) record = _keys[account][version - 1];
    }

    /// @notice True if `publicKey` is the account's currently active key.
    function isActiveKey(address account, bytes calldata publicKey) external view returns (bool) {
        uint256 v = activeVersion[account];
        return v != 0 && _keys[account][v - 1].commitment == keccak256(publicKey);
    }

    /// @notice EIP-712 digest the PQ private key should sign to prove possession for `version`.
    function bindingDigest(address account, uint16 algorithm, bytes32 commitment, uint256 version)
        external
        view
        returns (bytes32)
    {
        return _hashTypedDataV4(keccak256(abi.encode(BINDING_TYPEHASH, account, algorithm, commitment, version)));
    }

    function domainSeparator() external view returns (bytes32) {
        return _domainSeparatorV4();
    }

    // ------------------------------------------------------------------ internal

    function _setKey(address account, uint16 algorithm, bytes calldata publicKey, bytes calldata possessionProof)
        private
        returns (uint256 version)
    {
        uint256 expected = PQAlgorithms.publicKeyLength(algorithm);
        if (expected == 0) revert UnknownAlgorithm(algorithm);
        if (publicKey.length != expected) revert InvalidPublicKeyLength(algorithm, expected, publicKey.length);
        if (possessionProof.length > MAX_PROOF_LENGTH) revert ProofTooLarge(possessionProof.length);

        KeyRecord[] storage list = _keys[account];
        uint256 previous = activeVersion[account];
        if (previous != 0) {
            KeyRecord storage old = list[previous - 1];
            old.status = Status.Rotated;
            old.retiredAt = uint40(block.timestamp);
        }

        bytes32 commitment = keccak256(publicKey);
        list.push(
            KeyRecord({
                algorithm: algorithm,
                status: Status.Active,
                registeredAt: uint40(block.timestamp),
                retiredAt: 0,
                commitment: commitment
            })
        );
        version = list.length;
        activeVersion[account] = version;

        emit KeyRegistered(account, version, algorithm, commitment, publicKey, possessionProof);
        if (previous != 0) emit KeyRotated(account, previous, version);
    }
}
