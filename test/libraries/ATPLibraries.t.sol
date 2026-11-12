// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { Test } from "forge-std/Test.sol";

import { ATPAuthority } from "../../src/libraries/ATPAuthority.sol";
import { ATPFeeRules } from "../../src/libraries/ATPFeeRules.sol";
import { ATPTypes } from "../../src/types/ATPTypes.sol";

/// @dev Exposes the shared libraries next to verbatim copies of the rules they replaced
///      (`_isValidAuthority` in ArbitrationCaseManager, ProtocolConfigRegistry and
///      IntentValidator; the inline fee pair in IntentValidator and SettlementEngine).
contract ATPLibrariesHarness {
    function isValidAuthority(address addr) external view returns (bool) {
        return ATPAuthority.isValidAuthority(addr);
    }

    function legacyIsValidAuthority(address addr) external view returns (bool) {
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

    function isAdmittedFeeSnapshot(ATPTypes.FeeClass feeClass, uint16 totalFeeBps)
        external
        pure
        returns (bool)
    {
        return ATPFeeRules.isAdmittedFeeSnapshot(feeClass, totalFeeBps);
    }

    function legacyFeeRule(ATPTypes.FeeClass feeClass, uint16 totalFeeBps)
        external
        pure
        returns (bool)
    {
        return (feeClass == ATPTypes.FeeClass.SIN && totalFeeBps == 150)
            || (feeClass == ATPTypes.FeeClass.SUPPORTED_STABLECOIN && totalFeeBps == 250);
    }
}

/// @notice The de-duplicated libraries agree with the private copies they replaced.
contract ATPLibrariesTest is Test {
    address private constant TARGET = address(0xA0710);

    ATPLibrariesHarness private harness;

    function setUp() public {
        harness = new ATPLibrariesHarness();
    }

    // ---------------------------------------------------------------- ATPAuthority

    function testAuthorityRuleEdgeCases() public {
        _expectAuthority(hex"", false);
        _expectAuthority(hex"00", true);
        _expectAuthority(hex"ef", true);
        // Foundry's vm.etch only accepts code starting with 0xef01 when it is a well-formed
        // 23-byte EIP-7702 designator, so shorter or malformed 0xef01 prefixes cannot be etched.
        _expectAuthority(abi.encodePacked(hex"ef0100", address(harness)), false); // 23 bytes
        _expectAuthority(hex"ef0000", true);
        _expectAuthority(hex"00ef0100", true);
        assertTrue(harness.isValidAuthority(address(harness)));
        assertTrue(harness.legacyIsValidAuthority(address(harness)));
    }

    function testFuzz_AuthorityRuleMatchesLegacy(bytes memory code) public {
        // See testAuthorityRuleEdgeCases: 0xef01-prefixed code is covered by the designator fuzz.
        vm.assume(code.length < 2 || code[0] != 0xef || code[1] != 0x01);
        vm.etch(TARGET, code);
        assertEq(harness.isValidAuthority(TARGET), harness.legacyIsValidAuthority(TARGET));
    }

    function testFuzz_DesignatorPrefixAlwaysRejected(address delegate) public {
        vm.etch(TARGET, abi.encodePacked(hex"ef0100", delegate));
        assertFalse(harness.isValidAuthority(TARGET));
        assertFalse(harness.legacyIsValidAuthority(TARGET));
    }

    function _expectAuthority(bytes memory code, bool expected) private {
        vm.etch(TARGET, code);
        assertEq(harness.isValidAuthority(TARGET), expected);
        assertEq(harness.legacyIsValidAuthority(TARGET), expected);
    }

    // ----------------------------------------------------------------- ATPFeeRules

    function testFeeRuleAdmitsExactlyTwoPairs() public view {
        uint16[12] memory bps =
            [uint16(0), 1, 100, 149, 150, 151, 249, 250, 251, 300, 10_000, type(uint16).max];
        for (uint8 c; c <= uint8(ATPTypes.FeeClass.SUPPORTED_STABLECOIN); ++c) {
            ATPTypes.FeeClass feeClass = ATPTypes.FeeClass(c);
            for (uint256 i; i < bps.length; ++i) {
                bool expected = (feeClass == ATPTypes.FeeClass.SIN && bps[i] == 150)
                    || (feeClass == ATPTypes.FeeClass.SUPPORTED_STABLECOIN && bps[i] == 250);
                assertEq(harness.isAdmittedFeeSnapshot(feeClass, bps[i]), expected);
                assertEq(harness.legacyFeeRule(feeClass, bps[i]), expected);
            }
        }
    }

    function testFuzz_FeeRuleMatchesLegacy(uint8 classSeed, uint16 totalFeeBps) public view {
        ATPTypes.FeeClass feeClass = ATPTypes.FeeClass(uint8(bound(classSeed, 0, 2)));
        assertEq(
            harness.isAdmittedFeeSnapshot(feeClass, totalFeeBps),
            harness.legacyFeeRule(feeClass, totalFeeBps)
        );
    }
}
