// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { Test } from "forge-std/Test.sol";

import { AssetRegistry } from "../../src/asset/AssetRegistry.sol";
import { ProtocolConfigRegistry } from "../../src/config/ProtocolConfigRegistry.sol";
import { AtomCore } from "../../src/core/AtomCore.sol";
import { IntentValidator } from "../../src/core/IntentValidator.sol";
import { DelegationManager } from "../../src/delegation/DelegationManager.sol";
import { IArbitrationCaseManager } from "../../src/interfaces/IArbitrationCaseManager.sol";
import { IAtomCore } from "../../src/interfaces/IAtomCore.sol";
import { IEscrowVault } from "../../src/interfaces/IEscrowVault.sol";
import { ATPConstants } from "../../src/libraries/ATPConstants.sol";
import { ArbitrationCaseManager } from "../../src/resolution/ArbitrationCaseManager.sol";
import { ArbitrationAwardAuthority } from "../../src/resolution/ArbitrationAwardAuthority.sol";
import { EscrowVault } from "../../src/settlement/EscrowVault.sol";
import { SettlementEngine } from "../../src/settlement/SettlementEngine.sol";
import { SettlementFeePolicy } from "../../src/settlement/SettlementFeePolicy.sol";
import { ATPTypes } from "../../src/types/ATPTypes.sol";
import { CallbackToken, MockERC20 } from "../settlement/mocks/MockTokens.sol";

contract CoreAuthorityWallet {
    bytes4 private constant MAGIC_VALUE = 0x1626ba7e;

    bytes32 private approvedDigest;
    bytes32 private approvedSignatureHash;

    function approve(bytes32 digest, bytes calldata signature) external {
        approvedDigest = digest;
        approvedSignatureHash = keccak256(signature);
    }

    function isValidSignature(bytes32 digest, bytes calldata signature)
        external
        view
        returns (bytes4)
    {
        return digest == approvedDigest && keccak256(signature) == approvedSignatureHash
            ? MAGIC_VALUE
            : bytes4(0xffffffff);
    }
}

contract FeeDestinationRejectingToken is MockERC20 {
    address public rejectedRecipient;

    error RejectedRecipient(address recipient);

    constructor() MockERC20("Fee Destination Token", "FDT") { }

    function rejectRecipient(address recipient) external {
        rejectedRecipient = recipient;
    }

    function _update(address from, address to, uint256 value) internal override {
        if (to != address(0) && to == rejectedRecipient) revert RejectedRecipient(to);
        super._update(from, to, value);
    }
}

contract TerminalStateObserver {
    AtomCore private immutable _core;
    ArbitrationCaseManager private immutable _manager;
    EscrowVault private immutable _vault;
    SettlementEngine private immutable _engine;

    bytes32 public atomId;
    uint256 public observations;
    bool public observedNonterminalPair;
    bool public observedUncommittedAccounting;

    constructor(
        AtomCore core_,
        ArbitrationCaseManager manager_,
        EscrowVault vault_,
        SettlementEngine engine_
    ) {
        _core = core_;
        _manager = manager_;
        _vault = vault_;
        _engine = engine_;
    }

    function setAtom(bytes32 atomId_) external {
        require(atomId == bytes32(0), "atom already set");
        atomId = atomId_;
    }

    function observe() external {
        (ATPTypes.AtomState state,,,) = _core.atomStatus(atomId);
        IArbitrationCaseManager.CasePhase phase = _manager.phaseOf(atomId);
        ++observations;
        if (
            state != ATPTypes.AtomState.FINALIZED
                || phase != IArbitrationCaseManager.CasePhase.CONSUMED
        ) observedNonterminalPair = true;
        if (
            !_engine.settled(atomId) || !_vault.escrowOf(atomId).settled
                || _vault.totalAccounted(_vault.escrowOf(atomId).token)
                    != _vault.totalFeeClaims(_vault.escrowOf(atomId).token)
                || _core.activeAtomsForConfig(_vault.escrowOf(atomId).configId) != 0
                || _vault.activeEscrowsForConfig(_vault.escrowOf(atomId).configId) != 0
        ) observedUncommittedAccounting = true;
    }
}

contract AtomCoreLifecycleTest is Test {
    uint256 private constant BUYER_KEY = 0xB0B;
    uint256 private constant SELLER_KEY = 0x5E11;
    uint256 private constant ARBITRATOR_ONE_KEY = 0xA1101;
    uint256 private constant ARBITRATOR_TWO_KEY = 0xA1102;
    uint256 private constant ARBITRATOR_THREE_KEY = 0xA1103;

    address private buyer;
    address private seller;
    address private constant COMPANY = address(0xC011);
    address private constant ECOSYSTEM = address(0xEC05);
    address private constant DISPUTE_FEE_TREASURY = address(0xD15FEE);
    address private constant RELAYER = address(0xBEEF);
    address private constant OUTSIDER = address(0xBAD);
    address private constant DELEGATE = address(0xD311);

    bytes32 private constant PROFILE = keccak256("ATP_MARKETPLACE");
    bytes32 private constant OBJECT = keccak256("object-1");

    MockERC20 private sin;
    ProtocolConfigRegistry private registry;
    IntentValidator private validator;
    AtomCore private core;
    SettlementFeePolicy private feePolicy;
    EscrowVault private vault;
    AssetRegistry private assets;
    SettlementEngine private engine;
    DelegationManager private delegation;
    ArbitrationCaseManager private arbitration;
    CoreAuthorityWallet private approvalAuthority;
    CoreAuthorityWallet private executionAuthority;
    CoreAuthorityWallet private caseAuthority;

    bytes32 private assetId;
    bytes32 private configId;
    uint256 private nextSalt = 1;

    function setUp() public {
        vm.warp(1_000_000);
        buyer = vm.addr(BUYER_KEY);
        seller = vm.addr(SELLER_KEY);

        sin = new MockERC20("Sinera", "SIN");
        registry = new ProtocolConfigRegistry(address(this), address(this));
        validator = new IntentValidator();
        core = new AtomCore(address(registry), address(validator));
        registry.bindAtomCore(address(core));

        vault = new EscrowVault(address(this), address(core));
        feePolicy = new SettlementFeePolicy(
            address(this),
            address(this),
            address(vault),
            address(sin),
            COMPANY,
            ECOSYSTEM,
            DISPUTE_FEE_TREASURY
        );
        assets = new AssetRegistry(address(this), address(core));
        engine = new SettlementEngine(address(this), address(core), vault, assets, feePolicy);
        delegation = new DelegationManager(address(this), address(core));
        approvalAuthority = new CoreAuthorityWallet();
        executionAuthority = new CoreAuthorityWallet();
        caseAuthority = new CoreAuthorityWallet();
        arbitration = new ArbitrationCaseManager(
            address(core),
            address(approvalAuthority),
            address(executionAuthority),
            address(caseAuthority),
            address(
                new ArbitrationAwardAuthority(
                    vm.addr(ARBITRATOR_ONE_KEY),
                    vm.addr(ARBITRATOR_TWO_KEY),
                    vm.addr(ARBITRATOR_THREE_KEY)
                )
            )
        );

        vault.grantRole(vault.DEPOSITOR_ROLE(), address(core));
        vault.grantRole(vault.SETTLER_ROLE(), address(engine));
        assets.grantRole(assets.RESERVER_ROLE(), address(core));
        assets.grantRole(assets.SETTLER_ROLE(), address(engine));
        delegation.grantRole(delegation.CONSUMER_ROLE(), address(core));

        ProtocolConfigRegistry.ConfigInput memory modules = ProtocolConfigRegistry.ConfigInput({
            escrowVault: address(vault),
            assetRegistry: address(assets),
            feePolicy: address(feePolicy),
            settlementEngine: address(engine),
            delegationManager: address(delegation),
            arbitrationCaseManager: address(arbitration),
            authorityProfileHash: arbitration.authorityProfileHash()
        });
        configId = registry.registerConfig(modules);
        registry.activateConfig(configId);

        assetId = assets.createAssetFor(seller, OBJECT, 1_000_000, 1, 1);
        sin.mint(buyer, 10_000_000);
        vm.prank(buyer);
        sin.approve(address(vault), type(uint256).max);
    }

    function testAwardExactEligibilityRelaysWithoutRootsFilingOrAdvanceAndChargesFifteenPercent()
        public
    {
        bytes32 atomId = _createDisputedWithToken(address(sin));
        ATPTypes.SettlementDecision memory decision = _releaseDecision(10);
        uint64 eligible = arbitration.caseSummary(atomId).awardEligibleAt;
        (bytes memory proof, uint64 expiry) = _awardPackage(atomId, decision);
        vm.warp(eligible - 1);
        vm.expectRevert(
            abi.encodeWithSelector(ArbitrationCaseManager.AwardNotEligible.selector, eligible)
        );
        _relayAward(atomId, decision, proof, expiry);
        assertEq(
            uint8(arbitration.phaseOf(atomId)), uint8(IArbitrationCaseManager.CasePhase.NEGOTIATION)
        );
        vm.warp(eligible);
        _relayAward(atomId, decision, proof, expiry);

        IArbitrationCaseManager.CaseSummary memory summary = arbitration.caseSummary(atomId);
        IAtomCore.ReceiptData memory receipt = core.receiptData(atomId);
        assertEq(
            uint8(summary.source), uint8(IArbitrationCaseManager.DecisionSource.ARBITRATION_AWARD)
        );
        assertEq(summary.firstSigner, address(0));
        assertEq(summary.secondSigner, address(0));
        assertEq(summary.awardProofHash, keccak256(proof));
        assertEq(summary.buyerFilingHash, bytes32(0));
        assertEq(summary.sellerFilingHash, bytes32(0));
        assertEq(summary.proceedingHash, bytes32(0));
        assertEq(summary.traceSequence, 3);
        assertEq(summary.awardEligibleAt, eligible);
        assertTrue(receipt.finalized);
        assertEq(uint8(receipt.route), uint8(IAtomCore.FinalizationRoute.DISPUTE_ARBITRATION_AWARD));
        assertEq(receipt.finalizedBy, RELAYER);
        assertEq(receipt.caseTraceRoot, summary.caseTraceRoot);
        assertEq(sin.balanceOf(seller), 8_500);
        assertEq(sin.balanceOf(COMPANY) + sin.balanceOf(ECOSYSTEM), 0);
        assertEq(vault.totalAccounted(address(sin)), 1_500);
        assertEq(vault.totalFeeClaims(address(sin)), 1_500);
        assertEq(vault.activeFeeClaimsForConfig(configId), 1);
        assertEq(assets.entitlementOf(assetId, buyer), 10);
        assertEq(core.activeAtomsForConfig(configId), 0);
        assertEq(vault.activeEscrowsForConfig(configId), 0);
        assertEq(assets.activeLocksForConfig(configId), 0);
        vm.expectRevert(
            abi.encodeWithSelector(AtomCore.InvalidState.selector, ATPTypes.AtomState.FINALIZED)
        );
        _relayAward(atomId, decision, proof, expiry);
    }

    function testAwardFullRefundChargesBuyerAndUnlocksAsset() public {
        bytes32 atomId = _createDisputedWithToken(address(sin));
        ATPTypes.SettlementDecision memory decision;
        decision.outcome = ATPTypes.TerminalOutcome.REFUND;
        decision.unlockedToSeller = 10;
        decision.resolutionId = keccak256("award-refund");
        (bytes memory proof, uint64 expiry) = _awardPackage(atomId, decision);
        vm.warp(arbitration.caseSummary(atomId).awardEligibleAt);
        _relayAward(atomId, decision, proof, expiry);
        assertEq(sin.balanceOf(buyer), 10_000_000 - 1_500);
        assertEq(sin.balanceOf(seller), 0);
        assertEq(assets.lockedQuantity(atomId), 0);
        assertEq(assets.entitlementOf(assetId, buyer), 0);
        assertEq(vault.feeClaimOf(atomId, IEscrowVault.FeeKind.DISPUTE).amount, 1_500);
    }

    function testAwardSplitPreservesIndependentAssetDispositionAndBothPayouts() public {
        bytes32 atomId = _createDisputedWithToken(address(sin));
        ATPTypes.SettlementDecision memory decision = ATPTypes.SettlementDecision({
            outcome: ATPTypes.TerminalOutcome.SPLIT,
            sellerShareBps: 6_000,
            entitledToBuyer: 2,
            consumedForBuyer: 3,
            unlockedToSeller: 4,
            burned: 1,
            resolutionId: keccak256("award-split")
        });
        (bytes memory proof, uint64 expiry) = _awardPackage(atomId, decision);
        vm.warp(arbitration.caseSummary(atomId).awardEligibleAt + 1);
        _relayAward(atomId, decision, proof, expiry);
        assertEq(sin.balanceOf(buyer), 10_000_000 - 10_000 + 3_400);
        assertEq(sin.balanceOf(seller), 5_100);
        assertEq(vault.totalAccounted(address(sin)), 1_500);
        assertEq(assets.entitlementOf(assetId, buyer), 2);
        assertTrue(assets.conservationHolds(assetId));
    }

    function testAwardPrincipalFailureRollsBackAutoAdvanceCaseCoreClaimsAndAssetsThenRetries()
        public
    {
        FeeDestinationRejectingToken token = new FeeDestinationRejectingToken();
        feePolicy.enableStablecoin(address(token));
        token.mint(buyer, 10_000);
        vm.prank(buyer);
        token.approve(address(vault), type(uint256).max);
        bytes32 atomId = _createDisputedWithToken(address(token));
        ATPTypes.SettlementDecision memory decision = _releaseDecision(10);
        (bytes memory proof, uint64 expiry) = _awardPackage(atomId, decision);
        vm.warp(arbitration.caseSummary(atomId).awardEligibleAt);
        bytes32 originalTrace = arbitration.caseSummary(atomId).caseTraceRoot;
        token.rejectRecipient(seller);
        vm.expectRevert(
            abi.encodeWithSelector(FeeDestinationRejectingToken.RejectedRecipient.selector, seller)
        );
        _relayAward(atomId, decision, proof, expiry);
        IArbitrationCaseManager.CaseSummary memory summary = arbitration.caseSummary(atomId);
        assertEq(uint8(summary.phase), uint8(IArbitrationCaseManager.CasePhase.NEGOTIATION));
        assertEq(summary.caseTraceRoot, originalTrace);
        assertEq(summary.awardProofHash, bytes32(0));
        assertFalse(core.receiptData(atomId).finalized);
        assertFalse(engine.settled(atomId));
        assertFalse(vault.escrowOf(atomId).settled);
        assertEq(core.activeAtomsForConfig(configId), 1);
        assertEq(assets.lockedQuantity(atomId), 10);
        assertEq(vault.totalAccounted(address(token)), 10_000);
        assertEq(vault.totalFeeClaims(address(token)), 0);
        token.rejectRecipient(address(0));
        _relayAward(atomId, decision, proof, expiry);
        assertEq(token.balanceOf(seller), 8_500);
        assertEq(vault.totalFeeClaims(address(token)), 1_500);
    }

    function testAwardBlockedFeeWalletCannotVetoFinalityAndClaimCanRetry() public {
        FeeDestinationRejectingToken token = new FeeDestinationRejectingToken();
        feePolicy.enableStablecoin(address(token));
        token.mint(buyer, 10_000);
        vm.prank(buyer);
        token.approve(address(vault), type(uint256).max);
        bytes32 atomId = _createDisputedWithToken(address(token));
        ATPTypes.SettlementDecision memory decision = _releaseDecision(10);
        (bytes memory proof, uint64 expiry) = _awardPackage(atomId, decision);
        vm.warp(arbitration.caseSummary(atomId).awardEligibleAt);
        token.rejectRecipient(DISPUTE_FEE_TREASURY);
        feePolicy.disableStablecoin(address(token));
        _relayAward(atomId, decision, proof, expiry);
        bytes32 finalTrace = arbitration.caseSummary(atomId).caseTraceRoot;
        assertTrue(core.receiptData(atomId).finalized);
        assertEq(token.balanceOf(seller), 8_500);
        vm.expectRevert(
            abi.encodeWithSelector(
                FeeDestinationRejectingToken.RejectedRecipient.selector, DISPUTE_FEE_TREASURY
            )
        );
        vault.claimFee(atomId, IEscrowVault.FeeKind.DISPUTE);
        assertEq(vault.totalAccounted(address(token)), 1_500);
        assertFalse(vault.feeClaimOf(atomId, IEscrowVault.FeeKind.DISPUTE).claimed);
        token.rejectRecipient(address(0));
        vault.claimFee(atomId, IEscrowVault.FeeKind.DISPUTE);
        assertEq(token.balanceOf(DISPUTE_FEE_TREASURY), 1_500);
        assertEq(vault.totalAccounted(address(token)), 0);
        assertEq(vault.activeFeeClaimsForConfig(configId), 0);
        assertEq(arbitration.caseSummary(atomId).caseTraceRoot, finalTrace);
    }

    function testAwardSurvivesCreationPauseAndSettlementRoleRevocation() public {
        bytes32 atomId = _createDisputedWithToken(address(sin));
        ATPTypes.SettlementDecision memory decision = _releaseDecision(10);
        (bytes memory proof, uint64 expiry) = _awardPackage(atomId, decision);
        core.pauseCreation();
        engine.revokeRole(engine.ATOM_CORE_ROLE(), address(core));
        vault.revokeRole(vault.SETTLER_ROLE(), address(engine));
        assets.revokeRole(assets.SETTLER_ROLE(), address(engine));
        vm.warp(arbitration.caseSummary(atomId).awardEligibleAt);
        _relayAward(atomId, decision, proof, expiry);
        assertTrue(core.receiptData(atomId).finalized);
        assertEq(sin.balanceOf(seller), 8_500);
    }

    function testAwardCannotSettleActiveOrInvalidAssetDecision() public {
        (bytes32 activeId,) = _createActive(
            ATPTypes.DisputeOpeningMode.EITHER_ROOT, ATPTypes.CompletionMode.ROOT_ONLY, 0, 1 days
        );
        ATPTypes.SettlementDecision memory decision = _releaseDecision(10);
        vm.expectRevert(
            abi.encodeWithSelector(AtomCore.InvalidState.selector, ATPTypes.AtomState.ACTIVE)
        );
        _relayAward(activeId, decision, bytes(""), type(uint64).max);
        vm.prank(buyer);
        core.openDispute(activeId);
        decision.entitledToBuyer = 11;
        (bytes memory proof, uint64 expiry) = _awardPackage(activeId, decision);
        vm.warp(arbitration.caseSummary(activeId).awardEligibleAt);
        vm.expectRevert(AtomCore.InvalidDecision.selector);
        _relayAward(activeId, decision, proof, expiry);
        assertEq(arbitration.caseSummary(activeId).awardProofHash, bytes32(0));
        assertEq(assets.lockedQuantity(activeId), 10);
    }

    function testBuyerSellerFinalizationBeforeAwardWinsWithoutPriorityFromSignedAward() public {
        bytes32 atomId = _createDisputedWithToken(address(sin));
        ATPTypes.SettlementDecision memory decision = _releaseDecision(10);
        (bytes memory proof, uint64 expiry) = _awardPackage(atomId, decision);
        vm.warp(arbitration.caseSummary(atomId).awardEligibleAt);
        (
            IArbitrationCaseManager.SignerSignature memory first,
            IArbitrationCaseManager.SignerSignature memory second
        ) = _buyerSellerSignatures(
            atomId, decision, keccak256("evidence"), keccak256("context"), expiry
        );
        core.finalizeDisputeByConsensus(
            atomId,
            IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER,
            decision,
            keccak256("evidence"),
            keccak256("context"),
            expiry,
            first,
            second
        );
        vm.expectRevert(
            abi.encodeWithSelector(AtomCore.InvalidState.selector, ATPTypes.AtomState.FINALIZED)
        );
        _relayAward(atomId, decision, proof, expiry);
        assertEq(vault.totalFeeClaims(address(sin)), 500);
        assertEq(sin.balanceOf(seller), 9_500);
    }

    function testAwardFinalizationBeforeBuyerSellerRejectsTheLaterConsensus() public {
        bytes32 atomId = _createDisputedWithToken(address(sin));
        ATPTypes.SettlementDecision memory decision = _releaseDecision(10);
        (bytes memory proof, uint64 expiry) = _awardPackage(atomId, decision);
        (
            IArbitrationCaseManager.SignerSignature memory first,
            IArbitrationCaseManager.SignerSignature memory second
        ) = _buyerSellerSignatures(
            atomId, decision, keccak256("evidence"), keccak256("context"), expiry
        );
        vm.warp(arbitration.caseSummary(atomId).awardEligibleAt);
        _relayAward(atomId, decision, proof, expiry);
        vm.expectRevert(
            abi.encodeWithSelector(AtomCore.InvalidState.selector, ATPTypes.AtomState.FINALIZED)
        );
        core.finalizeDisputeByConsensus(
            atomId,
            IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER,
            decision,
            keccak256("evidence"),
            keccak256("context"),
            expiry,
            first,
            second
        );
        assertEq(vault.totalFeeClaims(address(sin)), 1_500);
        assertEq(sin.balanceOf(seller), 8_500);
    }

    function testAwardCallbacksObserveFinalityAndCommittedAccounting() public {
        CallbackToken token = new CallbackToken();
        feePolicy.enableStablecoin(address(token));
        token.mint(buyer, 10_000);
        vm.prank(buyer);
        token.approve(address(vault), type(uint256).max);
        bytes32 atomId = _createDisputedWithToken(address(token));
        TerminalStateObserver observer = new TerminalStateObserver(core, arbitration, vault, engine);
        observer.setAtom(atomId);
        token.configureCallback(address(observer), abi.encodeCall(observer.observe, ()), true);
        ATPTypes.SettlementDecision memory decision = _releaseDecision(10);
        (bytes memory proof, uint64 expiry) = _awardPackage(atomId, decision);
        vm.warp(arbitration.caseSummary(atomId).awardEligibleAt);
        _relayAward(atomId, decision, proof, expiry);
        vault.claimFee(atomId, IEscrowVault.FeeKind.DISPUTE);
        assertEq(observer.observations(), 2);
        assertFalse(observer.observedNonterminalPair());
        assertFalse(observer.observedUncommittedAccounting());
    }

    function _awardPackage(bytes32 atomId, ATPTypes.SettlementDecision memory decision)
        private
        view
        returns (bytes memory proof, uint64 expiry)
    {
        expiry = arbitration.caseSummary(atomId).awardEligibleAt + 1 days;
        bytes32 digest = arbitration.hashAwardApproval(
            atomId,
            arbitration.hashDecision(decision),
            keccak256("award-evidence"),
            keccak256("award-context"),
            expiry
        );
        proof = abi.encode(
            IArbitrationCaseManager.SignerSignature(
                vm.addr(ARBITRATOR_ONE_KEY), _sign(ARBITRATOR_ONE_KEY, digest)
            ),
            IArbitrationCaseManager.SignerSignature(
                vm.addr(ARBITRATOR_TWO_KEY), _sign(ARBITRATOR_TWO_KEY, digest)
            )
        );
    }

    function _relayAward(
        bytes32 atomId,
        ATPTypes.SettlementDecision memory decision,
        bytes memory proof,
        uint64 expiry
    ) private {
        vm.prank(RELAYER);
        core.finalizeDisputeByAward(
            atomId, decision, keccak256("award-evidence"), keccak256("award-context"), expiry, proof
        );
    }

    function testRootCompletionRecordsCanonicalDecisionAndFinalizer() public {
        (bytes32 atomId,) = _createActive(
            ATPTypes.DisputeOpeningMode.EITHER_ROOT,
            ATPTypes.CompletionMode.ROOT_ONLY,
            1 days,
            1 days
        );

        vm.prank(buyer);
        core.confirmCompletion(atomId);

        IAtomCore.ReceiptData memory data = core.receiptData(atomId);
        assertTrue(data.finalized);
        assertFalse(data.disputeOpened);
        assertEq(uint8(data.route), uint8(IAtomCore.FinalizationRoute.BUYER_COMPLETION_ROOT));
        assertEq(data.finalizedBy, buyer);
        assertEq(uint8(data.outcome), uint8(ATPTypes.TerminalOutcome.RELEASE));
        assertEq(data.sellerShareBps, 10_000);
        assertEq(data.resolutionId, keccak256("ATP_RELEASE"));
        assertEq(data.decisionHash, core.hashSettlementDecision(_releaseDecision(10)));
        assertEq(data.evidenceHash, bytes32(0));
        assertEq(data.caseTraceSequence, 0);
        assertEq(data.caseTraceRoot, bytes32(0));
        assertEq(core.activeAtomsForConfig(configId), 0);
        assertEq(sin.balanceOf(seller), 9_850);
        assertEq(vault.totalFeeClaims(address(sin)), 150);
        assertEq(sin.balanceOf(COMPANY) + sin.balanceOf(ECOSYSTEM), 0);
        vault.claimFee(atomId, IEscrowVault.FeeKind.COMPANY);
        vault.claimFee(atomId, IEscrowVault.FeeKind.ECOSYSTEM);
        assertEq(sin.balanceOf(COMPANY), 75);
        assertEq(sin.balanceOf(ECOSYSTEM), 75);
        assertEq(sin.balanceOf(DISPUTE_FEE_TREASURY), 0);
    }

    function testDelegatedBuyerCompletionHasDistinctRouteAndActor() public {
        (bytes32 atomId,) = _createActive(
            ATPTypes.DisputeOpeningMode.EITHER_ROOT,
            ATPTypes.CompletionMode.ROOT_OR_DELEGATE,
            1 days,
            1 days
        );
        ATPTypes.DelegationTerms memory terms = _completionDelegationTerms();
        vm.prank(buyer);
        bytes32 sessionId = delegation.createSession(terms);

        vm.prank(DELEGATE);
        core.confirmCompletionWithSession(atomId, sessionId);

        IAtomCore.ReceiptData memory data = core.receiptData(atomId);
        assertEq(uint8(data.route), uint8(IAtomCore.FinalizationRoute.BUYER_COMPLETION_DELEGATE));
        assertEq(data.finalizedBy, DELEGATE);
    }

    function testZeroExecutionDurationAllowsImmediateRootDispute() public {
        (bytes32 atomId, uint64 activatedAt) = _createActive(
            ATPTypes.DisputeOpeningMode.EITHER_ROOT, ATPTypes.CompletionMode.ROOT_ONLY, 0, 1 days
        );
        assertEq(block.timestamp, activatedAt);

        vm.prank(seller);
        core.openDispute(atomId);

        (ATPTypes.AtomState state,,,) = core.atomStatus(atomId);
        IArbitrationCaseManager.CaseSummary memory summary = arbitration.caseSummary(atomId);
        assertEq(uint8(state), uint8(ATPTypes.AtomState.DISPUTED));
        assertEq(uint8(summary.phase), uint8(IArbitrationCaseManager.CasePhase.NEGOTIATION));
        assertEq(summary.openedBy, seller);
        assertEq(summary.caseNonce, 1);
        assertEq(summary.openedAt, activatedAt);
        assertEq(summary.negotiationDeadline, activatedAt + 30 days);
        assertEq(summary.caseGenesisHash, summary.caseTraceRoot);
        assertEq(summary.traceSequence, 1);
    }

    function testDisabledCannotOpenAndConsensusCannotFinalizeActive() public {
        (bytes32 atomId, uint64 activatedAt) = _createActive(
            ATPTypes.DisputeOpeningMode.DISABLED, ATPTypes.CompletionMode.ROOT_ONLY, 0, 1 days
        );
        vm.warp(activatedAt);

        vm.prank(buyer);
        vm.expectRevert(AtomCore.InvalidIntent.selector);
        core.openDispute(atomId);

        ATPTypes.SettlementDecision memory decision = _releaseDecision(10);
        IArbitrationCaseManager.SignerSignature memory empty;
        vm.expectRevert(
            abi.encodeWithSelector(AtomCore.InvalidState.selector, ATPTypes.AtomState.ACTIVE)
        );
        core.finalizeDisputeByConsensus(
            atomId,
            IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER,
            decision,
            keccak256("evidence"),
            keccak256("context"),
            uint64(block.timestamp + 1 days),
            empty,
            empty
        );
    }

    function testBuyerSellerConsensusAtomicallyFinalizesSplitAndReceiptTrace() public {
        (bytes32 atomId, uint64 activatedAt) = _createActive(
            ATPTypes.DisputeOpeningMode.EITHER_ROOT,
            ATPTypes.CompletionMode.ROOT_ONLY,
            1 days,
            1 days
        );
        vm.warp(activatedAt + 1 days);
        vm.prank(buyer);
        core.openDispute(atomId);

        ATPTypes.SettlementDecision memory decision = ATPTypes.SettlementDecision({
            outcome: ATPTypes.TerminalOutcome.SPLIT,
            sellerShareBps: 6_000,
            entitledToBuyer: 10,
            consumedForBuyer: 0,
            unlockedToSeller: 0,
            burned: 0,
            resolutionId: keccak256("split-resolution")
        });
        bytes32 evidenceHash = keccak256("split-evidence");
        bytes32 contextHash = keccak256("split-context");
        uint64 validUntil = uint64(block.timestamp + 1 days);
        (
            IArbitrationCaseManager.SignerSignature memory first,
            IArbitrationCaseManager.SignerSignature memory second
        ) = _buyerSellerSignatures(atomId, decision, evidenceHash, contextHash, validUntil);

        vm.prank(RELAYER);
        core.finalizeDisputeByConsensus(
            atomId,
            IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER,
            decision,
            evidenceHash,
            contextHash,
            validUntil,
            first,
            second
        );

        (ATPTypes.AtomState state, ATPTypes.TerminalOutcome outcome,,) = core.atomStatus(atomId);
        IArbitrationCaseManager.CaseSummary memory summary = arbitration.caseSummary(atomId);
        IAtomCore.ReceiptData memory data = core.receiptData(atomId);
        assertEq(uint8(state), uint8(ATPTypes.AtomState.FINALIZED));
        assertEq(uint8(outcome), uint8(ATPTypes.TerminalOutcome.SPLIT));
        assertEq(uint8(summary.phase), uint8(IArbitrationCaseManager.CasePhase.CONSUMED));
        assertEq(uint8(summary.source), uint8(IArbitrationCaseManager.DecisionSource.BUYER_SELLER));
        assertEq(summary.submitter, RELAYER);
        assertEq(summary.evidenceHash, evidenceHash);
        assertEq(summary.contextHash, contextHash);
        assertEq(data.decisionHash, arbitration.hashDecision(decision));
        assertEq(data.caseTraceRoot, summary.caseTraceRoot);
        assertEq(data.caseTraceSequence, 2);
        assertEq(data.finalizedBy, RELAYER);
        assertEq(uint8(data.route), uint8(IAtomCore.FinalizationRoute.DISPUTE_BUYER_SELLER));
        assertEq(sin.balanceOf(seller), 5_700);
        assertEq(sin.balanceOf(buyer), 10_000_000 - 10_000 + 3_800);
        assertEq(sin.balanceOf(DISPUTE_FEE_TREASURY), 0);
        assertEq(vault.totalFeeClaims(address(sin)), 500);
        vault.claimFee(atomId, IEscrowVault.FeeKind.DISPUTE);
        assertEq(sin.balanceOf(DISPUTE_FEE_TREASURY), 500);
        assertEq(sin.balanceOf(COMPANY), 0);
        assertEq(sin.balanceOf(ECOSYSTEM), 0);
        assertEq(assets.entitlementOf(assetId, buyer), 10);
    }

    function testMixedRouteRequiresExecutionSenderBeforeSignaturesThenFinalizes() public {
        (bytes32 atomId, uint64 activatedAt) = _createActive(
            ATPTypes.DisputeOpeningMode.EITHER_ROOT,
            ATPTypes.CompletionMode.ROOT_ONLY,
            1 days,
            1 days
        );
        vm.warp(activatedAt + 1 days);
        vm.prank(seller);
        core.openDispute(atomId);

        ATPTypes.SettlementDecision memory decision = ATPTypes.SettlementDecision({
            outcome: ATPTypes.TerminalOutcome.REFUND,
            sellerShareBps: 0,
            entitledToBuyer: 0,
            consumedForBuyer: 0,
            unlockedToSeller: 10,
            burned: 0,
            resolutionId: keccak256("mixed-refund")
        });
        bytes32 evidenceHash = keccak256("mixed-evidence");
        bytes32 contextHash = keccak256("mixed-context");
        uint64 validUntil = uint64(block.timestamp + 1 days);
        (
            IArbitrationCaseManager.SignerSignature memory first,
            IArbitrationCaseManager.SignerSignature memory second
        ) = _sineraBuyerSignatures(atomId, decision, evidenceHash, contextHash, validUntil);

        vm.prank(OUTSIDER);
        vm.expectRevert(
            abi.encodeWithSelector(ArbitrationCaseManager.UnauthorizedSubmitter.selector, OUTSIDER)
        );
        core.finalizeDisputeByConsensus(
            atomId,
            IArbitrationCaseManager.ConsensusRoute.SINERA_BUYER,
            decision,
            evidenceHash,
            contextHash,
            validUntil,
            first,
            second
        );

        vm.prank(address(executionAuthority));
        core.finalizeDisputeByConsensus(
            atomId,
            IArbitrationCaseManager.ConsensusRoute.SINERA_BUYER,
            decision,
            evidenceHash,
            contextHash,
            validUntil,
            first,
            second
        );

        IAtomCore.ReceiptData memory data = core.receiptData(atomId);
        assertEq(data.finalizedBy, address(executionAuthority));
        assertEq(uint8(data.route), uint8(IAtomCore.FinalizationRoute.DISPUTE_SINERA_BUYER));
        assertEq(assets.lockedQuantity(atomId), 0);
        assertEq(sin.balanceOf(buyer), 10_000_000 - 1_500);
        assertEq(sin.balanceOf(seller), 0);
        assertEq(sin.balanceOf(DISPUTE_FEE_TREASURY), 0);
        assertEq(vault.totalFeeClaims(address(sin)), 1_500);
        vault.claimFee(atomId, IEscrowVault.FeeKind.DISPUTE);
        assertEq(sin.balanceOf(DISPUTE_FEE_TREASURY), 1_500);
        assertEq(sin.balanceOf(COMPANY), 0);
        assertEq(sin.balanceOf(ECOSYSTEM), 0);
    }

    function testDownstreamRevertRollsBackManagerAndEveryCoreTerminalEffect() public {
        FeeDestinationRejectingToken token = new FeeDestinationRejectingToken();
        feePolicy.enableStablecoin(address(token));
        token.mint(buyer, 10_000);
        vm.prank(buyer);
        token.approve(address(vault), type(uint256).max);
        bytes32 atomId = _createDisputedWithToken(address(token));

        ATPTypes.SettlementDecision memory decision = _releaseDecision(10);
        bytes32 evidenceHash = keccak256("rollback-evidence");
        bytes32 contextHash = keccak256("rollback-context");
        uint64 validUntil = uint64(block.timestamp + 1 days);
        (
            IArbitrationCaseManager.SignerSignature memory first,
            IArbitrationCaseManager.SignerSignature memory second
        ) = _buyerSellerSignatures(atomId, decision, evidenceHash, contextHash, validUntil);

        token.rejectRecipient(seller);
        vm.prank(RELAYER);
        vm.expectRevert(
            abi.encodeWithSelector(FeeDestinationRejectingToken.RejectedRecipient.selector, seller)
        );
        core.finalizeDisputeByConsensus(
            atomId,
            IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER,
            decision,
            evidenceHash,
            contextHash,
            validUntil,
            first,
            second
        );

        (ATPTypes.AtomState state, ATPTypes.TerminalOutcome outcome,,) = core.atomStatus(atomId);
        IArbitrationCaseManager.CaseSummary memory summary = arbitration.caseSummary(atomId);
        IAtomCore.ReceiptData memory data = core.receiptData(atomId);
        assertEq(uint8(state), uint8(ATPTypes.AtomState.DISPUTED));
        assertEq(uint8(outcome), uint8(ATPTypes.TerminalOutcome.NONE));
        assertEq(uint8(summary.phase), uint8(IArbitrationCaseManager.CasePhase.NEGOTIATION));
        assertEq(summary.decisionHash, bytes32(0));
        assertEq(uint8(data.route), uint8(IAtomCore.FinalizationRoute.NONE));
        assertEq(data.finalizedAt, 0);
        assertEq(core.activeAtomsForConfig(configId), 1);
        assertEq(vault.totalAccounted(address(token)), 10_000);
        assertEq(vault.totalFeeClaims(address(token)), 0);
        assertEq(vault.activeFeeClaimsForConfig(configId), 0);
        assertEq(vault.feeClaimOf(atomId, IEscrowVault.FeeKind.DISPUTE).amount, 0);
        assertEq(assets.lockedQuantity(atomId), 10);

        token.rejectRecipient(address(0));
        vm.prank(RELAYER);
        core.finalizeDisputeByConsensus(
            atomId,
            IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER,
            decision,
            evidenceHash,
            contextHash,
            validUntil,
            first,
            second
        );
        assertEq(
            uint8(arbitration.phaseOf(atomId)), uint8(IArbitrationCaseManager.CasePhase.CONSUMED)
        );
        assertEq(token.balanceOf(seller), 9_500);
        assertEq(vault.totalFeeClaims(address(token)), 500);
        vault.claimFee(atomId, IEscrowVault.FeeKind.DISPUTE);
        assertEq(vault.totalAccounted(address(token)), 0);
    }

    function testHostileTokenCallbacksObserveOnlyFinalizedAndConsumedPair() public {
        CallbackToken callbackToken = new CallbackToken();
        feePolicy.enableStablecoin(address(callbackToken));
        callbackToken.mint(buyer, 10_000);
        vm.prank(buyer);
        callbackToken.approve(address(vault), type(uint256).max);

        ATPTypes.TimePolicy memory timePolicy = _timePolicy(0, 1 days);
        ATPTypes.AssetPolicy memory assetPolicy = _assetPolicy();
        ATPTypes.ResolutionPolicy memory resolutionPolicy =
            _resolutionPolicy(ATPTypes.DisputeOpeningMode.EITHER_ROOT);
        ATPTypes.AtomIntent memory intent =
            _intent(timePolicy, assetPolicy, resolutionPolicy, ATPTypes.CompletionMode.ROOT_ONLY);
        intent.settlementToken = address(callbackToken);
        intent.expectedFeePolicyHash = feePolicy.snapshotHash(address(callbackToken));

        vm.prank(buyer);
        bytes32 atomId = core.createAndEscrow(
            intent,
            timePolicy,
            assetPolicy,
            resolutionPolicy,
            bytes(""),
            bytes(""),
            bytes(""),
            bytes("")
        );
        vm.prank(seller);
        core.acceptOriginal(atomId);
        vm.prank(buyer);
        core.openDispute(atomId);

        TerminalStateObserver observer = new TerminalStateObserver(core, arbitration, vault, engine);
        observer.setAtom(atomId);
        callbackToken.configureCallback(
            address(observer), abi.encodeCall(observer.observe, ()), true
        );

        ATPTypes.SettlementDecision memory decision = _releaseDecision(10);
        bytes32 evidenceHash = keccak256("callback-evidence");
        bytes32 contextHash = keccak256("callback-context");
        uint64 validUntil = uint64(block.timestamp + 1 days);
        (
            IArbitrationCaseManager.SignerSignature memory first,
            IArbitrationCaseManager.SignerSignature memory second
        ) = _buyerSellerSignatures(atomId, decision, evidenceHash, contextHash, validUntil);

        vm.prank(RELAYER);
        core.finalizeDisputeByConsensus(
            atomId,
            IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER,
            decision,
            evidenceHash,
            contextHash,
            validUntil,
            first,
            second
        );

        // Principal settlement and later independent fee claim both observe committed finality.
        assertEq(observer.observations(), 1);
        assertEq(callbackToken.balanceOf(DISPUTE_FEE_TREASURY), 0);
        vault.claimFee(atomId, IEscrowVault.FeeKind.DISPUTE);
        assertEq(observer.observations(), 2);
        assertFalse(observer.observedNonterminalPair());
        assertFalse(observer.observedUncommittedAccounting());
        assertEq(callbackToken.balanceOf(seller), 9_500);
        assertEq(callbackToken.balanceOf(DISPUTE_FEE_TREASURY), 500);
        assertEq(callbackToken.balanceOf(COMPANY), 0);
        assertEq(callbackToken.balanceOf(ECOSYSTEM), 0);
    }

    function testDisputedTimeoutOnlyAdvancesNegotiationToFinalArbitrationPhase() public {
        (bytes32 atomId, uint64 activatedAt) = _createActive(
            ATPTypes.DisputeOpeningMode.EITHER_ROOT, ATPTypes.CompletionMode.ROOT_ONLY, 0, 1 days
        );
        vm.warp(activatedAt);
        vm.prank(buyer);
        core.openDispute(atomId);
        IArbitrationCaseManager.CaseSummary memory opened = arbitration.caseSummary(atomId);

        vm.expectRevert(
            abi.encodeWithSelector(
                ArbitrationCaseManager.NoTransitionAvailable.selector,
                atomId,
                IArbitrationCaseManager.CasePhase.NEGOTIATION
            )
        );
        core.executeTimeout(atomId);

        vm.warp(opened.negotiationDeadline);
        bool finalized = core.executeTimeout(atomId);
        assertFalse(finalized);
        assertEq(
            uint8(arbitration.phaseOf(atomId)), uint8(IArbitrationCaseManager.CasePhase.ARBITRATION)
        );
        (ATPTypes.AtomState state, ATPTypes.TerminalOutcome outcome,,) = core.atomStatus(atomId);
        assertEq(uint8(state), uint8(ATPTypes.AtomState.DISPUTED));
        assertEq(uint8(outcome), uint8(ATPTypes.TerminalOutcome.NONE));

        vm.expectRevert(
            abi.encodeWithSelector(
                ArbitrationCaseManager.NoTransitionAvailable.selector,
                atomId,
                IArbitrationCaseManager.CasePhase.ARBITRATION
            )
        );
        core.executeTimeout(atomId);
    }

    function testBuyerSellerDisputeReleaseHoldsFivePercent() public {
        _assertDisputedPayout(
            IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER, 10_000, 0, 9_500, 500
        );
    }

    function testBuyerSellerDisputeRefundHoldsFivePercentFromBuyer() public {
        _assertDisputedPayout(IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER, 0, 9_500, 0, 500);
    }

    function testBuyerSellerDisputeSplitHoldsFivePercentFromBothParties() public {
        _assertDisputedPayout(
            IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER, 6_000, 3_800, 5_700, 500
        );
    }

    function testSineraBuyerDisputeReleaseHoldsFifteenPercent() public {
        _assertDisputedPayout(
            IArbitrationCaseManager.ConsensusRoute.SINERA_BUYER, 10_000, 0, 8_500, 1_500
        );
    }

    function testSineraBuyerDisputeRefundHoldsFifteenPercentFromBuyer() public {
        _assertDisputedPayout(
            IArbitrationCaseManager.ConsensusRoute.SINERA_BUYER, 0, 8_500, 0, 1_500
        );
    }

    function testSineraBuyerDisputeSplitHoldsFifteenPercentFromBothParties() public {
        _assertDisputedPayout(
            IArbitrationCaseManager.ConsensusRoute.SINERA_BUYER, 6_000, 3_400, 5_100, 1_500
        );
    }

    function testSineraSellerDisputeReleaseHoldsFifteenPercent() public {
        _assertDisputedPayout(
            IArbitrationCaseManager.ConsensusRoute.SINERA_SELLER, 10_000, 0, 8_500, 1_500
        );
    }

    function testSineraSellerDisputeRefundHoldsFifteenPercentFromBuyer() public {
        _assertDisputedPayout(
            IArbitrationCaseManager.ConsensusRoute.SINERA_SELLER, 0, 8_500, 0, 1_500
        );
    }

    function testSineraSellerDisputeSplitHoldsFifteenPercentFromBothParties() public {
        _assertDisputedPayout(
            IArbitrationCaseManager.ConsensusRoute.SINERA_SELLER, 6_000, 3_400, 5_100, 1_500
        );
    }

    function testBuyerSellerFivePercentRemainsAvailableInArbitrationWithoutFiling() public {
        _assertFivePercentInPhase(false);
    }

    function testBuyerSellerFivePercentRemainsAvailableAfterFilingAttestation() public {
        _assertFivePercentInPhase(true);
    }

    function _assertFivePercentInPhase(bool attestProceeding) private {
        (bytes32 atomId,) = _createActive(
            ATPTypes.DisputeOpeningMode.EITHER_ROOT, ATPTypes.CompletionMode.ROOT_ONLY, 0, 1 days
        );
        vm.prank(buyer);
        core.openDispute(atomId);
        vm.warp(arbitration.caseSummary(atomId).negotiationDeadline);
        assertFalse(core.executeTimeout(atomId));
        if (attestProceeding) {
            bytes32 filingHash = keccak256("fee-test-filing");
            vm.prank(buyer);
            arbitration.submitFilingNotice(atomId, filingHash);
            vm.prank(address(caseAuthority));
            arbitration.attestFiling(atomId, filingHash, keccak256("fee-test-proceeding"));
        }
        assertEq(
            uint8(arbitration.phaseOf(atomId)), uint8(IArbitrationCaseManager.CasePhase.ARBITRATION)
        );
        _finalizeSignedDispute(
            atomId, IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER, _releaseDecision(10)
        );
        assertEq(sin.balanceOf(seller), 9_500);
        assertEq(sin.balanceOf(DISPUTE_FEE_TREASURY), 0);
        vault.claimFee(atomId, IEscrowVault.FeeKind.DISPUTE);
        assertEq(sin.balanceOf(DISPUTE_FEE_TREASURY), 500);
        assertEq(sin.balanceOf(COMPANY), 0);
        assertEq(sin.balanceOf(ECOSYSTEM), 0);
    }

    function testFeeWalletFailureOnlyBlocksClaimAfterFinalizedPrincipalAndCase() public {
        FeeDestinationRejectingToken token = new FeeDestinationRejectingToken();
        feePolicy.enableStablecoin(address(token));
        token.mint(buyer, 10_000);
        vm.prank(buyer);
        token.approve(address(vault), type(uint256).max);
        bytes32 atomId = _createDisputedWithToken(address(token));
        token.rejectRecipient(DISPUTE_FEE_TREASURY);
        _finalizeSignedDispute(
            atomId, IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER, _releaseDecision(10)
        );

        IAtomCore.ReceiptData memory terminal = core.receiptData(atomId);
        IArbitrationCaseManager.CaseSummary memory consumed = arbitration.caseSummary(atomId);
        (ATPTypes.AtomState state, ATPTypes.TerminalOutcome outcome,,) = core.atomStatus(atomId);
        assertEq(uint8(state), uint8(ATPTypes.AtomState.FINALIZED));
        assertEq(uint8(outcome), uint8(ATPTypes.TerminalOutcome.RELEASE));
        assertTrue(terminal.finalized);
        assertEq(uint8(terminal.route), uint8(IAtomCore.FinalizationRoute.DISPUTE_BUYER_SELLER));
        assertEq(terminal.finalizedBy, RELAYER);
        assertEq(uint8(consumed.phase), uint8(IArbitrationCaseManager.CasePhase.CONSUMED));
        assertEq(core.activeAtomsForConfig(configId), 0);
        assertEq(vault.activeEscrowsForConfig(configId), 0);
        assertEq(assets.activeLocksForConfig(configId), 0);
        assertTrue(vault.escrowOf(atomId).settled);
        assertTrue(engine.settled(atomId));
        assertEq(assets.lockedQuantity(atomId), 0);
        assertEq(assets.entitlementOf(assetId, buyer), 10);
        assertEq(token.balanceOf(seller), 9_500);
        assertEq(token.balanceOf(buyer), 0);
        assertEq(token.balanceOf(DISPUTE_FEE_TREASURY), 0);
        assertEq(vault.totalAccounted(address(token)), 500);
        assertEq(vault.totalFeeClaims(address(token)), 500);
        assertEq(vault.activeFeeClaimsForConfig(configId), 1);

        vm.expectRevert(
            abi.encodeWithSelector(
                FeeDestinationRejectingToken.RejectedRecipient.selector, DISPUTE_FEE_TREASURY
            )
        );
        vm.prank(OUTSIDER);
        vault.claimFee(atomId, IEscrowVault.FeeKind.DISPUTE);
        assertFalse(vault.feeClaimOf(atomId, IEscrowVault.FeeKind.DISPUTE).claimed);
        assertEq(vault.totalAccounted(address(token)), 500);
        assertEq(vault.totalFeeClaims(address(token)), 500);
        assertEq(vault.activeFeeClaimsForConfig(configId), 1);
        assertEq(keccak256(abi.encode(core.receiptData(atomId))), keccak256(abi.encode(terminal)));
        assertEq(
            keccak256(abi.encode(arbitration.caseSummary(atomId))), keccak256(abi.encode(consumed))
        );

        // The fee claim can be retried without reopening or replaying the signed decision.
        token.rejectRecipient(address(0));
        vm.prank(OUTSIDER);
        vault.claimFee(atomId, IEscrowVault.FeeKind.DISPUTE);
        assertEq(token.balanceOf(seller), 9_500);
        assertEq(token.balanceOf(DISPUTE_FEE_TREASURY), 500);
        assertEq(vault.totalAccounted(address(token)), 0);
        assertEq(vault.totalFeeClaims(address(token)), 0);
        assertEq(vault.activeFeeClaimsForConfig(configId), 0);
        assertEq(keccak256(abi.encode(core.receiptData(atomId))), keccak256(abi.encode(terminal)));
        assertEq(
            keccak256(abi.encode(arbitration.caseSummary(atomId))), keccak256(abi.encode(consumed))
        );
        vm.expectRevert(
            abi.encodeWithSelector(
                EscrowVault.FeeClaimAlreadyPaid.selector, atomId, IEscrowVault.FeeKind.DISPUTE
            )
        );
        vault.claimFee(atomId, IEscrowVault.FeeKind.DISPUTE);
    }

    function testExactChallengeDeadlineBelongsToActiveTimeoutNotOpening() public {
        (bytes32 atomId, uint64 activatedAt) = _createActive(
            ATPTypes.DisputeOpeningMode.EITHER_ROOT,
            ATPTypes.CompletionMode.ROOT_ONLY,
            1 days,
            1 days
        );
        vm.warp(activatedAt + 2 days);
        vm.prank(buyer);
        vm.expectRevert(abi.encodeWithSelector(AtomCore.DeadlinePassed.selector, block.timestamp));
        core.openDispute(atomId);

        vm.prank(OUTSIDER);
        assertTrue(core.executeTimeout(atomId));
        IAtomCore.ReceiptData memory data = core.receiptData(atomId);
        assertFalse(data.disputeOpened);
        assertEq(uint8(data.route), uint8(IAtomCore.FinalizationRoute.ACTIVE_TIMEOUT));
        assertEq(data.finalizedBy, OUTSIDER);
    }

    function testExecutionAndChallengeWindowsUseExactHalfOpenBoundaries() public {
        (bytes32 executionAtom, uint64 executionActivatedAt) = _createActive(
            ATPTypes.DisputeOpeningMode.EITHER_ROOT,
            ATPTypes.CompletionMode.ROOT_ONLY,
            1 days,
            1 days
        );
        uint64 executionDeadline = executionActivatedAt + 1 days;
        vm.warp(executionDeadline - 1);
        vm.prank(buyer);
        vm.expectRevert(
            abi.encodeWithSelector(AtomCore.DeadlineNotReached.selector, executionDeadline)
        );
        core.openDispute(executionAtom);

        vm.warp(executionDeadline);
        vm.prank(seller);
        core.openDispute(executionAtom);

        (bytes32 lastOpenAtom, uint64 lastOpenActivatedAt) = _createActive(
            ATPTypes.DisputeOpeningMode.EITHER_ROOT,
            ATPTypes.CompletionMode.ROOT_ONLY,
            1 days,
            1 days
        );
        vm.warp(lastOpenActivatedAt + 2 days - 1);
        vm.prank(buyer);
        core.openDispute(lastOpenAtom);

        (bytes32 expiredOpenAtom, uint64 expiredOpenActivatedAt) = _createActive(
            ATPTypes.DisputeOpeningMode.EITHER_ROOT,
            ATPTypes.CompletionMode.ROOT_ONLY,
            1 days,
            1 days
        );
        uint64 challengeDeadline = expiredOpenActivatedAt + 2 days;
        vm.warp(challengeDeadline + 1);
        vm.prank(seller);
        vm.expectRevert(abi.encodeWithSelector(AtomCore.DeadlinePassed.selector, challengeDeadline));
        core.openDispute(expiredOpenAtom);
        assertTrue(core.executeTimeout(expiredOpenAtom));
    }

    function testCancellationAndExpiryRecordExactRoutesAndCallers() public {
        bytes32 cancelledId = _createPending(ATPTypes.DisputeOpeningMode.DISABLED, 1 days, 1 days);
        vm.prank(seller);
        core.cancelPending(cancelledId);
        IAtomCore.ReceiptData memory cancelled = core.receiptData(cancelledId);
        assertEq(uint8(cancelled.route), uint8(IAtomCore.FinalizationRoute.CANCELLED));
        assertEq(cancelled.finalizedBy, seller);
        assertEq(cancelled.resolutionId, keccak256("ATP_CANCELLED"));

        uint64 createdAt = uint64(block.timestamp);
        bytes32 expiredId = _createPending(ATPTypes.DisputeOpeningMode.DISABLED, 1 days, 1 days);
        vm.warp(createdAt + 1 days);
        vm.prank(OUTSIDER);
        assertTrue(core.executeTimeout(expiredId));
        IAtomCore.ReceiptData memory expired = core.receiptData(expiredId);
        assertEq(uint8(expired.route), uint8(IAtomCore.FinalizationRoute.EXPIRED));
        assertEq(expired.finalizedBy, OUTSIDER);
        assertEq(expired.resolutionId, keccak256("ATP_EXPIRED"));
    }

    function testRevisionMaySetZeroExecutionAndOpenImmediatelyAfterReacceptance() public {
        bytes32 atomId = _createPending(ATPTypes.DisputeOpeningMode.EITHER_ROOT, 1 days, 1 days);
        ATPTypes.RevisionTerms memory terms = ATPTypes.RevisionTerms({
            completionMode: ATPTypes.CompletionMode.ROOT_ONLY,
            executionDuration: 0,
            challengeWindow: 1 days,
            proposalDeadline: uint64(block.timestamp + 6 hours)
        });
        vm.prank(seller);
        core.proposeRevision(atomId, terms);
        vm.prank(buyer);
        core.acceptRevision(atomId);

        vm.prank(buyer);
        core.openDispute(atomId);
        assertEq(
            uint8(arbitration.phaseOf(atomId)), uint8(IArbitrationCaseManager.CasePhase.NEGOTIATION)
        );
    }

    function testRevisionCannotActivateWithOverflowingAwardHorizonAndPendingRefundRemains() public {
        bytes32 atomId = _createPending(ATPTypes.DisputeOpeningMode.EITHER_ROOT, 1 days, 1 days);
        // Negotiation fits uint64; adding the mandatory preparation interval would overflow.
        ATPTypes.RevisionTerms memory terms = ATPTypes.RevisionTerms({
            completionMode: ATPTypes.CompletionMode.ROOT_ONLY,
            executionDuration: uint64(type(uint64).max - block.timestamp - 31 days),
            challengeWindow: 1 days,
            proposalDeadline: uint64(block.timestamp + 6 hours)
        });
        vm.prank(seller);
        core.proposeRevision(atomId, terms);
        vm.prank(buyer);
        vm.expectRevert(AtomCore.DurationOverflow.selector);
        core.acceptRevision(atomId);
        (ATPTypes.AtomState state,,,) = core.atomStatus(atomId);
        assertEq(uint8(state), uint8(ATPTypes.AtomState.PENDING_REACCEPTANCE));
        assertEq(assets.lockedQuantity(atomId), 0);
        assertEq(vault.totalAccounted(address(sin)), 10_000);
        vm.warp(terms.proposalDeadline);
        assertTrue(core.executeTimeout(atomId));
        assertEq(vault.totalAccounted(address(sin)), 0);
        assertEq(sin.balanceOf(buyer), 10_000_000);
    }

    function testFuzzDecisionHashMatchesIndependentFlatEncoding(
        uint8 outcomeSeed,
        uint16 sellerShareBps,
        uint256 entitledToBuyer,
        uint256 consumedForBuyer,
        uint256 unlockedToSeller,
        uint256 burned,
        bytes32 resolutionId
    ) public view {
        ATPTypes.SettlementDecision memory decision = ATPTypes.SettlementDecision({
            outcome: ATPTypes.TerminalOutcome(
                bound(outcomeSeed, 0, uint8(ATPTypes.TerminalOutcome.EXPIRED))
            ),
            sellerShareBps: sellerShareBps,
            entitledToBuyer: entitledToBuyer,
            consumedForBuyer: consumedForBuyer,
            unlockedToSeller: unlockedToSeller,
            burned: burned,
            resolutionId: resolutionId
        });
        bytes32 expected = keccak256(
            abi.encode(
                keccak256(
                    "SettlementDecision(uint8 outcome,uint16 sellerShareBps,uint256 entitledToBuyer,uint256 consumedForBuyer,uint256 unlockedToSeller,uint256 burned,bytes32 resolutionId)"
                ),
                uint8(decision.outcome),
                decision.sellerShareBps,
                decision.entitledToBuyer,
                decision.consumedForBuyer,
                decision.unlockedToSeller,
                decision.burned,
                decision.resolutionId
            )
        );
        assertEq(core.hashSettlementDecision(decision), expected);
        assertEq(validator.hashSettlementDecision(decision), expected);
    }

    function testManagerOpenFailureRollsCoreOpeningWritesBack() public {
        (bytes32 atomId, uint64 activatedAt) = _createActive(
            ATPTypes.DisputeOpeningMode.EITHER_ROOT, ATPTypes.CompletionMode.ROOT_ONLY, 0, 1 days
        );
        vm.warp(activatedAt);
        ATPTypes.ResolutionPolicy memory policy =
            _resolutionPolicy(ATPTypes.DisputeOpeningMode.EITHER_ROOT);
        vm.prank(address(core));
        arbitration.openCase(atomId, configId, buyer, buyer, seller, policy);

        vm.prank(buyer);
        vm.expectRevert(
            abi.encodeWithSelector(ArbitrationCaseManager.CaseAlreadyOpened.selector, atomId)
        );
        core.openDispute(atomId);

        (ATPTypes.AtomState state, ATPTypes.TerminalOutcome outcome,,) = core.atomStatus(atomId);
        IAtomCore.ReceiptData memory data = core.receiptData(atomId);
        assertEq(uint8(state), uint8(ATPTypes.AtomState.ACTIVE));
        assertEq(uint8(outcome), uint8(ATPTypes.TerminalOutcome.NONE));
        assertFalse(data.disputeOpened);
        assertEq(data.openedBy, address(0));
    }

    function testFiveActorCollisionIsRejectedBeforeEscrowMutation() public {
        ATPTypes.TimePolicy memory timePolicy = _timePolicy(0, 1 days);
        ATPTypes.AssetPolicy memory assetPolicy = _assetPolicy();
        ATPTypes.ResolutionPolicy memory resolutionPolicy =
            _resolutionPolicy(ATPTypes.DisputeOpeningMode.EITHER_ROOT);
        ATPTypes.AtomIntent memory intent =
            _intent(timePolicy, assetPolicy, resolutionPolicy, ATPTypes.CompletionMode.ROOT_ONLY);
        intent.rootBuyer = address(approvalAuthority);
        intent.payer = address(approvalAuthority);
        intent.refundBeneficiary = address(approvalAuthority);

        vm.prank(address(approvalAuthority));
        vm.expectRevert(IntentValidator.InvalidIntent.selector);
        core.createAndEscrow(
            intent,
            timePolicy,
            assetPolicy,
            resolutionPolicy,
            bytes(""),
            bytes(""),
            bytes(""),
            bytes("")
        );
        assertEq(vault.totalAccounted(address(sin)), 0);
    }

    function _assertDisputedPayout(
        IArbitrationCaseManager.ConsensusRoute route,
        uint16 sellerShareBps,
        uint256 expectedBuyerOut,
        uint256 expectedSellerOut,
        uint256 expectedHeldFee
    ) private {
        (bytes32 atomId,) = _createActive(
            ATPTypes.DisputeOpeningMode.EITHER_ROOT, ATPTypes.CompletionMode.ROOT_ONLY, 0, 1 days
        );
        vm.prank(buyer);
        core.openDispute(atomId);
        ATPTypes.SettlementDecision memory decision = _releaseDecision(10);
        decision.sellerShareBps = sellerShareBps;
        if (sellerShareBps == 0) {
            decision.outcome = ATPTypes.TerminalOutcome.REFUND;
            decision.entitledToBuyer = 0;
            decision.unlockedToSeller = 10;
        } else if (sellerShareBps != 10_000) {
            decision.outcome = ATPTypes.TerminalOutcome.SPLIT;
        }
        uint256 buyerBefore = sin.balanceOf(buyer);
        _finalizeSignedDispute(atomId, route, decision);

        assertEq(sin.balanceOf(buyer) - buyerBefore, expectedBuyerOut);
        assertEq(sin.balanceOf(seller), expectedSellerOut);
        assertEq(sin.balanceOf(DISPUTE_FEE_TREASURY), 0);
        assertEq(vault.totalAccounted(address(sin)), expectedHeldFee);
        assertEq(vault.totalFeeClaims(address(sin)), expectedHeldFee);
        assertEq(vault.activeFeeClaimsForConfig(configId), 1);
        vm.prank(RELAYER);
        vault.claimFee(atomId, IEscrowVault.FeeKind.DISPUTE);
        assertEq(sin.balanceOf(DISPUTE_FEE_TREASURY), expectedHeldFee);
        assertEq(sin.balanceOf(COMPANY), 0);
        assertEq(sin.balanceOf(ECOSYSTEM), 0);
        assertEq(expectedBuyerOut + expectedSellerOut + expectedHeldFee, 10_000);
        assertEq(sin.balanceOf(address(vault)), 0);
        assertEq(vault.totalAccounted(address(sin)), 0);
        assertEq(core.activeAtomsForConfig(configId), 0);
        assertEq(vault.activeEscrowsForConfig(configId), 0);
        assertEq(assets.activeLocksForConfig(configId), 0);
        assertTrue(engine.settled(atomId));
        assertTrue(vault.escrowOf(atomId).settled);
        IAtomCore.FinalizationRoute expectedRoute = route
            == IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER
            ? IAtomCore.FinalizationRoute.DISPUTE_BUYER_SELLER
            : route == IArbitrationCaseManager.ConsensusRoute.SINERA_BUYER
                ? IAtomCore.FinalizationRoute.DISPUTE_SINERA_BUYER
                : IAtomCore.FinalizationRoute.DISPUTE_SINERA_SELLER;
        assertEq(uint8(core.receiptData(atomId).route), uint8(expectedRoute));
        assertEq(
            uint8(arbitration.phaseOf(atomId)), uint8(IArbitrationCaseManager.CasePhase.CONSUMED)
        );
    }

    function _finalizeSignedDispute(
        bytes32 atomId,
        IArbitrationCaseManager.ConsensusRoute route,
        ATPTypes.SettlementDecision memory decision
    ) private {
        bytes32 evidenceHash = keccak256("dispute-fee-evidence");
        bytes32 contextHash = keccak256("dispute-fee-context");
        // vm.warp mutates time inside one test call; derive expiry from committed
        // case data so the optimizer cannot reuse a pre-warp timestamp expression.
        uint64 validUntil = arbitration.caseSummary(atomId).negotiationDeadline + 1 days;
        IArbitrationCaseManager.SignerSignature memory first;
        IArbitrationCaseManager.SignerSignature memory second;
        address submitter;
        if (route == IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER) {
            (first, second) =
                _buyerSellerSignatures(atomId, decision, evidenceHash, contextHash, validUntil);
            submitter = RELAYER;
        } else {
            bytes32 digest = arbitration.hashConsensusApproval(
                atomId,
                route,
                arbitration.hashDecision(decision),
                evidenceHash,
                contextHash,
                validUntil
            );
            bytes memory approvalSignature = hex"0a11ce";
            approvalAuthority.approve(digest, approvalSignature);
            first = IArbitrationCaseManager.SignerSignature({
                signer: address(approvalAuthority), signature: approvalSignature
            });
            bool buyerRoute = route == IArbitrationCaseManager.ConsensusRoute.SINERA_BUYER;
            second = IArbitrationCaseManager.SignerSignature({
                signer: buyerRoute ? buyer : seller,
                signature: _sign(buyerRoute ? BUYER_KEY : SELLER_KEY, digest)
            });
            submitter = address(executionAuthority);
        }
        vm.prank(submitter);
        core.finalizeDisputeByConsensus(
            atomId, route, decision, evidenceHash, contextHash, validUntil, first, second
        );
    }

    function _createDisputedWithToken(address token) private returns (bytes32 atomId) {
        ATPTypes.TimePolicy memory timePolicy = _timePolicy(0, 1 days);
        ATPTypes.AssetPolicy memory assetPolicy = _assetPolicy();
        ATPTypes.ResolutionPolicy memory resolutionPolicy =
            _resolutionPolicy(ATPTypes.DisputeOpeningMode.EITHER_ROOT);
        ATPTypes.AtomIntent memory intent =
            _intent(timePolicy, assetPolicy, resolutionPolicy, ATPTypes.CompletionMode.ROOT_ONLY);
        intent.settlementToken = token;
        intent.expectedFeePolicyHash = feePolicy.snapshotHash(token);
        vm.prank(buyer);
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
        vm.prank(seller);
        core.acceptOriginal(atomId);
        vm.prank(buyer);
        core.openDispute(atomId);
    }

    function _createActive(
        ATPTypes.DisputeOpeningMode openingMode,
        ATPTypes.CompletionMode completionMode,
        uint64 executionDuration,
        uint64 challengeWindow
    ) private returns (bytes32 atomId, uint64 activatedAt) {
        atomId = _createPending(openingMode, executionDuration, challengeWindow, completionMode);
        vm.prank(seller);
        core.acceptOriginal(atomId);
        activatedAt = uint64(block.timestamp);
    }

    function _createPending(
        ATPTypes.DisputeOpeningMode openingMode,
        uint64 executionDuration,
        uint64 challengeWindow
    ) private returns (bytes32 atomId) {
        return _createPending(
            openingMode, executionDuration, challengeWindow, ATPTypes.CompletionMode.ROOT_ONLY
        );
    }

    function _createPending(
        ATPTypes.DisputeOpeningMode openingMode,
        uint64 executionDuration,
        uint64 challengeWindow,
        ATPTypes.CompletionMode completionMode
    ) private returns (bytes32 atomId) {
        ATPTypes.TimePolicy memory timePolicy = _timePolicy(executionDuration, challengeWindow);
        ATPTypes.AssetPolicy memory assetPolicy = _assetPolicy();
        ATPTypes.ResolutionPolicy memory resolutionPolicy = _resolutionPolicy(openingMode);
        ATPTypes.AtomIntent memory intent =
            _intent(timePolicy, assetPolicy, resolutionPolicy, completionMode);
        vm.prank(buyer);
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

    function _intent(
        ATPTypes.TimePolicy memory timePolicy,
        ATPTypes.AssetPolicy memory assetPolicy,
        ATPTypes.ResolutionPolicy memory resolutionPolicy,
        ATPTypes.CompletionMode completionMode
    ) private returns (ATPTypes.AtomIntent memory intent) {
        uint256 salt = nextSalt++;
        intent = ATPTypes.AtomIntent({
            profileId: PROFILE,
            rootBuyer: buyer,
            rootSeller: seller,
            payer: buyer,
            refundBeneficiary: buyer,
            objectRef: OBJECT,
            quantity: 10,
            settlementToken: address(sin),
            grossValue: 10_000,
            acceptanceMode: ATPTypes.AcceptanceMode.SELLER,
            completionMode: completionMode,
            timePolicyHash: validator.hashTimePolicy(timePolicy),
            assetPolicyHash: validator.hashAssetPolicy(assetPolicy),
            resolutionPolicyHash: validator.hashResolutionPolicy(resolutionPolicy),
            expectedFeePolicyHash: feePolicy.snapshotHash(address(sin)),
            commercialPolicyHash: keccak256(abi.encode("terms", salt)),
            configId: configId,
            intentDeadline: uint64(block.timestamp + 7 days),
            intentSalt: salt
        });
    }

    function _timePolicy(uint64 executionDuration, uint64 challengeWindow)
        private
        pure
        returns (ATPTypes.TimePolicy memory)
    {
        return ATPTypes.TimePolicy({
            acceptanceWindow: 1 days,
            reacceptanceWindow: 12 hours,
            executionDuration: executionDuration,
            challengeWindow: challengeWindow
        });
    }

    function _assetPolicy() private view returns (ATPTypes.AssetPolicy memory) {
        return ATPTypes.AssetPolicy({
            assetId: assetId, releaseDisposition: ATPTypes.AssetDisposition.ENTITLE_BUYER
        });
    }

    function _resolutionPolicy(ATPTypes.DisputeOpeningMode openingMode)
        private
        view
        returns (ATPTypes.ResolutionPolicy memory policy)
    {
        policy.openingMode = openingMode;
        if (openingMode == ATPTypes.DisputeOpeningMode.EITHER_ROOT) {
            policy.authorityProfileHash = arbitration.authorityProfileHash();
            policy.arbitrationAgreementHash = keccak256("ATP_TEST_ARBITRATION_AGREEMENT");
            policy.negotiationWindow = 30 days;
        }
    }

    function _releaseDecision(uint256 quantity)
        private
        pure
        returns (ATPTypes.SettlementDecision memory)
    {
        return ATPTypes.SettlementDecision({
            outcome: ATPTypes.TerminalOutcome.RELEASE,
            sellerShareBps: 10_000,
            entitledToBuyer: quantity,
            consumedForBuyer: 0,
            unlockedToSeller: 0,
            burned: 0,
            resolutionId: keccak256("ATP_RELEASE")
        });
    }

    function _buyerSellerSignatures(
        bytes32 atomId,
        ATPTypes.SettlementDecision memory decision,
        bytes32 evidenceHash,
        bytes32 contextHash,
        uint64 validUntil
    )
        private
        view
        returns (
            IArbitrationCaseManager.SignerSignature memory first,
            IArbitrationCaseManager.SignerSignature memory second
        )
    {
        bytes32 digest = arbitration.hashConsensusApproval(
            atomId,
            IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER,
            arbitration.hashDecision(decision),
            evidenceHash,
            contextHash,
            validUntil
        );
        first = IArbitrationCaseManager.SignerSignature({
            signer: buyer, signature: _sign(BUYER_KEY, digest)
        });
        second = IArbitrationCaseManager.SignerSignature({
            signer: seller, signature: _sign(SELLER_KEY, digest)
        });
    }

    function _sineraBuyerSignatures(
        bytes32 atomId,
        ATPTypes.SettlementDecision memory decision,
        bytes32 evidenceHash,
        bytes32 contextHash,
        uint64 validUntil
    )
        private
        returns (
            IArbitrationCaseManager.SignerSignature memory first,
            IArbitrationCaseManager.SignerSignature memory second
        )
    {
        bytes32 digest = arbitration.hashConsensusApproval(
            atomId,
            IArbitrationCaseManager.ConsensusRoute.SINERA_BUYER,
            arbitration.hashDecision(decision),
            evidenceHash,
            contextHash,
            validUntil
        );
        bytes memory approvalSignature = hex"0a11ce";
        approvalAuthority.approve(digest, approvalSignature);
        first = IArbitrationCaseManager.SignerSignature({
            signer: address(approvalAuthority), signature: approvalSignature
        });
        second = IArbitrationCaseManager.SignerSignature({
            signer: buyer, signature: _sign(BUYER_KEY, digest)
        });
    }

    function _completionDelegationTerms()
        private
        view
        returns (ATPTypes.DelegationTerms memory terms)
    {
        ATPTypes.TimePolicy memory policy = _timePolicy(1 days, 1 days);
        ATPTypes.ResolutionPolicy memory resolutionPolicy =
            _resolutionPolicy(ATPTypes.DisputeOpeningMode.EITHER_ROOT);
        terms.root = buyer;
        terms.delegate = DELEGATE;
        terms.configId = configId;
        terms.profileScope = PROFILE;
        terms.settlementToken = address(sin);
        terms.counterpartyScope = seller;
        terms.objectScope = OBJECT;
        terms.assetScope = assetId;
        terms.commercialPolicyScope = keccak256(abi.encode("terms", nextSalt - 1));
        terms.assetPolicyScope = validator.hashAssetPolicy(_assetPolicy());
        terms.resolutionPolicyScope = validator.hashResolutionPolicy(resolutionPolicy);
        terms.completionModeMask = uint8(1) << uint8(ATPTypes.CompletionMode.ROOT_OR_DELEGATE);
        terms.minAcceptanceWindow = policy.acceptanceWindow;
        terms.maxAcceptanceWindow = policy.acceptanceWindow;
        terms.minReacceptanceWindow = policy.reacceptanceWindow;
        terms.maxReacceptanceWindow = policy.reacceptanceWindow;
        terms.minExecutionDuration = policy.executionDuration;
        terms.maxExecutionDuration = policy.executionDuration;
        terms.minChallengeWindow = policy.challengeWindow;
        terms.maxChallengeWindow = policy.challengeWindow;
        terms.actionMask = ATPConstants.BUY_CONFIRM_COMPLETION;
        terms.lifetime = ATPTypes.DelegationLifetime.UNTIL_TIMESTAMP;
        terms.validUntil = uint64(block.timestamp + 7 days);
        terms.periodSeconds = 1 days;
        terms.maxPerAtom = 10_000;
        terms.maxPerPeriod = 100_000;
        terms.lifetimeCap = 500_000;
        terms.maxQuantity = 100;
        terms.maxUnitPrice = 1_000;
    }

    function _sign(uint256 key, bytes32 digest) private pure returns (bytes memory) {
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(key, digest);
        return abi.encodePacked(r, s, v);
    }
}
