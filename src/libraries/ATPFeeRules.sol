// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { ATPTypes } from "../types/ATPTypes.sol";

/// @notice Shared fee-snapshot admission rule used by IntentValidator, SettlementEngine and
///         ProtocolConfigRegistry.
library ATPFeeRules {
    uint16 internal constant SIN_TOTAL_FEE_BPS = 150;

    /// @notice True only for the two admitted (feeClass, totalFeeBps) pairs:
    ///         SIN/150 and SUPPORTED_STABLECOIN/250.
    function isAdmittedFeeSnapshot(ATPTypes.FeeClass feeClass, uint16 totalFeeBps)
        internal
        pure
        returns (bool)
    {
        return (feeClass == ATPTypes.FeeClass.SIN && totalFeeBps == SIN_TOTAL_FEE_BPS)
            || (feeClass == ATPTypes.FeeClass.SUPPORTED_STABLECOIN && totalFeeBps == 250);
    }
}
