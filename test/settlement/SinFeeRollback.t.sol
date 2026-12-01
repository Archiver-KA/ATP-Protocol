// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { Test } from "forge-std/Test.sol";
import { IERC20 } from "openzeppelin-contracts/token/ERC20/IERC20.sol";

import { AssetRegistry } from "../../src/asset/AssetRegistry.sol";
import { TimeExecutor } from "../../src/automation/TimeExecutor.sol";
import { ProtocolConfigRegistry } from "../../src/config/ProtocolConfigRegistry.sol";
import { AtomCore } from "../../src/core/AtomCore.sol";
import { IntentValidator } from "../../src/core/IntentValidator.sol";
import { DelegationManager } from "../../src/delegation/DelegationManager.sol";
import { IEscrowVault } from "../../src/interfaces/IEscrowVault.sol";
import { ArbitrationAwardAuthority } from "../../src/resolution/ArbitrationAwardAuthority.sol";
import { ArbitrationCaseManager } from "../../src/resolution/ArbitrationCaseManager.sol";
import { EscrowVault } from "../../src/settlement/EscrowVault.sol";
import { SettlementEngine } from "../../src/settlement/SettlementEngine.sol";
import { SettlementFeePolicy } from "../../src/settlement/SettlementFeePolicy.sol";
import { ATPTypes } from "../../src/types/ATPTypes.sol";
import {
    FeeOnTransferToken,
    MockERC20,
    PausableBlacklistToken,
    SenderFeeToken
} from "./mocks/MockTokens.sol";

contract RollbackAuthorityActor { }

/// @notice Executable specification for a SIN token that is not the canonical one: a failed
///         collection rolls the release back, and the Atom still releases on the 250 BPS
///         stablecoin fee without the Seller once an election, a rate or a publisher goes away.
contract SinFeeRollbackTest is Test {
    enum Cause {
        PAUSED,
        BLACKLISTED,
        FEE_ON_TRANSFER,
        PAYER_SURCHARGE
    }

    struct Snapshot {
        uint8 state;
        bool engineSettled;
        bool escrowSettled;
        uint256 stableAccounted;
        uint256 sinAccounted;
        uint256 sellerSin;
        uint256 vaultSin;
        uint256 sinAllowance;
        uint256 sellerStable;
        uint256 activeClaims;
        uint256 lockedAsset;
        uint256 maxSinFee;
        uint64 electionUntil;
    }

    address internal constant BUYER = address(0xB0B);
    address internal constant SELLER = address(0x5E11);
    address internal constant KEEPER = address(0x4EE9);
    address internal constant PUBLISHER = address(0xCAFE);
    address internal constant COMPANY = address(0xC011);
    address internal constant ECOSYSTEM = address(0xEC05);
    bytes32 internal constant OBJECT_REF = keccak256("rollback-asset");
    uint256 internal constant GROSS = 100_000;
    uint256 internal constant SIN_FEE = 1_500; // floor(100_000 * 150 / 10_000) at a 1:1 rate

    IERC20 internal sin;
    PausableBlacklistToken internal controlled;
    FeeOnTransferToken internal taxed;
    SenderFeeToken internal surcharged;
    uint256 internal sellerSinFunding;
    MockERC20 internal stable;
    ProtocolConfigRegistry internal configRegistry;
    AtomCore internal core;
    IntentValidator internal intentValidator;
    SettlementFeePolicy internal feePolicy;
    EscrowVault internal vault;
    AssetRegistry internal assets;
    SettlementEngine internal engine;
    TimeExecutor internal timeExecutor;
    bytes32 internal configId;
    bytes32 internal asset;
    uint256 internal releaseAt;

    function test_PausedSinRollsBackRelease() public {
        bytes32 atomId = _stuckAtom(Cause.PAUSED, 30 days, 30 days);
        _assertRollsBack(atomId, Cause.PAUSED);
    }

    function test_BlacklistedSellerRollsBackRelease() public {
        bytes32 atomId = _stuckAtom(Cause.BLACKLISTED, 30 days, 30 days);
        _assertRollsBack(atomId, Cause.BLACKLISTED);
    }

    function test_FeeOnTransferSinRollsBackRelease() public {
        bytes32 atomId = _stuckAtom(Cause.FEE_ON_TRANSFER, 30 days, 30 days);
        _assertRollsBack(atomId, Cause.FEE_ON_TRANSFER);
    }

    /// @dev The Vault receives exactly the fee but the Seller is debited more.
    function test_PayerSurchargeSinRollsBackRelease() public {
        bytes32 atomId = _stuckAtom(Cause.PAYER_SURCHARGE, 30 days, 30 days);
        _assertRollsBack(atomId, Cause.PAYER_SURCHARGE);
    }

    function test_RateExpiryReleasesStuckAtomWithoutSeller() public {
        for (uint8 cause; cause <= uint8(type(Cause).max); ++cause) {
            bytes32 atomId = _stuckAtom(Cause(cause), 30 days, 1 hours);
            _assertRollsBack(atomId, Cause(cause));
            vm.warp(releaseAt + 1 hours + 1);
            _assertKeeperReleasesOnStablecoinFee(atomId);
        }
    }

    function test_ElectionExpiryReleasesStuckAtomWithoutSeller() public {
        for (uint8 cause; cause <= uint8(type(Cause).max); ++cause) {
            bytes32 atomId = _stuckAtom(Cause(cause), 1 hours, 30 days);
            _assertRollsBack(atomId, Cause(cause));
            vm.warp(releaseAt + 1 hours + 1);
            _assertKeeperReleasesOnStablecoinFee(atomId);
        }
    }

    function test_PolicyAdminRemovingPublisherReleasesStuckAtomWithoutSeller() public {
        for (uint8 cause; cause <= uint8(type(Cause).max); ++cause) {
            bytes32 atomId = _stuckAtom(Cause(cause), 30 days, 30 days);
            _assertRollsBack(atomId, Cause(cause));
            // This test contract holds POLICY_ADMIN_ROLE; removing the publisher deletes the rate.
            feePolicy.setSinRatePublisher(address(stable), address(0));
            _assertKeeperReleasesOnStablecoinFee(atomId);
        }
    }

    function test_PolicyAdminReplacingPublisherReleasesStuckAtomWithoutSeller() public {
        for (uint8 cause; cause <= uint8(type(Cause).max); ++cause) {
            bytes32 atomId = _stuckAtom(Cause(cause), 30 days, 30 days);
            _assertRollsBack(atomId, Cause(cause));
            // Appointing a different publisher also deletes the pair's outstanding rate.
            feePolicy.setSinRatePublisher(address(stable), address(0xB0B2));
            assertEq(feePolicy.sinRatePublisher(address(stable)), address(0xB0B2));
            _assertKeeperReleasesOnStablecoinFee(atomId);
        }
    }

    function test_SellerRevokingElectionReleasesStuckAtom() public {
        for (uint8 cause; cause <= uint8(type(Cause).max); ++cause) {
            bytes32 atomId = _stuckAtom(Cause(cause), 30 days, 30 days);
            _assertRollsBack(atomId, Cause(cause));
            vm.prank(SELLER);
            engine.setSinFeeElection(atomId, 0, 0);
            _assertKeeperReleasesOnStablecoinFee(atomId);
        }
    }

    function test_SellerRevokingAllowanceReleasesStuckAtom() public {
        for (uint8 cause; cause <= uint8(type(Cause).max); ++cause) {
            bytes32 atomId = _stuckAtom(Cause(cause), 30 days, 30 days);
            _assertRollsBack(atomId, Cause(cause));
            // Approval does not move tokens, so neither the pause nor the blocklist stops it.
            vm.prank(SELLER);
            sin.approve(address(engine), 0);
            _assertKeeperReleasesOnStablecoinFee(atomId);
        }
    }

    function test_TimeExecutorBatchIsolatesStuckAtom() public {
        bytes32 stuck = _stuckAtom(Cause.PAUSED, 30 days, 30 days);
        bytes32 healthy = _openAtom(2);
        vm.warp(releaseAt);
        bytes32[] memory batch = new bytes32[](2);
        batch[0] = stuck;
        batch[1] = healthy;

        vm.expectEmit(address(timeExecutor));
        emit TimeExecutor.TimeoutExecutionResult(
            stuck,
            KEEPER,
            false,
            false,
            abi.encodeWithSelector(PausableBlacklistToken.TokenPaused.selector)
        );
        vm.prank(KEEPER);
        (bool[] memory successes, bool[] memory finalizeds) = timeExecutor.executeBatch(batch);
        assertFalse(successes[0]);
        assertFalse(finalizeds[0]);
        assertTrue(successes[1]);
        assertTrue(finalizeds[1]);
        assertEq(_state(stuck), uint8(ATPTypes.AtomState.ACTIVE));
        assertEq(_state(healthy), uint8(ATPTypes.AtomState.FINALIZED));
        assertEq(stable.balanceOf(SELLER), GROSS - GROSS / 40);

        feePolicy.setSinRatePublisher(address(stable), address(0));
        batch = new bytes32[](1);
        batch[0] = stuck;
        vm.prank(KEEPER);
        (successes, finalizeds) = timeExecutor.executeBatch(batch);
        assertTrue(successes[0]);
        assertTrue(finalizeds[0]);
        assertEq(_state(stuck), uint8(ATPTypes.AtomState.FINALIZED));
        assertEq(stable.balanceOf(SELLER), 2 * (GROSS - GROSS / 40));
        assertEq(sin.balanceOf(SELLER), sellerSinFunding);
    }

    /// @dev Deploys a stack whose SIN has the given defect, opens an Atom, elects SIN with a live
    ///      rate, funds and approves the fee, then applies the defect. `releaseAt` is the
    ///      Atom's ordinary timeout; callers warp to it.
    function _stuckAtom(Cause cause, uint64 electionFor, uint64 rateFor)
        private
        returns (bytes32 atomId)
    {
        _deploy(cause);
        atomId = _openAtom(1);
        feePolicy.setSinRatePublisher(address(stable), PUBLISHER);
        vm.prank(PUBLISHER);
        feePolicy.publishSinRate(address(stable), 1, 1, uint64(releaseAt) + rateFor);
        // A payer surcharge needs the extra balance, so the exact-debit check is what fails.
        sellerSinFunding = cause == Cause.PAYER_SURCHARGE ? SIN_FEE + SIN_FEE / 100 : SIN_FEE;
        if (cause == Cause.FEE_ON_TRANSFER) taxed.mint(SELLER, sellerSinFunding);
        else if (cause == Cause.PAYER_SURCHARGE) surcharged.mint(SELLER, sellerSinFunding);
        else controlled.mint(SELLER, sellerSinFunding);
        vm.startPrank(SELLER);
        engine.setSinFeeElection(atomId, SIN_FEE, uint64(releaseAt) + electionFor);
        sin.approve(address(engine), SIN_FEE);
        vm.stopPrank();
        if (cause == Cause.PAUSED) controlled.setPaused(true);
        if (cause == Cause.BLACKLISTED) controlled.setBlacklisted(SELLER, true);
        if (cause == Cause.PAYER_SURCHARGE) surcharged.setChargedSender(SELLER);
    }

    function _assertRollsBack(bytes32 atomId, Cause cause) private {
        bytes memory reason;
        if (cause == Cause.PAUSED) {
            reason = abi.encodeWithSelector(PausableBlacklistToken.TokenPaused.selector);
        } else if (cause == Cause.BLACKLISTED) {
            reason = abi.encodeWithSelector(PausableBlacklistToken.Blacklisted.selector, SELLER);
        } else if (cause == Cause.FEE_ON_TRANSFER) {
            reason = abi.encodeWithSelector(
                EscrowVault.ExactDepositRequired.selector, SIN_FEE, SIN_FEE - SIN_FEE / 100
            );
        } else {
            reason = abi.encodeWithSelector(
                EscrowVault.ExactPayerDebitRequired.selector, SIN_FEE, SIN_FEE + SIN_FEE / 100
            );
        }
        Snapshot memory before = _snapshot(atomId);
        assertEq(before.state, uint8(ATPTypes.AtomState.ACTIVE));
        // The Buyer's confirmation before the challenge deadline and a keeper's timeout at it
        // both reach the same collection and both roll back completely.
        vm.warp(releaseAt - 1);
        vm.expectRevert(reason);
        vm.prank(BUYER);
        core.confirmCompletion(atomId);
        _assertUnchanged(before, _snapshot(atomId));
        vm.warp(releaseAt);
        vm.expectRevert(reason);
        vm.prank(KEEPER);
        core.executeTimeout(atomId);
        _assertUnchanged(before, _snapshot(atomId));
    }

    function _assertKeeperReleasesOnStablecoinFee(bytes32 atomId) private {
        vm.prank(KEEPER);
        assertTrue(core.executeTimeout(atomId));
        assertEq(_state(atomId), uint8(ATPTypes.AtomState.FINALIZED));
        assertEq(stable.balanceOf(SELLER), GROSS - GROSS / 40);
        assertEq(sin.balanceOf(SELLER), sellerSinFunding);
        assertEq(vault.totalAccounted(address(sin)), 0);
        IEscrowVault.FeeClaimView memory company =
            vault.feeClaimOf(atomId, IEscrowVault.FeeKind.COMPANY);
        IEscrowVault.FeeClaimView memory ecosystem =
            vault.feeClaimOf(atomId, IEscrowVault.FeeKind.ECOSYSTEM);
        assertEq(company.token, address(stable));
        assertEq(ecosystem.token, address(stable));
        assertEq(company.amount + ecosystem.amount, GROSS / 40);
    }

    function _snapshot(bytes32 atomId) private view returns (Snapshot memory s) {
        s.state = _state(atomId);
        s.engineSettled = engine.settled(atomId);
        s.escrowSettled = vault.escrowOf(atomId).settled;
        s.stableAccounted = vault.totalAccounted(address(stable));
        s.sinAccounted = vault.totalAccounted(address(sin));
        s.sellerSin = sin.balanceOf(SELLER);
        s.vaultSin = sin.balanceOf(address(vault));
        s.sinAllowance = sin.allowance(SELLER, address(engine));
        s.sellerStable = stable.balanceOf(SELLER);
        s.activeClaims = vault.activeFeeClaimsForConfig(configId);
        s.lockedAsset = assets.lockedQuantity(atomId);
        (s.maxSinFee, s.electionUntil) = engine.sinFeeElections(atomId);
    }

    function _assertUnchanged(Snapshot memory a, Snapshot memory b) private pure {
        assertEq(a.state, b.state, "atom state");
        assertEq(a.engineSettled, b.engineSettled, "engine settled");
        assertEq(a.escrowSettled, b.escrowSettled, "escrow settled");
        assertEq(a.stableAccounted, b.stableAccounted, "stablecoin accounted");
        assertEq(a.sinAccounted, b.sinAccounted, "SIN accounted");
        assertEq(a.sellerSin, b.sellerSin, "seller SIN");
        assertEq(a.vaultSin, b.vaultSin, "vault SIN");
        assertEq(a.sinAllowance, b.sinAllowance, "SIN allowance");
        assertEq(a.sellerStable, b.sellerStable, "seller stablecoin");
        assertEq(a.activeClaims, b.activeClaims, "fee claims");
        assertEq(a.lockedAsset, b.lockedAsset, "asset lock");
        assertEq(a.maxSinFee, b.maxSinFee, "election cap");
        assertEq(a.electionUntil, b.electionUntil, "election expiry");
    }

    function _state(bytes32 atomId) private view returns (uint8) {
        (ATPTypes.AtomState state,,,) = core.atomStatus(atomId);
        return uint8(state);
    }

    function _deploy(Cause cause) private {
        if (cause == Cause.FEE_ON_TRANSFER) {
            taxed = new FeeOnTransferToken();
            sin = IERC20(address(taxed));
        } else if (cause == Cause.PAYER_SURCHARGE) {
            surcharged = new SenderFeeToken();
            sin = IERC20(address(surcharged));
        } else {
            controlled = new PausableBlacklistToken();
            sin = IERC20(address(controlled));
        }
        stable = new MockERC20("USD Coin", "USDC");
        configRegistry = new ProtocolConfigRegistry(address(this), address(this));
        intentValidator = new IntentValidator();
        core = new AtomCore(address(configRegistry), address(intentValidator));
        configRegistry.bindAtomCore(address(core));
        vault = new EscrowVault(address(this), address(core));
        feePolicy = new SettlementFeePolicy(
            address(this),
            address(this),
            address(vault),
            address(sin),
            COMPANY,
            ECOSYSTEM,
            address(0xFEE)
        );
        assets = new AssetRegistry(address(this), address(core));
        engine = new SettlementEngine(address(this), address(core), vault, assets, feePolicy);
        DelegationManager delegation = new DelegationManager(address(this), address(core));
        ArbitrationCaseManager arbitration = new ArbitrationCaseManager(
            address(core),
            address(new RollbackAuthorityActor()),
            address(new RollbackAuthorityActor()),
            address(new RollbackAuthorityActor()),
            address(
                new ArbitrationAwardAuthority(address(0xA1101), address(0xA1102), address(0xA1103))
            )
        );
        configId = configRegistry.registerConfig(
            ProtocolConfigRegistry.ConfigInput({
                escrowVault: address(vault),
                assetRegistry: address(assets),
                feePolicy: address(feePolicy),
                settlementEngine: address(engine),
                delegationManager: address(delegation),
                arbitrationCaseManager: address(arbitration),
                authorityProfileHash: arbitration.authorityProfileHash()
            })
        );
        vault.grantRole(vault.DEPOSITOR_ROLE(), address(core));
        assets.grantRole(assets.RESERVER_ROLE(), address(core));
        assets.grantRole(assets.SETTLER_ROLE(), address(engine));
        delegation.grantRole(delegation.CONSUMER_ROLE(), address(core));
        configRegistry.activateConfig(configId);
        feePolicy.enableStablecoin(address(stable));
        timeExecutor = new TimeExecutor(address(core));
        asset = assets.createAssetFor(SELLER, OBJECT_REF, 1_000, 1, 1);
        stable.mint(BUYER, 2 * GROSS);
        vm.prank(BUYER);
        stable.approve(address(vault), type(uint256).max);
    }

    function _openAtom(uint256 salt) private returns (bytes32 atomId) {
        ATPTypes.TimePolicy memory timePolicy = ATPTypes.TimePolicy({
            acceptanceWindow: 1 days,
            reacceptanceWindow: 1 days,
            executionDuration: 1 days,
            challengeWindow: 1 days
        });
        ATPTypes.AssetPolicy memory assetPolicy = ATPTypes.AssetPolicy({
            assetId: asset, releaseDisposition: ATPTypes.AssetDisposition.ENTITLE_BUYER
        });
        ATPTypes.ResolutionPolicy memory resolutionPolicy;
        resolutionPolicy.openingMode = ATPTypes.DisputeOpeningMode.DISABLED;
        ATPTypes.AtomIntent memory intent = ATPTypes.AtomIntent({
            profileId: keccak256("DIRECT_COMMERCE"),
            rootBuyer: BUYER,
            rootSeller: SELLER,
            payer: BUYER,
            refundBeneficiary: BUYER,
            objectRef: OBJECT_REF,
            quantity: 100,
            settlementToken: address(stable),
            grossValue: GROSS,
            acceptanceMode: ATPTypes.AcceptanceMode.SELLER,
            completionMode: ATPTypes.CompletionMode.ROOT_ONLY,
            timePolicyHash: intentValidator.hashTimePolicy(timePolicy),
            assetPolicyHash: intentValidator.hashAssetPolicy(assetPolicy),
            resolutionPolicyHash: intentValidator.hashResolutionPolicy(resolutionPolicy),
            expectedFeePolicyHash: feePolicy.snapshotHash(address(stable)),
            commercialPolicyHash: keccak256("terms"),
            configId: configId,
            intentDeadline: uint64(block.timestamp + 1 days),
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
        vm.prank(SELLER);
        core.acceptOriginal(atomId);
        if (salt == 1) releaseAt = block.timestamp + 2 days;
    }
}
