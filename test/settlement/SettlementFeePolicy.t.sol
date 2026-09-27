// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { Test } from "forge-std/Test.sol";

import { ISettlementFeePolicy } from "../../src/interfaces/ISettlementFeePolicy.sol";
import { ATPHashing } from "../../src/libraries/ATPHashing.sol";
import { SettlementFeePolicy } from "../../src/settlement/SettlementFeePolicy.sol";
import { EscrowVault } from "../../src/settlement/EscrowVault.sol";
import { ATPTypes } from "../../src/types/ATPTypes.sol";
import { MockERC20 } from "./mocks/MockTokens.sol";

contract SettlementFeePolicyTest is Test {
    MockERC20 internal sin;
    MockERC20 internal stablecoin;
    MockERC20 internal unsupported;
    EscrowVault internal vault;
    SettlementFeePolicy internal policy;

    address internal constant COMPANY = address(0xC011);
    address internal constant ECOSYSTEM = address(0xEC05);
    address internal constant GUARDIAN = address(0x600D);
    address internal constant UNAUTHORIZED = address(0xBAD);

    function setUp() public {
        sin = new MockERC20("Sinera", "SIN");
        stablecoin = new MockERC20("USD Stable", "USDS");
        unsupported = new MockERC20("Unsupported", "NOPE");
        vault = new EscrowVault(address(this), address(this));
        policy = new SettlementFeePolicy(
            address(this),
            GUARDIAN,
            address(vault),
            address(sin),
            COMPANY,
            ECOSYSTEM,
            address(0xFEE)
        );
        policy.enableStablecoin(address(stablecoin));
    }

    function test_ConstructorBindsVaultSINImmutableTreasuriesAndGuardian() public view {
        assertEq(policy.escrowVault(), address(vault));
        assertEq(policy.sinToken(), address(sin));
        assertEq(policy.companyTreasury(), COMPANY);
        assertEq(policy.ecosystemTreasury(), ECOSYSTEM);
        assertTrue(policy.hasRole(policy.TOKEN_GUARDIAN_ROLE(), GUARDIAN));
        assertEq(
            uint8(policy.tokenStatus(address(sin))), uint8(ISettlementFeePolicy.TokenStatus.ENABLED)
        );
    }

    function test_ConstructorRejectsCompanyTreasuryEqualToVault() public {
        vm.expectRevert(
            abi.encodeWithSelector(
                SettlementFeePolicy.TreasuryCannotBeEscrowVault.selector, address(vault)
            )
        );
        new SettlementFeePolicy(
            address(this),
            GUARDIAN,
            address(vault),
            address(sin),
            address(vault),
            ECOSYSTEM,
            address(0xFEE)
        );
    }

    function test_ConstructorRejectsEcosystemTreasuryEqualToVault() public {
        vm.expectRevert(
            abi.encodeWithSelector(
                SettlementFeePolicy.TreasuryCannotBeEscrowVault.selector, address(vault)
            )
        );
        new SettlementFeePolicy(
            address(this),
            GUARDIAN,
            address(vault),
            address(sin),
            COMPANY,
            address(vault),
            address(0xFEE)
        );
    }

    function test_SINSnapshotUses150BpsAndSnapshottedRecipients() public view {
        ATPTypes.FeeSnapshot memory fee = policy.snapshot(address(sin));

        assertEq(uint8(fee.feeClass), uint8(ATPTypes.FeeClass.SIN));
        assertEq(fee.totalFeeBps, 150);
        assertEq(fee.companyTreasury, COMPANY);
        assertEq(fee.ecosystemTreasury, ECOSYSTEM);
    }

    function test_EnabledStablecoinSnapshotUses250Bps() public view {
        ATPTypes.FeeSnapshot memory fee = policy.snapshot(address(stablecoin));

        assertEq(uint8(fee.feeClass), uint8(ATPTypes.FeeClass.SUPPORTED_STABLECOIN));
        assertEq(fee.totalFeeBps, 250);
        assertEq(
            uint8(policy.tokenStatus(address(stablecoin))),
            uint8(ISettlementFeePolicy.TokenStatus.ENABLED)
        );
    }

    function test_SnapshotHashUsesCanonicalCoreHash() public view {
        ATPTypes.FeeSnapshot memory fee = policy.snapshot(address(sin));
        assertEq(policy.snapshotHash(address(sin)), ATPHashing.hashFeeSnapshot(fee));
        // Independent cast abi-encode/keccak vector for the fixed addresses in this fixture.
        assertEq(
            policy.snapshotHash(address(sin)),
            0x17678b491823ed43a30b70ba3b1ba930e2caeea194ed63a49807ad7a2326580d
        );
    }

    function test_DisputeTermsAreImmutableAndIncludedInConsentHash() public view {
        ATPTypes.FeeSnapshot memory fee = policy.snapshot(address(sin));
        assertEq(fee.disputeFeeBps, 1500);
        assertEq(fee.selfSettlementFeeBps, 500);
        assertEq(fee.disputeFeeTreasury, address(0xFEE));
        assertEq(policy.disputeFeeTreasury(), address(0xFEE));
        bytes32 original = ATPHashing.hashFeeSnapshot(fee);
        fee.disputeFeeBps = 1499;
        assertNotEq(ATPHashing.hashFeeSnapshot(fee), original);
        fee.disputeFeeBps = 1500;
        fee.selfSettlementFeeBps = 499;
        assertNotEq(ATPHashing.hashFeeSnapshot(fee), original);
        fee.selfSettlementFeeBps = 500;
        fee.disputeFeeTreasury = COMPANY;
        assertNotEq(ATPHashing.hashFeeSnapshot(fee), original);
    }

    function test_DisputeTreasuryCannotBeZeroOrVault() public {
        vm.expectRevert(SettlementFeePolicy.ZeroAddress.selector);
        new SettlementFeePolicy(
            address(this), GUARDIAN, address(vault), address(sin), COMPANY, ECOSYSTEM, address(0)
        );
        vm.expectRevert(
            abi.encodeWithSelector(
                SettlementFeePolicy.TreasuryCannotBeEscrowVault.selector, address(vault)
            )
        );
        new SettlementFeePolicy(
            address(this),
            GUARDIAN,
            address(vault),
            address(sin),
            COMPANY,
            ECOSYSTEM,
            address(vault)
        );
    }

    function test_UnlistedTokenReverts() public {
        assertEq(
            uint8(policy.tokenStatus(address(unsupported))),
            uint8(ISettlementFeePolicy.TokenStatus.UNLISTED)
        );
        vm.expectRevert(
            abi.encodeWithSelector(
                SettlementFeePolicy.UnsupportedSettlementToken.selector, address(unsupported)
            )
        );
        policy.snapshot(address(unsupported));
    }

    function test_GuardianCanDisableButCannotEnableStablecoin() public {
        vm.prank(GUARDIAN);
        policy.disableStablecoin(address(stablecoin));

        assertEq(
            uint8(policy.tokenStatus(address(stablecoin))),
            uint8(ISettlementFeePolicy.TokenStatus.DISABLED)
        );
        vm.expectRevert(
            abi.encodeWithSelector(
                SettlementFeePolicy.UnsupportedSettlementToken.selector, address(stablecoin)
            )
        );
        policy.snapshot(address(stablecoin));

        vm.prank(GUARDIAN);
        vm.expectRevert();
        policy.enableStablecoin(address(stablecoin));
    }

    function test_PolicyAdminCanReenableDisabledStablecoin() public {
        vm.prank(GUARDIAN);
        policy.disableStablecoin(address(stablecoin));

        policy.enableStablecoin(address(stablecoin));
        assertEq(
            uint8(policy.tokenStatus(address(stablecoin))),
            uint8(ISettlementFeePolicy.TokenStatus.ENABLED)
        );
        assertEq(policy.snapshot(address(stablecoin)).totalFeeBps, 250);
    }

    function test_UnauthorizedAccountCannotDisableStablecoin() public {
        vm.prank(UNAUTHORIZED);
        vm.expectRevert(
            abi.encodeWithSelector(
                SettlementFeePolicy.UnauthorizedTokenDisabler.selector, UNAUTHORIZED
            )
        );
        policy.disableStablecoin(address(stablecoin));
    }

    function test_GuardianCannotDisableSIN() public {
        vm.prank(GUARDIAN);
        vm.expectRevert(SettlementFeePolicy.SINCannotBeStablecoin.selector);
        policy.disableStablecoin(address(sin));
    }

    function test_OnlyPolicyAdminCanAdmitFutureStablecoinAddress() public {
        vm.prank(UNAUTHORIZED);
        vm.expectRevert();
        policy.enableStablecoin(address(unsupported));

        policy.enableStablecoin(address(unsupported));
        assertEq(
            uint8(policy.tokenStatus(address(unsupported))),
            uint8(ISettlementFeePolicy.TokenStatus.ENABLED)
        );
    }

    function test_EnableRejectsAddressWithoutCode() public {
        vm.expectRevert(
            abi.encodeWithSelector(SettlementFeePolicy.InvalidToken.selector, UNAUTHORIZED)
        );
        policy.enableStablecoin(UNAUTHORIZED);
    }
}
