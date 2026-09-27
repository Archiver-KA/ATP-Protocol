// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { Test } from "forge-std/Test.sol";

import { AssetRegistry } from "../../src/asset/AssetRegistry.sol";
import { TimeExecutor } from "../../src/automation/TimeExecutor.sol";
import { ProtocolConfigRegistry } from "../../src/config/ProtocolConfigRegistry.sol";
import { AtomCore } from "../../src/core/AtomCore.sol";
import { IntentValidator } from "../../src/core/IntentValidator.sol";
import { DelegationManager } from "../../src/delegation/DelegationManager.sol";
import { ArbitrationCaseManager } from "../../src/resolution/ArbitrationCaseManager.sol";
import { ArbitrationAwardAuthority } from "../../src/resolution/ArbitrationAwardAuthority.sol";
import { EscrowVault } from "../../src/settlement/EscrowVault.sol";
import { SettlementEngine } from "../../src/settlement/SettlementEngine.sol";
import { IEscrowVault } from "../../src/interfaces/IEscrowVault.sol";
import { SettlementFeePolicy } from "../../src/settlement/SettlementFeePolicy.sol";
import { SIN } from "../../src/token/SIN.sol";
import { ATPTypes } from "../../src/types/ATPTypes.sol";

contract SoakAuthorityAdapter { }

/// @notice Full-stack lifecycle convergence exercise intended for a pinned local fork.
/// @dev The test remains runnable without a fork so the default suite does not depend on RPC access.
contract ATPForkSoakTest is Test {
    uint256 private constant SEPOLIA_CHAIN_ID = 11_155_111;
    uint256 private constant PINNED_SEPOLIA_BLOCK = 11_446_143;
    uint256 private constant INITIAL_SUPPLY = 10_000_000;
    uint256 private constant INITIAL_INVENTORY = 100_000;
    uint256 private constant SOAK_BATCHES = 32;

    address private constant BUYER = address(0xB0B);
    address private constant SELLER = address(0x5E11);
    address private constant COMPANY = address(0xC011);
    address private constant ECOSYSTEM = address(0xEC05);
    address private constant KEEPER = address(0xBEEF);

    bytes32 private constant PROFILE = keccak256("ATP_FORK_SOAK");
    bytes32 private constant OBJECT_REF = keccak256("ATP_FORK_SOAK_ASSET");

    SIN private sin;
    ProtocolConfigRegistry private configRegistry;
    IntentValidator private intentValidator;
    AtomCore private core;
    SettlementFeePolicy private feePolicy;
    EscrowVault private vault;
    AssetRegistry private assets;
    SettlementEngine private engine;
    DelegationManager private delegation;
    ArbitrationCaseManager private arbitration;
    TimeExecutor private timeExecutor;

    bytes32 private assetId;
    bytes32 private configId;

    function setUp() public {
        sin = new SIN(BUYER, INITIAL_SUPPLY);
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
        delegation = new DelegationManager(address(this), address(core));
        SoakAuthorityAdapter approval = new SoakAuthorityAdapter();
        SoakAuthorityAdapter execution = new SoakAuthorityAdapter();
        SoakAuthorityAdapter caseOps = new SoakAuthorityAdapter();
        arbitration = new ArbitrationCaseManager(
            address(core),
            address(approval),
            address(execution),
            address(caseOps),
            address(
                new ArbitrationAwardAuthority(address(0xA1101), address(0xA1102), address(0xA1103))
            )
        );
        timeExecutor = new TimeExecutor(address(core));

        ProtocolConfigRegistry.ConfigInput memory modules = ProtocolConfigRegistry.ConfigInput({
            escrowVault: address(vault),
            assetRegistry: address(assets),
            feePolicy: address(feePolicy),
            settlementEngine: address(engine),
            delegationManager: address(delegation),
            arbitrationCaseManager: address(arbitration),
            authorityProfileHash: arbitration.authorityProfileHash()
        });
        configId = configRegistry.registerConfig(modules);

        vault.grantRole(vault.DEPOSITOR_ROLE(), address(core));
        vault.grantRole(vault.SETTLER_ROLE(), address(engine));
        assets.grantRole(assets.RESERVER_ROLE(), address(core));
        assets.grantRole(assets.SETTLER_ROLE(), address(engine));
        delegation.grantRole(delegation.CONSUMER_ROLE(), address(core));
        configRegistry.activateConfig(configId);

        assetId = assets.createAssetFor(SELLER, OBJECT_REF, INITIAL_INVENTORY, 1, 1);
        vm.prank(BUYER);
        sin.approve(address(vault), type(uint256).max);
    }

    function test_MixedLifecycleResourcesAndCountersConverge() public {
        _assertPinnedForkIfPresent();
        _runMixedBatch(1);

        AssetRegistry.AssetView memory finalAsset = assets.assetOf(assetId);
        assertEq(finalAsset.totalMinted, INITIAL_INVENTORY);
        assertEq(finalAsset.available, INITIAL_INVENTORY - 190);
        assertEq(finalAsset.locked, 0);
        assertEq(finalAsset.entitled, 190);
        assertEq(finalAsset.consumed, 0);
        assertEq(finalAsset.burned, 0);
        assertEq(assets.entitlementOf(assetId, BUYER), 190);
        assertTrue(assets.conservationHolds(assetId));

        assertEq(sin.balanceOf(BUYER), INITIAL_SUPPLY - 190_000);
        assertEq(sin.balanceOf(SELLER), 187_150);
        assertEq(sin.balanceOf(COMPANY), 1_425);
        assertEq(sin.balanceOf(ECOSYSTEM), 1_425);
        assertEq(
            sin.balanceOf(BUYER) + sin.balanceOf(SELLER) + sin.balanceOf(COMPANY)
                + sin.balanceOf(ECOSYSTEM),
            sin.totalSupply()
        );
    }

    function test_Soak32MixedLifecycleBatchesConvergeAfterEveryBatch() public {
        _assertPinnedForkIfPresent();

        for (uint256 i; i < SOAK_BATCHES; ++i) {
            _runMixedBatch(10_000 + (i * 5));

            uint256 expectedEntitled = (i + 1) * 190;
            AssetRegistry.AssetView memory asset = assets.assetOf(assetId);
            assertEq(asset.available, INITIAL_INVENTORY - expectedEntitled);
            assertEq(asset.locked, 0);
            assertEq(asset.entitled, expectedEntitled);
            assertEq(assets.entitlementOf(assetId, BUYER), expectedEntitled);
            assertTrue(assets.conservationHolds(assetId));
        }

        assertEq(sin.balanceOf(BUYER), INITIAL_SUPPLY - (SOAK_BATCHES * 190_000));
        assertEq(sin.balanceOf(SELLER), SOAK_BATCHES * 187_150);
        assertEq(sin.balanceOf(COMPANY), SOAK_BATCHES * 1_425);
        assertEq(sin.balanceOf(ECOSYSTEM), SOAK_BATCHES * 1_425);
        assertEq(
            sin.balanceOf(BUYER) + sin.balanceOf(SELLER) + sin.balanceOf(COMPANY)
                + sin.balanceOf(ECOSYSTEM),
            sin.totalSupply()
        );
    }

    function _runMixedBatch(uint256 saltBase) private {
        AssetRegistry.AssetView memory beforeAsset = assets.assetOf(assetId);
        // Read through the cheatcode interface so via-IR cannot hoist TIMESTAMP across vm.warp.
        uint256 startedAt = vm.getBlockTimestamp();
        bytes32 releaseId = this.createAtom(saltBase, 100, 100_000);
        bytes32 cancelId = this.createAtom(saltBase + 1, 20, 20_000);
        bytes32 acceptanceTimeoutId = this.createAtom(saltBase + 2, 30, 30_000);
        bytes32 activeTimeoutId = this.createAtom(saltBase + 3, 40, 40_000);
        bytes32 disabledDisputeId = this.createAtom(saltBase + 4, 50, 50_000);

        assertEq(core.activeAtomsForConfig(configId), 5);
        assertEq(vault.activeEscrowsForConfig(configId), 5);
        assertEq(assets.activeLocksForConfig(configId), 0);
        assertEq(vault.totalAccounted(address(sin)), 240_000);
        assertEq(sin.balanceOf(address(vault)), 240_000);

        _accept(releaseId);
        _accept(activeTimeoutId);
        _accept(disabledDisputeId);

        AssetRegistry.AssetView memory during = assets.assetOf(assetId);
        assertEq(during.available, beforeAsset.available - 190);
        assertEq(during.locked, 190);
        assertEq(assets.activeLocksForConfig(configId), 3);

        vm.prank(BUYER);
        core.cancelPending(cancelId);
        vm.prank(BUYER);
        core.confirmCompletion(releaseId);

        vm.warp(startedAt + 1 hours);
        vm.prank(KEEPER);
        timeExecutor.execute(acceptanceTimeoutId);

        vm.warp(startedAt + 1 days);
        vm.prank(BUYER);
        vm.expectRevert();
        core.openDispute(disabledDisputeId);

        vm.warp(startedAt + 2 days);
        bytes32[] memory timeoutBatch = new bytes32[](3);
        timeoutBatch[0] = activeTimeoutId;
        timeoutBatch[1] = disabledDisputeId;
        timeoutBatch[2] = releaseId;
        vm.prank(KEEPER);
        (bool[] memory successes, bool[] memory finalizeds) =
            timeExecutor.executeBatch(timeoutBatch);
        assertTrue(successes[0]);
        assertTrue(successes[1]);
        assertFalse(successes[2]);
        assertTrue(finalizeds[0]);
        assertTrue(finalizeds[1]);
        assertFalse(finalizeds[2]);

        _claimOrdinaryFees(releaseId);
        _claimOrdinaryFees(activeTimeoutId);
        _claimOrdinaryFees(disabledDisputeId);
        _assertOutcome(releaseId, ATPTypes.TerminalOutcome.RELEASE);
        _assertOutcome(cancelId, ATPTypes.TerminalOutcome.CANCELLED);
        _assertOutcome(acceptanceTimeoutId, ATPTypes.TerminalOutcome.EXPIRED);
        _assertOutcome(activeTimeoutId, ATPTypes.TerminalOutcome.RELEASE);
        _assertOutcome(disabledDisputeId, ATPTypes.TerminalOutcome.RELEASE);

        assertEq(core.activeAtomsForConfig(configId), 0);
        assertEq(vault.activeEscrowsForConfig(configId), 0);
        assertEq(assets.activeLocksForConfig(configId), 0);
        assertEq(vault.totalAccounted(address(sin)), 0);
        assertEq(sin.balanceOf(address(vault)), 0);
        assertEq(vault.excessBalance(address(sin)), 0);
        assertTrue(assets.conservationHolds(assetId));
    }

    function _claimOrdinaryFees(bytes32 atomId) private {
        assertTrue(core.receiptData(atomId).finalized);
        vault.claimFee(atomId, IEscrowVault.FeeKind.COMPANY);
        vault.claimFee(atomId, IEscrowVault.FeeKind.ECOSYSTEM);
    }

    function _assertPinnedForkIfPresent() private view {
        if (block.chainid == SEPOLIA_CHAIN_ID) {
            assertEq(block.number, PINNED_SEPOLIA_BLOCK, "fork block drift");
        }
    }

    /// @dev A fixture call boundary prevents via-IR from inlining five large creation tuples
    ///      into the mixed lifecycle batch. Core still receives the exact BUYER caller below.
    function createAtom(uint256 salt, uint256 quantity, uint256 grossValue)
        external
        returns (bytes32 atomId)
    {
        require(msg.sender == address(this), "fixture only");
        ATPTypes.TimePolicy memory timePolicy = _timePolicy();
        ATPTypes.AssetPolicy memory assetPolicy = _assetPolicy();
        ATPTypes.ResolutionPolicy memory resolutionPolicy = _resolutionPolicy();
        ATPTypes.AtomIntent memory intent = ATPTypes.AtomIntent({
            profileId: PROFILE,
            rootBuyer: BUYER,
            rootSeller: SELLER,
            payer: BUYER,
            refundBeneficiary: BUYER,
            objectRef: OBJECT_REF,
            quantity: quantity,
            settlementToken: address(sin),
            grossValue: grossValue,
            acceptanceMode: ATPTypes.AcceptanceMode.SELLER,
            completionMode: ATPTypes.CompletionMode.ROOT_ONLY,
            timePolicyHash: intentValidator.hashTimePolicy(timePolicy),
            assetPolicyHash: intentValidator.hashAssetPolicy(assetPolicy),
            resolutionPolicyHash: intentValidator.hashResolutionPolicy(resolutionPolicy),
            expectedFeePolicyHash: feePolicy.snapshotHash(address(sin)),
            commercialPolicyHash: keccak256(abi.encode("fork-soak", salt)),
            configId: configId,
            intentDeadline: uint64(vm.getBlockTimestamp() + 7 days),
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
    }

    function _accept(bytes32 atomId_) private {
        vm.prank(SELLER);
        core.acceptOriginal(atomId_);
    }

    function _assertOutcome(bytes32 atomId_, ATPTypes.TerminalOutcome expected) private view {
        (ATPTypes.AtomState state, ATPTypes.TerminalOutcome outcome,,) = core.atomStatus(atomId_);
        assertEq(uint8(state), uint8(ATPTypes.AtomState.FINALIZED));
        assertEq(uint8(outcome), uint8(expected));
        assertTrue(engine.settled(atomId_));
    }

    function _timePolicy() private pure returns (ATPTypes.TimePolicy memory) {
        return ATPTypes.TimePolicy({
            acceptanceWindow: 1 hours,
            reacceptanceWindow: 30 minutes,
            executionDuration: 1 days,
            challengeWindow: 1 days
        });
    }

    function _assetPolicy() private view returns (ATPTypes.AssetPolicy memory) {
        return ATPTypes.AssetPolicy({
            assetId: assetId, releaseDisposition: ATPTypes.AssetDisposition.ENTITLE_BUYER
        });
    }

    function _resolutionPolicy() private pure returns (ATPTypes.ResolutionPolicy memory) {
        return ATPTypes.ResolutionPolicy({
            openingMode: ATPTypes.DisputeOpeningMode.DISABLED,
            authorityProfileHash: bytes32(0),
            arbitrationAgreementHash: bytes32(0),
            negotiationWindow: 0
        });
    }
}
