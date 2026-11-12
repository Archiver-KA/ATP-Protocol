// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @notice Shared authority-endpoint rule used by ArbitrationCaseManager, ProtocolConfigRegistry
///         and IntentValidator.
library ATPAuthority {
    /// @notice Checks if an address is a valid authority contract (not an EIP-7702 delegated EOA).
    function isValidAuthority(address addr) internal view returns (bool) {
        if (addr.code.length == 0) return false;
        // Check for EIP-7702 delegation designator (0xef0100)
        if (addr.code.length >= 3) {
            bytes memory code = addr.code;
            // Read first 3 bytes
            bytes32 prefix;
            assembly ("memory-safe") {
                prefix := mload(add(code, 32))
            }
            // Check first 3 bytes: 0xef0100 using mask (bytes32 = 64 hex chars = 32 bytes)
            bytes32 mask = 0xffffff0000000000000000000000000000000000000000000000000000000000;
            bytes32 expected = 0xef01000000000000000000000000000000000000000000000000000000000000;
            if ((prefix & mask) == expected) return false;
        }
        return true;
    }
}
