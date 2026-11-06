// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

// Test-only ERC-1271 wallet; never part of the SDK runtime or a production deployment.
contract TestAuthority {
    address public immutable owner;
    constructor(address owner_) { owner = owner_; }
    function execute(address target, bytes calldata data) external returns (bytes memory result) {
        require(msg.sender == owner, "owner only");
        bool success;
        (success, result) = target.call(data);
        if (!success) assembly ("memory-safe") { revert(add(result, 32), mload(result)) }
    }
    function isValidSignature(bytes32 digest, bytes calldata signature) external view returns (bytes4) {
        if (signature.length != 65) return 0xffffffff;
        bytes32 r; bytes32 s; uint8 v;
        assembly ("memory-safe") {
            r := calldataload(signature.offset)
            s := calldataload(add(signature.offset, 32))
            v := byte(0, calldataload(add(signature.offset, 64)))
        }
        if (v < 27) v += 27;
        return ecrecover(digest, v, r, s) == owner ? bytes4(0x1626ba7e) : bytes4(0xffffffff);
    }
}
