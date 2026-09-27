// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { IERC20 } from "openzeppelin-contracts/token/ERC20/IERC20.sol";

import { ProtocolConfigRegistry } from "../../src/config/ProtocolConfigRegistry.sol";
import { IAtomCore } from "../../src/interfaces/IAtomCore.sol";
import { IEscrowVault } from "../../src/interfaces/IEscrowVault.sol";
import { SettlementEngine } from "../../src/settlement/SettlementEngine.sol";
import { SettlementFeePolicy } from "../../src/settlement/SettlementFeePolicy.sol";
import { ATPTypes } from "../../src/types/ATPTypes.sol";
import { SettlementCoreIntegrationTest } from "../settlement/SettlementCoreIntegration.t.sol";
import { PausableBlacklistToken } from "../settlement/mocks/MockTokens.sol";

/// @notice Full-Core audit regressions for conditional exits outside the dispute lifecycle.
/// @dev Treasury failures affect only fee claims; exact callers can settle after role revocation.
///      Token-wide issuer controls and unhealthy Buyer/Seller transfers remain external risks.
contract FundExitAuditTest is SettlementCoreIntegrationTest {
    uint256 private constant VALUE = 10_000;
    uint256 private constant QUANTITY = 10;
    address private constant KEEPER = address(0xB07);
    address private constant NEXT_COMPANY = address(0xC012);

    function testAudit_CompanyBlacklistBlocksOnlyItsFeeClaimAfterOrdinaryTimeout() public {
        _assertOrdinaryRecipientFailureAndRecovery(COMPANY);
    }

    function testAudit_EcosystemBlacklistCannotRollBackBuyerSellerOrOtherFeeClaims() public {
        _assertOrdinaryRecipientFailureAndRecovery(ECOSYSTEM);
    }

    function testAudit_RevokedEngineCoreRoleDoesNotBlockFundedExit() public {
        (bytes32 atomId, uint256 deadline) =
            _createFunded(address(sin), 101, true, ATPTypes.CompletionMode.ROOT_ONLY);
        bytes32 role = engine.ATOM_CORE_ROLE();
        engine.grantRole(role, address(core));
        engine.revokeRole(role, address(core));
        vm.warp(deadline);

        _executeAndAssertRelease(atomId, address(sin));
        assertFalse(engine.hasRole(role, address(core)));
    }

    function testAudit_RevokedVaultSettlerRoleDoesNotBlockFundedExit() public {
        (bytes32 atomId, uint256 deadline) =
            _createFunded(address(sin), 102, true, ATPTypes.CompletionMode.ROOT_ONLY);
        bytes32 role = vault.SETTLER_ROLE();
        vault.revokeRole(role, address(engine));
        vm.warp(deadline);

        _executeAndAssertRelease(atomId, address(sin));
        assertFalse(vault.hasRole(role, address(engine)));
    }

    function testAudit_RevokedAssetSettlerRoleDoesNotBlockFundedExit() public {
        (bytes32 atomId, uint256 deadline) =
            _createFunded(address(sin), 103, true, ATPTypes.CompletionMode.ROOT_ONLY);
        bytes32 role = assets.SETTLER_ROLE();
        assets.revokeRole(role, address(engine));
        vm.warp(deadline);

        _executeAndAssertRelease(atomId, address(sin));
        assertFalse(assets.hasRole(role, address(engine)));
    }

    function testAudit_AllCompletionModesPermitKeeperExitAtExactDeadline() public {
        for (uint256 mode; mode <= uint256(ATPTypes.CompletionMode.TIMEOUT_ONLY); ++mode) {
            (bytes32 atomId, uint256 deadline) =
                _createFunded(address(sin), 200 + mode, true, ATPTypes.CompletionMode(mode));
            vm.warp(deadline);
            vm.prank(KEEPER);
            assertTrue(core.executeTimeout(atomId));
            _assertFinalized(atomId, ATPTypes.TerminalOutcome.RELEASE);
            _claimOrdinaryFees(atomId);
            assertEq(
                uint8(core.receiptData(atomId).route),
                uint8(IAtomCore.FinalizationRoute.ACTIVE_TIMEOUT)
            );
            assertEq(core.receiptData(atomId).finalizedBy, KEEPER);
            assertEq(vault.totalAccounted(address(sin)), 0);
            assertEq(assets.lockedQuantity(atomId), 0);
        }
        _assertConfigDrained(address(sin));
        assertEq(assets.entitlementOf(ASSET, BUYER), 3 * QUANTITY);
        assertEq(sin.balanceOf(SELLER), 3 * 9_850);
        assertEq(sin.balanceOf(COMPANY), 3 * 75);
        assertEq(sin.balanceOf(ECOSYSTEM), 3 * 75);
    }

    function testAudit_CreationPausePreservesPendingRefundAndActiveTimeoutExit() public {
        (bytes32 pendingId, uint256 pendingDeadline) =
            _createFunded(address(sin), 301, false, ATPTypes.CompletionMode.ROOT_ONLY);
        (bytes32 activeId, uint256 activeDeadline) =
            _createFunded(address(sin), 302, true, ATPTypes.CompletionMode.ROOT_ONLY);
        core.pauseCreation();

        _exitPendingAndActive(pendingId, pendingDeadline, activeId, activeDeadline, address(sin));
        assertTrue(core.paused());
        assertEq(sin.balanceOf(BUYER), 90_000);
        assertEq(sin.balanceOf(SELLER), 9_850);
    }

    function testAudit_TokenAdmissionDisablePreservesPendingRefundAndActiveTimeoutExit() public {
        PausableBlacklistToken token = _fundStablecoin(2 * VALUE);
        (bytes32 pendingId, uint256 pendingDeadline) =
            _createFunded(address(token), 401, false, ATPTypes.CompletionMode.ROOT_ONLY);
        (bytes32 activeId, uint256 activeDeadline) =
            _createFunded(address(token), 402, true, ATPTypes.CompletionMode.ROOT_ONLY);
        feePolicy.disableStablecoin(address(token));

        _exitPendingAndActive(pendingId, pendingDeadline, activeId, activeDeadline, address(token));
        assertEq(token.balanceOf(BUYER), VALUE);
        assertEq(token.balanceOf(SELLER), 9_750);
        assertEq(token.balanceOf(COMPANY), 125);
        assertEq(token.balanceOf(ECOSYSTEM), 125);
    }

    function testAudit_ConfigRotationPreservesOldExitsAndRetiresOnlyAfterDrain() public {
        (bytes32 pendingId, uint256 pendingDeadline) =
            _createFunded(address(sin), 501, false, ATPTypes.CompletionMode.ROOT_ONLY);
        (bytes32 activeId, uint256 activeDeadline) =
            _createFunded(address(sin), 502, true, ATPTypes.CompletionMode.ROOT_ONLY);
        bytes32 nextConfigId = _rotateConfig();
        assertEq(configRegistry.activeConfigId(), nextConfigId);
        assertEq(
            uint8(configRegistry.getConfig(configId).status),
            uint8(ATPTypes.ConfigStatus.SETTLE_ONLY)
        );
        vm.expectRevert(
            abi.encodeWithSelector(
                ProtocolConfigRegistry.ConfigStillInUse.selector, configId, 2, 2, 1, 0
            )
        );
        configRegistry.retireConfig(configId);

        _exitPendingAndActive(pendingId, pendingDeadline, activeId, activeDeadline, address(sin));
        assertEq(sin.balanceOf(COMPANY), 75);
        assertEq(sin.balanceOf(NEXT_COMPANY), 0);
        configRegistry.retireConfig(configId);
        assertEq(
            uint8(configRegistry.getConfig(configId).status), uint8(ATPTypes.ConfigStatus.RETIRED)
        );
    }

    function testAudit_RevokedReservationRoleDoesNotBlockPendingOrReacceptanceRefunds() public {
        (bytes32 pendingId, uint256 deadline) =
            _createFunded(address(sin), 601, false, ATPTypes.CompletionMode.ROOT_ONLY);
        (bytes32 revisedId,) =
            _createFunded(address(sin), 602, false, ATPTypes.CompletionMode.ROOT_ONLY);
        ATPTypes.RevisionTerms memory terms = ATPTypes.RevisionTerms({
            completionMode: ATPTypes.CompletionMode.TIMEOUT_ONLY,
            executionDuration: 2 days,
            challengeWindow: 1 days,
            proposalDeadline: uint64(deadline)
        });
        vm.prank(SELLER);
        core.proposeRevision(revisedId, terms);
        assets.revokeRole(assets.RESERVER_ROLE(), address(core));
        vm.warp(deadline);

        vm.prank(KEEPER);
        assertTrue(core.executeTimeout(pendingId));
        vm.prank(KEEPER);
        assertTrue(core.executeTimeout(revisedId));
        _assertFinalized(pendingId, ATPTypes.TerminalOutcome.EXPIRED);
        _assertFinalized(revisedId, ATPTypes.TerminalOutcome.EXPIRED);
        _assertConfigDrained(address(sin));
        assertEq(sin.balanceOf(BUYER), 100_000);
        assertEq(sin.balanceOf(SELLER), 0);
        assertEq(sin.balanceOf(COMPANY) + sin.balanceOf(ECOSYSTEM), 0);
        assertEq(assets.assetOf(ASSET).available, 1_000);
    }

    function testAudit_UnpaidFeesKeepOldConfigLiveAfterEveryAtomAndAssetHasExited() public {
        (bytes32 atomId, uint256 deadline) =
            _createFunded(address(sin), 701, true, ATPTypes.CompletionMode.TIMEOUT_ONLY);
        _rotateConfig();
        vm.warp(deadline);
        vm.prank(KEEPER);
        assertTrue(core.executeTimeout(atomId));
        _assertFinalized(atomId, ATPTypes.TerminalOutcome.RELEASE);
        assertEq(core.activeAtomsForConfig(configId), 0);
        assertEq(vault.activeEscrowsForConfig(configId), 0);
        assertEq(assets.activeLocksForConfig(configId), 0);
        assertEq(sin.balanceOf(SELLER), 9_850);
        assertEq(vault.totalFeeClaims(address(sin)), 150);
        vm.expectRevert(
            abi.encodeWithSelector(
                ProtocolConfigRegistry.ConfigStillInUse.selector, configId, 0, 0, 0, 2
            )
        );
        configRegistry.retireConfig(configId);

        vm.prank(KEEPER);
        vault.claimFee(atomId, IEscrowVault.FeeKind.COMPANY);
        vm.expectRevert(
            abi.encodeWithSelector(
                ProtocolConfigRegistry.ConfigStillInUse.selector, configId, 0, 0, 0, 1
            )
        );
        configRegistry.retireConfig(configId);
        vm.prank(KEEPER);
        vault.claimFee(atomId, IEscrowVault.FeeKind.ECOSYSTEM);
        configRegistry.retireConfig(configId);
        _assertConfigDrained(address(sin));
        assertEq(sin.balanceOf(COMPANY), 75);
        assertEq(sin.balanceOf(NEXT_COMPANY), 0);
    }

    function _assertOrdinaryRecipientFailureAndRecovery(address recipient) private {
        PausableBlacklistToken token = _fundStablecoin(VALUE);
        (bytes32 atomId, uint256 deadline) =
            _createFunded(address(token), 100, true, ATPTypes.CompletionMode.ROOT_ONLY);
        token.setBlacklisted(recipient, true);
        vm.warp(deadline);

        vm.prank(KEEPER);
        assertTrue(core.executeTimeout(atomId));
        _assertFinalized(atomId, ATPTypes.TerminalOutcome.RELEASE);
        assertEq(token.balanceOf(SELLER), 9_750);
        assertEq(core.activeAtomsForConfig(configId), 0);
        assertEq(vault.activeEscrowsForConfig(configId), 0);
        assertEq(assets.activeLocksForConfig(configId), 0);
        assertEq(vault.totalAccounted(address(token)), 250);
        assertEq(vault.totalFeeClaims(address(token)), 250);
        assertEq(vault.activeFeeClaimsForConfig(configId), 2);
        IEscrowVault.FeeKind blockedKind =
            recipient == COMPANY ? IEscrowVault.FeeKind.COMPANY : IEscrowVault.FeeKind.ECOSYSTEM;
        IEscrowVault.FeeKind otherKind =
            recipient == COMPANY ? IEscrowVault.FeeKind.ECOSYSTEM : IEscrowVault.FeeKind.COMPANY;
        vm.expectRevert(
            abi.encodeWithSelector(PausableBlacklistToken.Blacklisted.selector, recipient)
        );
        vm.prank(KEEPER);
        vault.claimFee(atomId, blockedKind);
        assertFalse(vault.feeClaimOf(atomId, blockedKind).claimed);
        assertEq(vault.totalAccounted(address(token)), 250);
        vm.prank(KEEPER);
        vault.claimFee(atomId, otherKind);
        assertEq(vault.totalAccounted(address(token)), 125);
        assertEq(vault.activeFeeClaimsForConfig(configId), 1);
        assertEq(token.balanceOf(recipient), 0);

        token.setBlacklisted(recipient, false);
        vm.prank(KEEPER);
        vault.claimFee(atomId, blockedKind);
        _assertConfigDrained(address(token));
        _assertFinalized(atomId, ATPTypes.TerminalOutcome.RELEASE);
        assertEq(token.balanceOf(SELLER), 9_750);
        assertEq(token.balanceOf(COMPANY), 125);
        assertEq(token.balanceOf(ECOSYSTEM), 125);
    }

    function _fundStablecoin(uint256 amount) private returns (PausableBlacklistToken token) {
        token = new PausableBlacklistToken();
        feePolicy.enableStablecoin(address(token));
        token.mint(BUYER, amount);
        vm.prank(BUYER);
        token.approve(address(vault), type(uint256).max);
    }

    function _createFunded(
        address token,
        uint256 salt,
        bool activate,
        ATPTypes.CompletionMode completionMode
    ) private returns (bytes32 atomId, uint256 deadline) {
        ATPTypes.TimePolicy memory timePolicy =
            ATPTypes.TimePolicy({
                acceptanceWindow: 1 days,
                reacceptanceWindow: 1 days,
                executionDuration: 1 days,
                challengeWindow: 1 days
            });
        ATPTypes.AssetPolicy memory assetPolicy = ATPTypes.AssetPolicy({
            assetId: ASSET, releaseDisposition: ATPTypes.AssetDisposition.ENTITLE_BUYER
        });
        ATPTypes.ResolutionPolicy memory resolutionPolicy;
        resolutionPolicy.openingMode = ATPTypes.DisputeOpeningMode.DISABLED;
        deadline = vm.getBlockTimestamp() + 1 days;
        ATPTypes.AtomIntent memory intent = ATPTypes.AtomIntent({
            profileId: keccak256("DIRECT_COMMERCE"),
            rootBuyer: BUYER,
            rootSeller: SELLER,
            payer: BUYER,
            refundBeneficiary: BUYER,
            objectRef: OBJECT_REF,
            quantity: QUANTITY,
            settlementToken: token,
            grossValue: VALUE,
            acceptanceMode: ATPTypes.AcceptanceMode.SELLER,
            completionMode: completionMode,
            timePolicyHash: intentValidator.hashTimePolicy(timePolicy),
            assetPolicyHash: intentValidator.hashAssetPolicy(assetPolicy),
            resolutionPolicyHash: intentValidator.hashResolutionPolicy(resolutionPolicy),
            expectedFeePolicyHash: feePolicy.snapshotHash(token),
            commercialPolicyHash: keccak256("fund-exit-audit-terms"),
            configId: configId,
            intentDeadline: uint64(deadline),
            intentSalt: salt
        });
        vm.prank(BUYER);
        atomId = core.createAndEscrow(
            intent,
            timePolicy,
            assetPolicy,
            resolutionPolicy,
            bytes(""),
            bytes(""),
            bytes(""),
            bytes("")
        );
        if (activate) {
            vm.prank(SELLER);
            core.acceptOriginal(atomId);
            deadline = vm.getBlockTimestamp() + 2 days;
        }
    }

    function _executeAndAssertRelease(bytes32 atomId, address token) private {
        vm.prank(KEEPER);
        assertTrue(core.executeTimeout(atomId));
        _assertFinalized(atomId, ATPTypes.TerminalOutcome.RELEASE);
        _claimOrdinaryFees(atomId);
        _assertConfigDrained(token);
        assertEq(assets.lockedQuantity(atomId), 0);
        assertEq(assets.entitlementOf(ASSET, BUYER), QUANTITY);
        uint256 totalFee = token == address(sin) ? 150 : 250;
        assertEq(IERC20(token).balanceOf(SELLER), VALUE - totalFee);
        assertEq(IERC20(token).balanceOf(COMPANY), totalFee / 2);
        assertEq(IERC20(token).balanceOf(ECOSYSTEM), totalFee - totalFee / 2);
        assertEq(IERC20(token).balanceOf(address(0xFEE)), 0);
    }

    function _exitPendingAndActive(
        bytes32 pendingId,
        uint256 pendingDeadline,
        bytes32 activeId,
        uint256 activeDeadline,
        address token
    ) private {
        vm.warp(pendingDeadline);
        vm.prank(KEEPER);
        assertTrue(core.executeTimeout(pendingId));
        _assertFinalized(pendingId, ATPTypes.TerminalOutcome.EXPIRED);
        assertEq(vault.totalAccounted(token), VALUE);
        vm.warp(activeDeadline);
        vm.prank(KEEPER);
        assertTrue(core.executeTimeout(activeId));
        _assertFinalized(activeId, ATPTypes.TerminalOutcome.RELEASE);
        _claimOrdinaryFees(activeId);
        _assertConfigDrained(token);
        assertEq(assets.lockedQuantity(activeId), 0);
        assertEq(assets.entitlementOf(ASSET, BUYER), QUANTITY);
    }

    function _assertFinalized(bytes32 atomId, ATPTypes.TerminalOutcome expected) private view {
        (ATPTypes.AtomState state, ATPTypes.TerminalOutcome outcome,,) = core.atomStatus(atomId);
        assertEq(uint8(state), uint8(ATPTypes.AtomState.FINALIZED));
        assertEq(uint8(outcome), uint8(expected));
        assertTrue(vault.escrowOf(atomId).settled);
        assertTrue(engine.settled(atomId));
        assertTrue(core.receiptData(atomId).finalized);
    }

    function _assertConfigDrained(address token) private view {
        assertEq(core.activeAtomsForConfig(configId), 0);
        assertEq(vault.activeEscrowsForConfig(configId), 0);
        assertEq(vault.activeFeeClaimsForConfig(configId), 0);
        assertEq(vault.totalFeeClaims(token), 0);
        assertEq(vault.totalAccounted(token), 0);
        assertEq(IERC20(token).balanceOf(address(vault)), 0);
        assertEq(assets.activeLocksForConfig(configId), 0);
        assertTrue(assets.conservationHolds(ASSET));
    }

    function _claimOrdinaryFees(bytes32 atomId) private {
        vm.prank(KEEPER);
        vault.claimFee(atomId, IEscrowVault.FeeKind.COMPANY);
        vm.prank(KEEPER);
        vault.claimFee(atomId, IEscrowVault.FeeKind.ECOSYSTEM);
    }

    function _rotateConfig() private returns (bytes32 nextConfigId) {
        SettlementFeePolicy nextPolicy = new SettlementFeePolicy(
            address(this),
            address(this),
            address(vault),
            address(sin),
            NEXT_COMPANY,
            ECOSYSTEM,
            address(0xFEE)
        );
        SettlementEngine nextEngine =
            new SettlementEngine(address(this), address(core), vault, assets, nextPolicy);
        vault.grantRole(vault.SETTLER_ROLE(), address(nextEngine));
        assets.grantRole(assets.SETTLER_ROLE(), address(nextEngine));
        ProtocolConfigRegistry.ConfigInput memory modules = ProtocolConfigRegistry.ConfigInput({
            escrowVault: address(vault),
            assetRegistry: address(assets),
            feePolicy: address(nextPolicy),
            settlementEngine: address(nextEngine),
            delegationManager: address(delegation),
            arbitrationCaseManager: address(arbitration),
            authorityProfileHash: arbitration.authorityProfileHash()
        });
        nextConfigId = configRegistry.registerConfig(modules);
        configRegistry.activateConfig(nextConfigId);
    }
}
