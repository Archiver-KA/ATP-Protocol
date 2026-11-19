// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { Test } from "forge-std/Test.sol";
import { ECDSA } from "openzeppelin-contracts/utils/cryptography/ECDSA.sol";
import { IERC1271 } from "openzeppelin-contracts/interfaces/IERC1271.sol";

import { IArbitrationCaseManager } from "../../src/interfaces/IArbitrationCaseManager.sol";
import { ATPHashing } from "../../src/libraries/ATPHashing.sol";
import { ArbitrationCaseManager } from "../../src/resolution/ArbitrationCaseManager.sol";
import { ArbitrationAwardAuthority } from "../../src/resolution/ArbitrationAwardAuthority.sol";
import { ATPTypes } from "../../src/types/ATPTypes.sol";

contract AuthorityAdapter {
    function forward(address target, bytes calldata callData)
        external
        returns (bytes memory result)
    {
        (bool success, bytes memory returnData) = target.call(callData);
        if (!success) {
            assembly ("memory-safe") {
                revert(add(returnData, 0x20), mload(returnData))
            }
        }
        return returnData;
    }
}

contract ApprovalWallet is IERC1271 {
    address public immutable owner;
    bool public enabled = true;

    constructor(address owner_) {
        owner = owner_;
    }

    function setEnabled(bool enabled_) external {
        enabled = enabled_;
    }

    function isValidSignature(bytes32 digest, bytes calldata signature)
        external
        view
        returns (bytes4)
    {
        if (enabled && ECDSA.recover(digest, signature) == owner) {
            return IERC1271.isValidSignature.selector;
        }
        return bytes4(0xffffffff);
    }
}

contract ArbitrationCoreHarness {
    error SettlementFailed();

    function openCase(
        IArbitrationCaseManager manager,
        bytes32 atomId,
        bytes32 configId,
        address openedBy,
        address rootBuyer,
        address rootSeller,
        ATPTypes.ResolutionPolicy calldata policy
    ) external {
        manager.openCase(atomId, configId, openedBy, rootBuyer, rootSeller, policy);
    }

    function consume(
        IArbitrationCaseManager manager,
        bytes32 atomId,
        IArbitrationCaseManager.ConsensusRoute route,
        ATPTypes.SettlementDecision calldata decision,
        bytes32 evidenceHash,
        bytes32 contextHash,
        uint64 validUntil,
        IArbitrationCaseManager.SignerSignature calldata first,
        IArbitrationCaseManager.SignerSignature calldata second,
        address submitter
    ) external returns (IArbitrationCaseManager.DecisionSource source) {
        return manager.consumeConsensusDecision(
            atomId, route, decision, evidenceHash, contextHash, validUntil, first, second, submitter
        );
    }

    function consumeAward(
        IArbitrationCaseManager manager,
        bytes32 atomId,
        ATPTypes.SettlementDecision calldata decision,
        bytes32 evidenceHash,
        bytes32 contextHash,
        uint64 validUntil,
        bytes calldata authorityProof,
        address submitter,
        bool failSettlement
    ) external returns (IArbitrationCaseManager.DecisionSource source) {
        source = manager.consumeAwardDecision(
                atomId, decision, evidenceHash, contextHash, validUntil, authorityProof, submitter
            );
        if (failSettlement) revert SettlementFailed();
    }
}

contract ArbitrationCaseManagerTest is Test {
    struct AwardPackage {
        ATPTypes.SettlementDecision decision;
        bytes32 evidenceHash;
        bytes32 contextHash;
        uint64 validUntil;
        bytes proof;
    }

    uint256 internal constant BUYER_KEY = 0xB0B;
    uint256 internal constant SELLER_KEY = 0x5E11;
    uint256 internal constant APPROVAL_OWNER_KEY = 0xA990;
    uint256 internal constant OUTSIDER_KEY = 0xBAD;
    uint256 internal constant ARBITRATOR_ONE_KEY = 0xAA01;
    uint256 internal constant ARBITRATOR_TWO_KEY = 0xAA02;
    uint256 internal constant ARBITRATOR_THREE_KEY = 0xAA03;

    bytes32 internal constant CONFIG_ID = keccak256("config-v2.1");
    bytes32 internal constant AGREEMENT_HASH = keccak256("arbitration-agreement");
    bytes32 internal constant EVIDENCE_HASH = keccak256("commercial-award-evidence");
    bytes32 internal constant CONTEXT_HASH = keccak256("settlement-context");
    uint64 internal constant NEGOTIATION_WINDOW = 30 days;

    ArbitrationCaseManager internal manager;
    ArbitrationCoreHarness internal core;
    ApprovalWallet internal approval;
    AuthorityAdapter internal execution;
    AuthorityAdapter internal caseOps;
    ArbitrationAwardAuthority internal award;

    address internal buyer;
    address internal seller;
    address internal outsider;

    function setUp() public {
        buyer = vm.addr(BUYER_KEY);
        seller = vm.addr(SELLER_KEY);
        outsider = vm.addr(OUTSIDER_KEY);

        core = new ArbitrationCoreHarness();
        approval = new ApprovalWallet(vm.addr(APPROVAL_OWNER_KEY));
        execution = new AuthorityAdapter();
        caseOps = new AuthorityAdapter();
        award = new ArbitrationAwardAuthority(
            vm.addr(ARBITRATOR_ONE_KEY), vm.addr(ARBITRATOR_TWO_KEY), vm.addr(ARBITRATOR_THREE_KEY)
        );
        manager = new ArbitrationCaseManager(
            address(core), address(approval), address(execution), address(caseOps), address(award)
        );
    }

    function testConstructorBindsExactCoreProfileAndDomainVersion() public view {
        assertEq(manager.atomCore(), address(core));
        assertEq(manager.sineraApprovalAuthority(), address(approval));
        assertEq(manager.sineraExecutionAuthority(), address(execution));
        assertEq(manager.caseAuthority(), address(caseOps));
        assertEq(manager.awardAuthority(), address(award));
        assertEq(manager.awardCommitteeHash(), award.committeeHash());
        assertEq(manager.protocolVersion(), "2.5.0");

        bytes32 expectedProfileHash = keccak256(
            abi.encode(
                manager.AUTHORITY_PROFILE_TYPEHASH(),
                address(approval),
                address(execution),
                address(caseOps),
                address(award),
                award.committeeHash()
            )
        );
        assertEq(manager.authorityProfileHash(), expectedProfileHash);
    }

    function testConsensusDigestMatchesIndependentCanonicalEncoding() public {
        bytes32 atomId = _atom("independent-digest");
        _open(atomId, buyer);
        ATPTypes.SettlementDecision memory decision = _splitDecision("digest-split", 4_321);
        uint64 validUntil = uint64(block.timestamp + 2 days);
        IArbitrationCaseManager.CaseSummary memory summary = manager.caseSummary(atomId);

        bytes32 decisionHash = keccak256(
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
        bytes32 structHash = keccak256(
            abi.encode(
                keccak256(
                    "DisputeConsensusApproval(bytes32 atomId,bytes32 configId,uint64 caseNonce,bytes32 caseGenesisHash,uint8 route,bytes32 decisionHash,bytes32 authoritySetHash,bytes32 resolutionPolicyHash,bytes32 evidenceHash,bytes32 contextHash,uint64 validUntil)"
                ),
                atomId,
                CONFIG_ID,
                summary.caseNonce,
                summary.caseGenesisHash,
                uint8(IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER),
                decisionHash,
                summary.authoritySetHash,
                summary.resolutionPolicyHash,
                EVIDENCE_HASH,
                CONTEXT_HASH,
                validUntil
            )
        );
        bytes32 domainSeparator = keccak256(
            abi.encode(
                keccak256(
                    "EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"
                ),
                keccak256("ATP"),
                keccak256("2.4.0"),
                block.chainid,
                address(manager)
            )
        );
        bytes32 expectedDigest =
            keccak256(abi.encodePacked("\x19\x01", domainSeparator, structHash));

        assertEq(manager.hashDecision(decision), decisionHash);
        assertEq(
            manager.hashConsensusApproval(
                atomId,
                IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER,
                decisionHash,
                EVIDENCE_HASH,
                CONTEXT_HASH,
                validUntil
            ),
            expectedDigest
        );
    }

    function testBuyerSellerCoalitionSupportsTwoERC1271Roots() public {
        ApprovalWallet buyerWallet = new ApprovalWallet(buyer);
        ApprovalWallet sellerWallet = new ApprovalWallet(seller);
        bytes32 atomId = _atom("two-1271-roots");
        core.openCase(
            manager,
            atomId,
            CONFIG_ID,
            address(buyerWallet),
            address(buyerWallet),
            address(sellerWallet),
            _policy()
        );
        ATPTypes.SettlementDecision memory decision = _releaseDecision("two-1271-release");
        uint64 validUntil = uint64(block.timestamp + 1 days);
        bytes32 digest = manager.hashConsensusApproval(
            atomId,
            IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER,
            manager.hashDecision(decision),
            EVIDENCE_HASH,
            CONTEXT_HASH,
            validUntil
        );
        IArbitrationCaseManager.SignerSignature memory first =
            _signed(address(buyerWallet), BUYER_KEY, digest);
        IArbitrationCaseManager.SignerSignature memory second =
            _signed(address(sellerWallet), SELLER_KEY, digest);

        core.consume(
            manager,
            atomId,
            IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER,
            decision,
            EVIDENCE_HASH,
            CONTEXT_HASH,
            validUntil,
            first,
            second,
            outsider
        );

        IArbitrationCaseManager.CaseSummary memory summary = manager.caseSummary(atomId);
        assertEq(uint8(summary.phase), uint8(IArbitrationCaseManager.CasePhase.CONSUMED));
        assertTrue(
            (summary.firstSigner == address(buyerWallet)
                    && summary.secondSigner == address(sellerWallet))
                || (summary.firstSigner == address(sellerWallet)
                    && summary.secondSigner == address(buyerWallet))
        );
    }

    function testConstructorRejectsEOAOrAliasedProfileAuthority() public {
        vm.expectRevert(
            abi.encodeWithSelector(ArbitrationCaseManager.ContractRequired.selector, outsider)
        );
        new ArbitrationCaseManager(
            address(core), outsider, address(execution), address(caseOps), address(award)
        );

        vm.expectRevert(ArbitrationCaseManager.InvalidAuthorityProfile.selector);
        new ArbitrationCaseManager(
            address(core), address(approval), address(approval), address(caseOps), address(award)
        );
    }

    function testOnlyImmutableCoreCanOpenAndConsume() public {
        ATPTypes.ResolutionPolicy memory policy = _policy();
        vm.expectRevert(
            abi.encodeWithSelector(
                ArbitrationCaseManager.UnauthorizedAtomCore.selector, address(this)
            )
        );
        manager.openCase(_atom("direct-open"), CONFIG_ID, buyer, buyer, seller, policy);

        bytes32 atomId = _atom("direct-consume");
        _open(atomId, buyer);
        ATPTypes.SettlementDecision memory decision = _releaseDecision("direct-consume");
        uint64 validUntil = uint64(block.timestamp + 1 days);
        (
            IArbitrationCaseManager.SignerSignature memory buyerSig,
            IArbitrationCaseManager.SignerSignature memory sellerSig
        ) = _signedPair(
            atomId,
            IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER,
            decision,
            EVIDENCE_HASH,
            CONTEXT_HASH,
            validUntil,
            buyer,
            BUYER_KEY,
            seller,
            SELLER_KEY
        );
        vm.expectRevert(
            abi.encodeWithSelector(
                ArbitrationCaseManager.UnauthorizedAtomCore.selector, address(this)
            )
        );
        manager.consumeConsensusDecision(
            atomId,
            IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER,
            decision,
            EVIDENCE_HASH,
            CONTEXT_HASH,
            validUntil,
            buyerSig,
            sellerSig,
            outsider
        );
    }

    function testOpenSnapshotsPolicyActorsDeadlineAndGenesisTrace() public {
        bytes32 atomId = _atom("open-snapshot");
        uint64 openedAt = uint64(block.timestamp);
        ATPTypes.ResolutionPolicy memory policy = _policy();
        _open(atomId, seller);

        IArbitrationCaseManager.CaseSummary memory summary = manager.caseSummary(atomId);
        assertEq(summary.atomId, atomId);
        assertEq(summary.configId, CONFIG_ID);
        assertEq(summary.resolutionPolicyHash, ATPHashing.hashResolutionPolicy(policy));
        assertEq(summary.authorityProfileHash, manager.authorityProfileHash());
        assertEq(summary.authoritySetHash, _authoritySetHash());
        assertEq(summary.arbitrationAgreementHash, AGREEMENT_HASH);
        assertEq(summary.caseNonce, 1);
        assertEq(uint8(summary.phase), uint8(IArbitrationCaseManager.CasePhase.NEGOTIATION));
        assertEq(uint8(summary.source), uint8(IArbitrationCaseManager.DecisionSource.NONE));
        assertEq(summary.openedBy, seller);
        assertEq(summary.rootBuyer, buyer);
        assertEq(summary.rootSeller, seller);
        assertEq(summary.openedAt, openedAt);
        assertEq(summary.negotiationDeadline, openedAt + NEGOTIATION_WINDOW);
        assertEq(summary.awardEligibleAt, openedAt + NEGOTIATION_WINDOW + 14 days);
        assertEq(summary.traceSequence, 1);

        bytes32 traceZero = keccak256(
            abi.encode(
                manager.CASE_TRACE_DOMAIN(), block.chainid, address(manager), atomId, uint64(1)
            )
        );
        bytes32 payloadHash = keccak256(
            abi.encode(
                manager.CASE_OPENED_TRACE_TYPEHASH(),
                CONFIG_ID,
                seller,
                ATPHashing.hashResolutionPolicy(policy),
                _authoritySetHash(),
                openedAt,
                openedAt + NEGOTIATION_WINDOW
            )
        );
        bytes32 expectedGenesis = keccak256(
            abi.encode(
                manager.CASE_TRACE_STEP_TYPEHASH(),
                traceZero,
                uint64(1),
                uint8(IArbitrationCaseManager.CaseTraceKind.CASE_OPENED),
                payloadHash
            )
        );
        assertEq(summary.caseGenesisHash, expectedGenesis);
        assertEq(summary.caseTraceRoot, expectedGenesis);
    }

    function testOpenRejectsWrongOpenerProfilePolicyAndActorAliases() public {
        ATPTypes.ResolutionPolicy memory policy = _policy();
        bytes32 atomId = _atom("bad-opener");
        vm.expectRevert(
            abi.encodeWithSelector(ArbitrationCaseManager.InvalidOpenedBy.selector, outsider)
        );
        core.openCase(manager, atomId, CONFIG_ID, outsider, buyer, seller, policy);

        policy.authorityProfileHash = keccak256("substituted-profile");
        vm.expectRevert(ArbitrationCaseManager.InvalidResolutionPolicy.selector);
        core.openCase(manager, atomId, CONFIG_ID, buyer, buyer, seller, policy);

        policy = _policy();
        vm.expectRevert(ArbitrationCaseManager.InvalidAuthoritySet.selector);
        core.openCase(manager, atomId, CONFIG_ID, buyer, buyer, address(approval), policy);
    }

    function testDuplicateOpenCannotResetCase() public {
        bytes32 atomId = _atom("duplicate-open");
        _open(atomId, buyer);
        IArbitrationCaseManager.CaseSummary memory before_ = manager.caseSummary(atomId);

        vm.warp(block.timestamp + 5 days);
        ATPTypes.ResolutionPolicy memory policy = _policy();
        vm.expectRevert(
            abi.encodeWithSelector(ArbitrationCaseManager.CaseAlreadyOpened.selector, atomId)
        );
        core.openCase(manager, atomId, CONFIG_ID, seller, buyer, seller, policy);

        IArbitrationCaseManager.CaseSummary memory after_ = manager.caseSummary(atomId);
        assertEq(after_.openedBy, before_.openedBy);
        assertEq(after_.openedAt, before_.openedAt);
        assertEq(after_.caseGenesisHash, before_.caseGenesisHash);
        assertEq(after_.caseTraceRoot, before_.caseTraceRoot);
    }

    function testDigestHelperRejectsBeforeCaseGenesisExists() public {
        bytes32 atomId = _atom("not-opened");
        vm.expectRevert(
            abi.encodeWithSelector(ArbitrationCaseManager.CaseNotOpened.selector, atomId)
        );
        manager.hashConsensusApproval(
            atomId,
            IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER,
            keccak256("decision"),
            EVIDENCE_HASH,
            CONTEXT_HASH,
            uint64(block.timestamp + 1 days)
        );
    }

    function testAdvanceRequiresExactDeadlineAndFilingHasNoLazyTransition() public {
        bytes32 atomId = _atom("advance");
        _open(atomId, buyer);
        IArbitrationCaseManager.CaseSummary memory opened = manager.caseSummary(atomId);

        vm.warp(opened.negotiationDeadline - 1);
        vm.expectRevert(
            abi.encodeWithSelector(
                ArbitrationCaseManager.NoTransitionAvailable.selector,
                atomId,
                IArbitrationCaseManager.CasePhase.NEGOTIATION
            )
        );
        manager.advanceCase(atomId);

        vm.warp(opened.negotiationDeadline);
        vm.prank(buyer);
        vm.expectRevert(
            abi.encodeWithSelector(
                ArbitrationCaseManager.InvalidCasePhase.selector,
                atomId,
                IArbitrationCaseManager.CasePhase.NEGOTIATION
            )
        );
        manager.submitFilingNotice(atomId, keccak256("too-early-stored-phase"));

        assertEq(
            uint8(manager.advanceCase(atomId)), uint8(IArbitrationCaseManager.CasePhase.ARBITRATION)
        );
        IArbitrationCaseManager.CaseSummary memory filing = manager.caseSummary(atomId);
        assertEq(filing.traceSequence, 2);
        assertEq(filing.caseGenesisHash, opened.caseGenesisHash);
        assertEq(filing.awardEligibleAt, opened.negotiationDeadline + 14 days);
        assertEq(filing.proceedingHash, bytes32(0));
        bytes32 phasePayloadHash = keccak256(
            abi.encode(
                manager.CASE_PHASE_TRACE_TYPEHASH(),
                uint8(IArbitrationCaseManager.CasePhase.NEGOTIATION),
                uint8(IArbitrationCaseManager.CasePhase.ARBITRATION),
                opened.negotiationDeadline
            )
        );
        bytes32 expectedTraceRoot = keccak256(
            abi.encode(
                manager.CASE_TRACE_STEP_TYPEHASH(),
                opened.caseTraceRoot,
                uint64(2),
                uint8(IArbitrationCaseManager.CaseTraceKind.NEGOTIATION_EXPIRED),
                phasePayloadHash
            )
        );
        assertEq(filing.caseTraceRoot, expectedTraceRoot);

        vm.expectRevert(
            abi.encodeWithSelector(
                ArbitrationCaseManager.NoTransitionAvailable.selector,
                atomId,
                IArbitrationCaseManager.CasePhase.ARBITRATION
            )
        );
        manager.advanceCase(atomId);
    }

    function testEachRootMayRecordOneImmutableFilingAndBothCoexist() public {
        bytes32 atomId = _enterArbitration("filings");
        bytes32 buyerFiling = keccak256("buyer-filing");
        bytes32 sellerFiling = keccak256("seller-filing");

        vm.prank(buyer);
        manager.submitFilingNotice(atomId, buyerFiling);
        vm.prank(seller);
        manager.submitFilingNotice(atomId, sellerFiling);

        IArbitrationCaseManager.CaseSummary memory summary = manager.caseSummary(atomId);
        assertEq(summary.buyerFilingHash, buyerFiling);
        assertEq(summary.sellerFilingHash, sellerFiling);
        assertEq(summary.traceSequence, 4);

        vm.prank(buyer);
        vm.expectRevert(
            abi.encodeWithSelector(ArbitrationCaseManager.FilingAlreadySubmitted.selector, buyer)
        );
        manager.submitFilingNotice(atomId, keccak256("overwrite"));

        vm.prank(outsider);
        vm.expectRevert(
            abi.encodeWithSelector(ArbitrationCaseManager.UnauthorizedFiler.selector, outsider)
        );
        manager.submitFilingNotice(atomId, keccak256("outsider"));
    }

    function testOnlyExactCaseAuthorityAttestsRecordedFilingOnce() public {
        bytes32 atomId = _enterArbitration("attestation");
        bytes32 filingHash = keccak256("filing");
        bytes32 proceedingHash = keccak256("icc-proceeding");
        vm.prank(buyer);
        manager.submitFilingNotice(atomId, filingHash);

        vm.expectRevert(
            abi.encodeWithSelector(
                ArbitrationCaseManager.UnauthorizedCaseAuthority.selector, address(this)
            )
        );
        manager.attestFiling(atomId, filingHash, proceedingHash);

        vm.expectRevert(
            abi.encodeWithSelector(
                ArbitrationCaseManager.UnknownFiling.selector, keccak256("unknown")
            )
        );
        _attest(atomId, keccak256("unknown"), proceedingHash);

        _attest(atomId, filingHash, proceedingHash);
        IArbitrationCaseManager.CaseSummary memory summary = manager.caseSummary(atomId);
        assertEq(uint8(summary.phase), uint8(IArbitrationCaseManager.CasePhase.ARBITRATION));
        assertEq(summary.proceedingHash, proceedingHash);
        assertEq(summary.awardEligibleAt, summary.negotiationDeadline + 14 days);

        // Attestation records genuine procedure metadata; it does not create another phase
        // or close the other root's opportunity to record its filing.
        vm.prank(seller);
        manager.submitFilingNotice(atomId, keccak256("late-after-attestation"));
        assertEq(manager.caseSummary(atomId).sellerFilingHash, keccak256("late-after-attestation"));
        vm.expectRevert(
            abi.encodeWithSelector(
                ArbitrationCaseManager.FilingAlreadyAttested.selector, proceedingHash
            )
        );
        _attest(atomId, filingHash, keccak256("replacement-proceeding"));
    }

    function testLateAdvanceDoesNotRestartFilingWindowOrAttestProceeding() public {
        bytes32 atomId = _atom("late-advance");
        _open(atomId, buyer);
        IArbitrationCaseManager.CaseSummary memory opened = manager.caseSummary(atomId);
        vm.warp(uint256(opened.negotiationDeadline) + 100 days);

        vm.prank(outsider);
        manager.advanceCase(atomId);
        IArbitrationCaseManager.CaseSummary memory advanced = manager.caseSummary(atomId);
        assertEq(uint8(advanced.phase), uint8(IArbitrationCaseManager.CasePhase.ARBITRATION));
        assertEq(advanced.awardEligibleAt, opened.negotiationDeadline + 14 days);
        assertEq(advanced.proceedingHash, bytes32(0));
        assertEq(advanced.buyerFilingHash, bytes32(0));
        assertEq(advanced.sellerFilingHash, bytes32(0));

        bytes32 filingHash = keccak256("genuine-late-filing");
        vm.prank(seller);
        manager.submitFilingNotice(atomId, filingHash);
        _attest(atomId, filingHash, keccak256("genuine-late-proceeding"));
        IArbitrationCaseManager.CaseSummary memory attested = manager.caseSummary(atomId);
        assertEq(attested.proceedingHash, keccak256("genuine-late-proceeding"));
        assertEq(attested.awardEligibleAt, opened.awardEligibleAt);
        assertEq(uint8(attested.phase), uint8(IArbitrationCaseManager.CasePhase.ARBITRATION));
    }

    function testAllThreeExactRoutesConsumeForBuyerOrSellerOpenedCases() public {
        bytes32 mutualAtom = _atom("mutual-route");
        _open(mutualAtom, buyer);
        ATPTypes.SettlementDecision memory mutualDecision = _splitDecision("mutual", 5_000);
        _consumeSigned(
            mutualAtom,
            IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER,
            mutualDecision,
            outsider,
            buyer,
            BUYER_KEY,
            seller,
            SELLER_KEY
        );
        _assertConsumed(mutualAtom, IArbitrationCaseManager.DecisionSource.BUYER_SELLER, outsider);

        bytes32 sineraBuyerAtom = _atom("sinera-buyer-route");
        _open(sineraBuyerAtom, seller);
        ATPTypes.SettlementDecision memory refundDecision = _refundDecision("sinera-buyer");
        _consumeSigned(
            sineraBuyerAtom,
            IArbitrationCaseManager.ConsensusRoute.SINERA_BUYER,
            refundDecision,
            address(execution),
            address(approval),
            APPROVAL_OWNER_KEY,
            buyer,
            BUYER_KEY
        );
        _assertConsumed(
            sineraBuyerAtom, IArbitrationCaseManager.DecisionSource.SINERA_BUYER, address(execution)
        );

        bytes32 sineraSellerAtom = _atom("sinera-seller-route");
        _open(sineraSellerAtom, buyer);
        ATPTypes.SettlementDecision memory releaseDecision = _releaseDecision("sinera-seller");
        _consumeSigned(
            sineraSellerAtom,
            IArbitrationCaseManager.ConsensusRoute.SINERA_SELLER,
            releaseDecision,
            address(execution),
            seller,
            SELLER_KEY,
            address(approval),
            APPROVAL_OWNER_KEY
        );
        _assertConsumed(
            sineraSellerAtom,
            IArbitrationCaseManager.DecisionSource.SINERA_SELLER,
            address(execution)
        );
    }

    function testMixedRouteRejectsForwardedWrongSubmitterBeforeSignatures() public {
        bytes32 atomId = _atom("wrong-mixed-submitter");
        _open(atomId, buyer);
        ATPTypes.SettlementDecision memory decision = _splitDecision("mixed", 6_000);
        uint64 validUntil = uint64(block.timestamp + 1 days);
        IArbitrationCaseManager.SignerSignature memory malformed =
            IArbitrationCaseManager.SignerSignature({
                signer: address(approval), signature: hex"01"
            });

        vm.expectRevert(
            abi.encodeWithSelector(ArbitrationCaseManager.UnauthorizedSubmitter.selector, outsider)
        );
        core.consume(
            manager,
            atomId,
            IArbitrationCaseManager.ConsensusRoute.SINERA_BUYER,
            decision,
            EVIDENCE_HASH,
            CONTEXT_HASH,
            validUntil,
            malformed,
            malformed,
            outsider
        );
        assertEq(
            uint8(manager.phaseOf(atomId)), uint8(IArbitrationCaseManager.CasePhase.NEGOTIATION)
        );
    }

    function testDuplicateOutsiderAndWrongCoalitionsRejectWithoutWrites() public {
        bytes32 atomId = _atom("bad-coalitions");
        _open(atomId, buyer);
        ATPTypes.SettlementDecision memory decision = _splitDecision("bad-coalition", 4_000);
        uint64 validUntil = uint64(block.timestamp + 1 days);
        bytes32 digest = _digest(
            atomId,
            IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER,
            decision,
            EVIDENCE_HASH,
            CONTEXT_HASH,
            validUntil
        );
        IArbitrationCaseManager.SignerSignature memory buyerSig = _signed(buyer, BUYER_KEY, digest);
        IArbitrationCaseManager.SignerSignature memory outsiderSig =
            _signed(outsider, OUTSIDER_KEY, digest);
        bytes32 traceBefore = manager.caseSummary(atomId).caseTraceRoot;

        vm.expectRevert(
            abi.encodeWithSelector(ArbitrationCaseManager.DuplicateSigner.selector, buyer)
        );
        core.consume(
            manager,
            atomId,
            IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER,
            decision,
            EVIDENCE_HASH,
            CONTEXT_HASH,
            validUntil,
            buyerSig,
            buyerSig,
            outsider
        );

        vm.expectRevert(ArbitrationCaseManager.InvalidCoalition.selector);
        core.consume(
            manager,
            atomId,
            IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER,
            decision,
            EVIDENCE_HASH,
            CONTEXT_HASH,
            validUntil,
            buyerSig,
            outsiderSig,
            outsider
        );
        assertEq(manager.caseSummary(atomId).caseTraceRoot, traceBefore);
    }

    function testExactExpiryAndZeroEvidenceOrContextRejectWithoutWrites() public {
        bytes32 atomId = _atom("expiry-and-hashes");
        _open(atomId, buyer);
        ATPTypes.SettlementDecision memory decision = _refundDecision("expiry");
        uint64 validUntil = uint64(block.timestamp + 1 days);
        (
            IArbitrationCaseManager.SignerSignature memory buyerSig,
            IArbitrationCaseManager.SignerSignature memory sellerSig
        ) = _signedPair(
            atomId,
            IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER,
            decision,
            EVIDENCE_HASH,
            CONTEXT_HASH,
            validUntil,
            buyer,
            BUYER_KEY,
            seller,
            SELLER_KEY
        );

        vm.warp(validUntil);
        vm.expectRevert(
            abi.encodeWithSelector(ArbitrationCaseManager.SignatureExpired.selector, validUntil)
        );
        core.consume(
            manager,
            atomId,
            IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER,
            decision,
            EVIDENCE_HASH,
            CONTEXT_HASH,
            validUntil,
            buyerSig,
            sellerSig,
            outsider
        );

        vm.warp(validUntil - 1);
        vm.expectRevert(ArbitrationCaseManager.InvalidHash.selector);
        core.consume(
            manager,
            atomId,
            IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER,
            decision,
            bytes32(0),
            CONTEXT_HASH,
            validUntil,
            buyerSig,
            sellerSig,
            outsider
        );
        vm.expectRevert(ArbitrationCaseManager.InvalidHash.selector);
        core.consume(
            manager,
            atomId,
            IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER,
            decision,
            EVIDENCE_HASH,
            bytes32(0),
            validUntil,
            buyerSig,
            sellerSig,
            outsider
        );
    }

    function testReplayChangingAtomRouteDecisionEvidenceOrContextFails() public {
        bytes32 atomA = _atom("replay-a");
        bytes32 atomB = _atom("replay-b");
        _open(atomA, buyer);
        _open(atomB, seller);
        ATPTypes.SettlementDecision memory decision = _splitDecision("signed", 4_500);
        uint64 validUntil = uint64(block.timestamp + 1 days);
        (
            IArbitrationCaseManager.SignerSignature memory buyerSig,
            IArbitrationCaseManager.SignerSignature memory sellerSig
        ) = _signedPair(
            atomA,
            IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER,
            decision,
            EVIDENCE_HASH,
            CONTEXT_HASH,
            validUntil,
            buyer,
            BUYER_KEY,
            seller,
            SELLER_KEY
        );

        vm.expectRevert();
        core.consume(
            manager,
            atomB,
            IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER,
            decision,
            EVIDENCE_HASH,
            CONTEXT_HASH,
            validUntil,
            buyerSig,
            sellerSig,
            outsider
        );
        vm.expectRevert();
        core.consume(
            manager,
            atomA,
            IArbitrationCaseManager.ConsensusRoute.SINERA_BUYER,
            decision,
            EVIDENCE_HASH,
            CONTEXT_HASH,
            validUntil,
            buyerSig,
            sellerSig,
            address(execution)
        );
        vm.expectRevert();
        core.consume(
            manager,
            atomA,
            IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER,
            _splitDecision("changed", 4_501),
            EVIDENCE_HASH,
            CONTEXT_HASH,
            validUntil,
            buyerSig,
            sellerSig,
            outsider
        );
        vm.expectRevert();
        core.consume(
            manager,
            atomA,
            IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER,
            decision,
            keccak256("changed-evidence"),
            CONTEXT_HASH,
            validUntil,
            buyerSig,
            sellerSig,
            outsider
        );
        vm.expectRevert();
        core.consume(
            manager,
            atomA,
            IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER,
            decision,
            EVIDENCE_HASH,
            keccak256("changed-context"),
            validUntil,
            buyerSig,
            sellerSig,
            outsider
        );
    }

    function testSignatureCannotReplayAcrossManagerDomainOrCaseGenesis() public {
        bytes32 atomId = _atom("manager-domain-replay");
        _open(atomId, buyer);
        ATPTypes.SettlementDecision memory decision = _refundDecision("manager-one");
        uint64 validUntil = uint64(block.timestamp + 1 days);
        (
            IArbitrationCaseManager.SignerSignature memory buyerSig,
            IArbitrationCaseManager.SignerSignature memory sellerSig
        ) = _signedPair(
            atomId,
            IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER,
            decision,
            EVIDENCE_HASH,
            CONTEXT_HASH,
            validUntil,
            buyer,
            BUYER_KEY,
            seller,
            SELLER_KEY
        );

        ArbitrationCaseManager secondManager = new ArbitrationCaseManager(
            address(core), address(approval), address(execution), address(caseOps), address(award)
        );
        ATPTypes.ResolutionPolicy memory secondPolicy = _policy();
        secondPolicy.authorityProfileHash = secondManager.authorityProfileHash();
        core.openCase(secondManager, atomId, CONFIG_ID, buyer, buyer, seller, secondPolicy);

        vm.expectRevert();
        core.consume(
            secondManager,
            atomId,
            IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER,
            decision,
            EVIDENCE_HASH,
            CONTEXT_HASH,
            validUntil,
            buyerSig,
            sellerSig,
            outsider
        );
        assertEq(
            uint8(secondManager.phaseOf(atomId)),
            uint8(IArbitrationCaseManager.CasePhase.NEGOTIATION)
        );
    }

    function testBuyerSellerRemainsUsableAcrossArbitrationAndFilingAttestation() public {
        bytes32 atomId = _atom("stage-independent");
        _open(atomId, buyer);
        ATPTypes.SettlementDecision memory decision = _splitDecision("long-lived", 5_500);
        IArbitrationCaseManager.CaseSummary memory opened = manager.caseSummary(atomId);
        // Derive from committed storage instead of block.timestamp because Foundry's vm.warp is a
        // test-only environment mutation that Solidity's optimizer is permitted to treat as absent.
        uint64 validUntil = opened.negotiationDeadline + 60 days;
        (
            IArbitrationCaseManager.SignerSignature memory sellerSig,
            IArbitrationCaseManager.SignerSignature memory buyerSig
        ) = _signedPair(
            atomId,
            IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER,
            decision,
            EVIDENCE_HASH,
            CONTEXT_HASH,
            validUntil,
            seller,
            SELLER_KEY,
            buyer,
            BUYER_KEY
        );
        vm.warp(opened.negotiationDeadline);
        manager.advanceCase(atomId);
        bytes32 filingHash = keccak256("late-filing");
        vm.prank(seller);
        manager.submitFilingNotice(atomId, filingHash);
        _attest(atomId, filingHash, keccak256("international-arbitration"));

        core.consume(
            manager,
            atomId,
            IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER,
            decision,
            EVIDENCE_HASH,
            CONTEXT_HASH,
            validUntil,
            sellerSig,
            buyerSig,
            address(execution)
        );
        _assertConsumed(
            atomId, IArbitrationCaseManager.DecisionSource.BUYER_SELLER, address(execution)
        );
    }

    function testERC1271RevocationFailsClosed() public {
        bytes32 atomId = _atom("1271-revocation");
        _open(atomId, seller);
        ATPTypes.SettlementDecision memory decision = _refundDecision("revoked");
        uint64 validUntil = uint64(block.timestamp + 1 days);
        (
            IArbitrationCaseManager.SignerSignature memory approvalSig,
            IArbitrationCaseManager.SignerSignature memory sellerSig
        ) = _signedPair(
            atomId,
            IArbitrationCaseManager.ConsensusRoute.SINERA_SELLER,
            decision,
            EVIDENCE_HASH,
            CONTEXT_HASH,
            validUntil,
            address(approval),
            APPROVAL_OWNER_KEY,
            seller,
            SELLER_KEY
        );
        approval.setEnabled(false);

        vm.expectRevert(
            abi.encodeWithSelector(
                ArbitrationCaseManager.InvalidSignature.selector, address(approval)
            )
        );
        core.consume(
            manager,
            atomId,
            IArbitrationCaseManager.ConsensusRoute.SINERA_SELLER,
            decision,
            EVIDENCE_HASH,
            CONTEXT_HASH,
            validUntil,
            approvalSig,
            sellerSig,
            address(execution)
        );
    }

    function testConsumedCaseIsAbsorbingAndSummaryStoresNormalizedPair() public {
        bytes32 atomId = _atom("absorbing");
        _open(atomId, seller);
        ATPTypes.SettlementDecision memory decision = _releaseDecision("absorbing");
        // Deliberately pass the higher-address signer first; storage is canonical.
        address firstActor = uint160(buyer) > uint160(seller) ? buyer : seller;
        address secondActor = firstActor == buyer ? seller : buyer;
        uint256 firstKey = firstActor == buyer ? BUYER_KEY : SELLER_KEY;
        uint256 secondKey = firstActor == buyer ? SELLER_KEY : BUYER_KEY;
        _consumeSigned(
            atomId,
            IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER,
            decision,
            outsider,
            firstActor,
            firstKey,
            secondActor,
            secondKey
        );

        IArbitrationCaseManager.CaseSummary memory summary = manager.caseSummary(atomId);
        assertLt(uint160(summary.firstSigner), uint160(summary.secondSigner));
        assertEq(summary.decisionHash, manager.hashDecision(decision));
        assertEq(summary.evidenceHash, EVIDENCE_HASH);
        assertEq(summary.contextHash, CONTEXT_HASH);
        bytes32 terminalTrace = summary.caseTraceRoot;

        vm.expectRevert(
            abi.encodeWithSelector(
                ArbitrationCaseManager.NoTransitionAvailable.selector,
                atomId,
                IArbitrationCaseManager.CasePhase.CONSUMED
            )
        );
        manager.advanceCase(atomId);
        vm.prank(buyer);
        vm.expectRevert(
            abi.encodeWithSelector(
                ArbitrationCaseManager.InvalidCasePhase.selector,
                atomId,
                IArbitrationCaseManager.CasePhase.CONSUMED
            )
        );
        manager.submitFilingNotice(atomId, keccak256("after-consumed"));
        assertEq(manager.caseSummary(atomId).caseTraceRoot, terminalTrace);
    }

    function testInvalidDisputeDecisionShapesReject() public {
        bytes32 atomId = _atom("bad-decision");
        _open(atomId, buyer);
        ATPTypes.SettlementDecision memory decision = _releaseDecision("bad-bps");
        decision.sellerShareBps = 9_999;
        uint64 validUntil = uint64(block.timestamp + 1 days);
        IArbitrationCaseManager.SignerSignature memory empty;

        vm.expectRevert(ArbitrationCaseManager.InvalidDecision.selector);
        core.consume(
            manager,
            atomId,
            IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER,
            decision,
            EVIDENCE_HASH,
            CONTEXT_HASH,
            validUntil,
            empty,
            empty,
            outsider
        );
    }

    function testAwardDigestMatchesIndependentCanonicalEncoding() public {
        bytes32 atomId = _atom("award-independent-digest");
        _open(atomId, buyer);
        AwardPackage memory package = _awardPackage(atomId);
        IArbitrationCaseManager.CaseSummary memory summary = manager.caseSummary(atomId);
        bytes32 structHash = keccak256(
            abi.encode(
                keccak256(
                    "DisputeAward(address atomCore,bytes32 atomId,bytes32 configId,uint64 caseNonce,bytes32 caseGenesisHash,bytes32 decisionHash,bytes32 authorityProfileHash,bytes32 authoritySetHash,bytes32 resolutionPolicyHash,bytes32 evidenceHash,bytes32 contextHash,uint64 validUntil)"
                ),
                address(core),
                atomId,
                CONFIG_ID,
                summary.caseNonce,
                summary.caseGenesisHash,
                manager.hashDecision(package.decision),
                summary.authorityProfileHash,
                summary.authoritySetHash,
                summary.resolutionPolicyHash,
                EVIDENCE_HASH,
                CONTEXT_HASH,
                package.validUntil
            )
        );
        bytes32 domain = keccak256(
            abi.encode(
                keccak256(
                    "EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"
                ),
                keccak256("ATP"),
                keccak256("2.4.0"),
                block.chainid,
                address(manager)
            )
        );
        assertEq(
            manager.hashAwardApproval(
                atomId,
                manager.hashDecision(package.decision),
                EVIDENCE_HASH,
                CONTEXT_HASH,
                package.validUntil
            ),
            keccak256(abi.encodePacked("\x19\x01", domain, structHash))
        );
        assertNotEq(
            manager.hashAwardApproval(
                atomId,
                manager.hashDecision(package.decision),
                EVIDENCE_HASH,
                CONTEXT_HASH,
                package.validUntil
            ),
            manager.hashConsensusApproval(
                atomId,
                IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER,
                manager.hashDecision(package.decision),
                EVIDENCE_HASH,
                CONTEXT_HASH,
                package.validUntil
            )
        );
    }

    function testAwardExactBoundaryAutoAdvancesWithoutFilingOrAttestation() public {
        bytes32 atomId = _atom("award-exact-boundary");
        _open(atomId, buyer);
        IArbitrationCaseManager.CaseSummary memory opened = manager.caseSummary(atomId);
        AwardPackage memory package = _awardPackage(atomId);
        vm.warp(opened.awardEligibleAt - 1);
        vm.expectRevert(
            abi.encodeWithSelector(
                ArbitrationCaseManager.AwardNotEligible.selector, opened.awardEligibleAt
            )
        );
        _consumeAward(atomId, package);
        assertEq(manager.caseSummary(atomId).caseTraceRoot, opened.caseTraceRoot);
        vm.warp(opened.awardEligibleAt);
        assertEq(
            uint8(_consumeAward(atomId, package)),
            uint8(IArbitrationCaseManager.DecisionSource.ARBITRATION_AWARD)
        );
        IArbitrationCaseManager.CaseSummary memory consumed = manager.caseSummary(atomId);
        _assertConsumed(atomId, IArbitrationCaseManager.DecisionSource.ARBITRATION_AWARD, outsider);
        assertEq(consumed.awardEligibleAt, opened.awardEligibleAt);
        assertEq(consumed.buyerFilingHash, bytes32(0));
        assertEq(consumed.sellerFilingHash, bytes32(0));
        assertEq(consumed.proceedingHash, bytes32(0));
        assertEq(consumed.firstSigner, address(0));
        assertEq(consumed.secondSigner, address(0));
        assertEq(consumed.awardAuthority, address(award));
        assertEq(consumed.awardCommitteeHash, award.committeeHash());
        assertEq(consumed.awardProofHash, keccak256(package.proof));
        assertEq(consumed.traceSequence, 3);
        bytes32 phasePayload = keccak256(
            abi.encode(
                manager.CASE_PHASE_TRACE_TYPEHASH(),
                uint8(IArbitrationCaseManager.CasePhase.NEGOTIATION),
                uint8(IArbitrationCaseManager.CasePhase.ARBITRATION),
                opened.awardEligibleAt
            )
        );
        bytes32 phaseTrace = keccak256(
            abi.encode(
                manager.CASE_TRACE_STEP_TYPEHASH(),
                opened.caseTraceRoot,
                uint64(2),
                uint8(IArbitrationCaseManager.CaseTraceKind.NEGOTIATION_EXPIRED),
                phasePayload
            )
        );
        bytes32 awardPayload = keccak256(
            abi.encode(
                manager.AWARD_CONSUMED_TRACE_TYPEHASH(),
                uint8(IArbitrationCaseManager.DecisionSource.ARBITRATION_AWARD),
                manager.hashDecision(package.decision),
                EVIDENCE_HASH,
                CONTEXT_HASH,
                address(award),
                keccak256(package.proof),
                outsider,
                opened.awardEligibleAt
            )
        );
        assertEq(
            consumed.caseTraceRoot,
            keccak256(
                abi.encode(
                    manager.CASE_TRACE_STEP_TYPEHASH(),
                    phaseTrace,
                    uint64(3),
                    uint8(IArbitrationCaseManager.CaseTraceKind.AWARD_CONSUMED),
                    awardPayload
                )
            )
        );
    }

    function testAwardAfterExplicitAdvanceDoesNotRequireAProceeding() public {
        bytes32 atomId = _enterArbitration("award-no-proceeding");
        IArbitrationCaseManager.CaseSummary memory opened = manager.caseSummary(atomId);
        AwardPackage memory package = _awardPackage(atomId);
        vm.warp(opened.awardEligibleAt);
        _consumeAward(atomId, package);
        assertEq(manager.caseSummary(atomId).traceSequence, 3);
        _assertConsumed(atomId, IArbitrationCaseManager.DecisionSource.ARBITRATION_AWARD, outsider);
    }

    function testMixedRoutesCloseExactlyAtTnEvenWithoutAdvance() public {
        _assertMixedCutoff(IArbitrationCaseManager.ConsensusRoute.SINERA_BUYER, false);
        _assertMixedCutoff(IArbitrationCaseManager.ConsensusRoute.SINERA_SELLER, false);
        _assertMixedCutoff(IArbitrationCaseManager.ConsensusRoute.SINERA_BUYER, true);
        _assertMixedCutoff(IArbitrationCaseManager.ConsensusRoute.SINERA_SELLER, true);
    }

    function testMixedConsensusCanFinalizeOneSecondBeforeTn() public {
        bytes32 atomId = _atom("last-negotiation-second");
        _open(atomId, buyer);
        vm.warp(manager.caseSummary(atomId).negotiationDeadline - 1);
        _consumeSigned(
            atomId,
            IArbitrationCaseManager.ConsensusRoute.SINERA_BUYER,
            _refundDecision("last-second"),
            address(execution),
            address(approval),
            APPROVAL_OWNER_KEY,
            buyer,
            BUYER_KEY
        );
        _assertConsumed(
            atomId, IArbitrationCaseManager.DecisionSource.SINERA_BUYER, address(execution)
        );
    }

    function testAwardRequiresCoreAndNonzeroRelay() public {
        bytes32 atomId = _atom("award-caller");
        _open(atomId, buyer);
        AwardPackage memory package = _awardPackage(atomId);
        vm.warp(manager.caseSummary(atomId).awardEligibleAt);
        vm.expectRevert(
            abi.encodeWithSelector(
                ArbitrationCaseManager.UnauthorizedAtomCore.selector, address(this)
            )
        );
        manager.consumeAwardDecision(
            atomId,
            package.decision,
            package.evidenceHash,
            package.contextHash,
            package.validUntil,
            package.proof,
            outsider
        );
        vm.expectRevert(
            abi.encodeWithSelector(
                ArbitrationCaseManager.UnauthorizedSubmitter.selector, address(0)
            )
        );
        core.consumeAward(
            manager,
            atomId,
            package.decision,
            package.evidenceHash,
            package.contextHash,
            package.validUntil,
            package.proof,
            address(0),
            false
        );
    }

    function testAwardFailureLeavesPhaseAndTraceUnchangedAndCanRetry() public {
        bytes32 atomId = _atom("award-atomic-rollback");
        _open(atomId, buyer);
        AwardPackage memory package = _awardPackage(atomId);
        IArbitrationCaseManager.CaseSummary memory opened = manager.caseSummary(atomId);
        vm.warp(opened.awardEligibleAt);
        vm.expectRevert(ArbitrationCoreHarness.SettlementFailed.selector);
        core.consumeAward(
            manager,
            atomId,
            package.decision,
            package.evidenceHash,
            package.contextHash,
            package.validUntil,
            package.proof,
            outsider,
            true
        );
        IArbitrationCaseManager.CaseSummary memory afterFailure = manager.caseSummary(atomId);
        assertEq(uint8(afterFailure.phase), uint8(opened.phase));
        assertEq(afterFailure.caseTraceRoot, opened.caseTraceRoot);
        assertEq(afterFailure.awardProofHash, bytes32(0));
        assertEq(afterFailure.decisionHash, bytes32(0));
        assertEq(uint8(afterFailure.source), uint8(IArbitrationCaseManager.DecisionSource.NONE));
        _consumeAward(atomId, package);
        _assertConsumed(atomId, IArbitrationCaseManager.DecisionSource.ARBITRATION_AWARD, outsider);
    }

    function testAwardRejectsMalformedDuplicateAndUnauthorizedSigners() public {
        bytes32 atomId = _atom("award-invalid-proof");
        _open(atomId, buyer);
        AwardPackage memory package = _awardPackage(atomId);
        vm.warp(manager.caseSummary(atomId).awardEligibleAt);
        bytes32 beforeTrace = manager.caseSummary(atomId).caseTraceRoot;
        bytes32 digest = manager.hashAwardApproval(
            atomId,
            manager.hashDecision(package.decision),
            EVIDENCE_HASH,
            CONTEXT_HASH,
            package.validUntil
        );
        IArbitrationCaseManager.SignerSignature memory first =
            _signed(vm.addr(ARBITRATOR_ONE_KEY), ARBITRATOR_ONE_KEY, digest);
        package.proof = abi.encode(first, first);
        vm.expectRevert(
            abi.encodeWithSelector(ArbitrationCaseManager.InvalidSignature.selector, address(award))
        );
        _consumeAward(atomId, package);
        package.proof = abi.encode(first, _signed(outsider, OUTSIDER_KEY, digest));
        vm.expectRevert(
            abi.encodeWithSelector(ArbitrationCaseManager.InvalidSignature.selector, address(award))
        );
        _consumeAward(atomId, package);
        package.proof = hex"01";
        vm.expectRevert(
            abi.encodeWithSelector(ArbitrationCaseManager.InvalidSignature.selector, address(award))
        );
        _consumeAward(atomId, package);
        assertEq(manager.caseSummary(atomId).caseTraceRoot, beforeTrace);
    }

    function testAwardBindsEveryEconomicBucketIdentifierAndContext() public {
        bytes32 atomId = _atom("award-tamper");
        _open(atomId, buyer);
        vm.warp(manager.caseSummary(atomId).awardEligibleAt);
        for (uint256 mutation; mutation < 9; ++mutation) {
            AwardPackage memory package = _awardPackage(atomId);
            if (mutation == 0) package.decision.sellerShareBps += 1;
            if (mutation == 1) package.decision.entitledToBuyer += 1;
            if (mutation == 2) package.decision.consumedForBuyer += 1;
            if (mutation == 3) package.decision.unlockedToSeller += 1;
            if (mutation == 4) package.decision.burned += 1;
            if (mutation == 5) package.decision.resolutionId = keccak256("changed-award-id");
            if (mutation == 6) package.evidenceHash = keccak256("changed-award-evidence");
            if (mutation == 7) package.contextHash = keccak256("changed-award-context");
            if (mutation == 8) package.validUntil += 1;
            vm.expectRevert(
                abi.encodeWithSelector(
                    ArbitrationCaseManager.InvalidSignature.selector, address(award)
                )
            );
            _consumeAward(atomId, package);
        }
    }

    function testAwardRejectsZeroEvidenceContextInvalidShapeAndExactExpiry() public {
        bytes32 atomId = _atom("award-validation");
        _open(atomId, buyer);
        AwardPackage memory package = _awardPackage(atomId);
        vm.warp(manager.caseSummary(atomId).awardEligibleAt);
        package.evidenceHash = bytes32(0);
        vm.expectRevert(ArbitrationCaseManager.InvalidHash.selector);
        _consumeAward(atomId, package);
        package.evidenceHash = EVIDENCE_HASH;
        package.contextHash = bytes32(0);
        vm.expectRevert(ArbitrationCaseManager.InvalidHash.selector);
        _consumeAward(atomId, package);
        package.contextHash = CONTEXT_HASH;
        package.decision.sellerShareBps = 0;
        vm.expectRevert(ArbitrationCaseManager.InvalidDecision.selector);
        _consumeAward(atomId, package);
        package = _awardPackage(atomId);
        vm.warp(package.validUntil);
        vm.expectRevert(
            abi.encodeWithSelector(
                ArbitrationCaseManager.SignatureExpired.selector, package.validUntil
            )
        );
        _consumeAward(atomId, package);
    }

    function testAwardCannotReplayAcrossAtomManagerOrChain() public {
        bytes32 atomId = _atom("award-replay");
        bytes32 otherAtom = _atom("award-replay-other");
        _open(atomId, buyer);
        _open(otherAtom, seller);
        AwardPackage memory package = _awardPackage(atomId);
        ArbitrationCaseManager other = new ArbitrationCaseManager(
            address(core), address(approval), address(execution), address(caseOps), address(award)
        );
        ATPTypes.ResolutionPolicy memory policy = _policy();
        core.openCase(other, atomId, CONFIG_ID, buyer, buyer, seller, policy);
        vm.warp(manager.caseSummary(atomId).awardEligibleAt);
        vm.expectRevert(
            abi.encodeWithSelector(ArbitrationCaseManager.InvalidSignature.selector, address(award))
        );
        _consumeAward(otherAtom, package);
        vm.expectRevert(
            abi.encodeWithSelector(ArbitrationCaseManager.InvalidSignature.selector, address(award))
        );
        core.consumeAward(
            other,
            atomId,
            package.decision,
            EVIDENCE_HASH,
            CONTEXT_HASH,
            package.validUntil,
            package.proof,
            outsider,
            false
        );
        // Read through a cheatcode so via-IR cannot rematerialize CHAINID after vm.chainId.
        // On a real chain CHAINID is transaction-constant; the test deliberately changes it.
        uint256 chainId = vm.getChainId();
        vm.chainId(chainId + 1);
        vm.expectRevert(
            abi.encodeWithSelector(ArbitrationCaseManager.InvalidSignature.selector, address(award))
        );
        _consumeAward(atomId, package);
        vm.chainId(chainId);
        _consumeAward(atomId, package);
    }

    function testFirstFinalizationWinsBetweenBuyerSellerAndAward() public {
        bytes32 mutualFirst = _atom("mutual-before-award");
        bytes32 awardFirst = _atom("award-before-mutual");
        _open(mutualFirst, buyer);
        _open(awardFirst, seller);
        AwardPackage memory mutualPackage = _awardPackage(mutualFirst);
        AwardPackage memory awardPackage = _awardPackage(awardFirst);
        vm.warp(manager.caseSummary(mutualFirst).awardEligibleAt);
        _consumeSigned(
            mutualFirst,
            IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER,
            _refundDecision("mutual-wins"),
            outsider,
            buyer,
            BUYER_KEY,
            seller,
            SELLER_KEY
        );
        vm.expectRevert(
            abi.encodeWithSelector(
                ArbitrationCaseManager.InvalidCasePhase.selector,
                mutualFirst,
                IArbitrationCaseManager.CasePhase.CONSUMED
            )
        );
        _consumeAward(mutualFirst, mutualPackage);
        _consumeAward(awardFirst, awardPackage);
        vm.expectRevert(
            abi.encodeWithSelector(
                ArbitrationCaseManager.InvalidCasePhase.selector,
                awardFirst,
                IArbitrationCaseManager.CasePhase.CONSUMED
            )
        );
        _consumeAward(awardFirst, awardPackage);
        uint64 validUntil = manager.caseSummary(awardFirst).awardEligibleAt + 1 days;
        IArbitrationCaseManager.SignerSignature memory empty;
        vm.expectRevert(
            abi.encodeWithSelector(
                ArbitrationCaseManager.InvalidCasePhase.selector,
                awardFirst,
                IArbitrationCaseManager.CasePhase.CONSUMED
            )
        );
        core.consume(
            manager,
            awardFirst,
            IArbitrationCaseManager.ConsensusRoute.BUYER_SELLER,
            awardPackage.decision,
            EVIDENCE_HASH,
            CONTEXT_HASH,
            validUntil,
            empty,
            empty,
            outsider
        );
    }

    function testRootsCannotBeAwardAuthorityOrCommitteeMembers() public {
        ATPTypes.ResolutionPolicy memory policy = _policy();
        vm.expectRevert(ArbitrationCaseManager.InvalidAuthoritySet.selector);
        core.openCase(
            manager, _atom("root-authority"), CONFIG_ID, buyer, buyer, address(award), policy
        );
        for (uint256 i; i < 3; ++i) {
            address member = award.memberAt(i);
            vm.expectRevert(ArbitrationCaseManager.InvalidAuthoritySet.selector);
            core.openCase(manager, _atom("root-member"), CONFIG_ID, buyer, buyer, member, policy);
            vm.expectRevert(ArbitrationCaseManager.InvalidAuthoritySet.selector);
            core.openCase(manager, _atom("root-member"), CONFIG_ID, seller, member, seller, policy);
        }
    }

    function testConstructorRejectsInvalidCommitteeReadback() public {
        vm.mockCall(address(award), abi.encodeCall(award.threshold, ()), abi.encode(uint256(1)));
        vm.expectRevert(ArbitrationCaseManager.InvalidAwardCommittee.selector);
        new ArbitrationCaseManager(
            address(core), address(approval), address(execution), address(caseOps), address(award)
        );
        vm.clearMockedCalls();
        vm.mockCall(address(award), abi.encodeCall(award.memberCount, ()), abi.encode(uint256(4)));
        vm.expectRevert(ArbitrationCaseManager.InvalidAwardCommittee.selector);
        new ArbitrationCaseManager(
            address(core), address(approval), address(execution), address(caseOps), address(award)
        );
        vm.clearMockedCalls();
        vm.mockCall(
            address(award), abi.encodeCall(award.memberAt, (uint256(0))), abi.encode(address(0))
        );
        vm.expectRevert(ArbitrationCaseManager.InvalidAwardCommittee.selector);
        new ArbitrationCaseManager(
            address(core), address(approval), address(execution), address(caseOps), address(award)
        );
        vm.clearMockedCalls();
        vm.mockCall(
            address(award),
            abi.encodeCall(award.committeeHash, ()),
            abi.encode(keccak256("wrong-committee"))
        );
        vm.expectRevert(ArbitrationCaseManager.InvalidAwardCommittee.selector);
        new ArbitrationCaseManager(
            address(core), address(approval), address(execution), address(caseOps), address(award)
        );
    }

    function _awardPackage(bytes32 atomId) internal view returns (AwardPackage memory package) {
        package.decision = _splitDecision("signed-independent-award", 4_321);
        package.evidenceHash = EVIDENCE_HASH;
        package.contextHash = CONTEXT_HASH;
        package.validUntil = manager.caseSummary(atomId).awardEligibleAt + 2 days;
        bytes32 digest = manager.hashAwardApproval(
            atomId,
            manager.hashDecision(package.decision),
            package.evidenceHash,
            package.contextHash,
            package.validUntil
        );
        package.proof = abi.encode(
            _signed(vm.addr(ARBITRATOR_ONE_KEY), ARBITRATOR_ONE_KEY, digest),
            _signed(vm.addr(ARBITRATOR_TWO_KEY), ARBITRATOR_TWO_KEY, digest)
        );
    }

    function _consumeAward(bytes32 atomId, AwardPackage memory package)
        internal
        returns (IArbitrationCaseManager.DecisionSource)
    {
        return core.consumeAward(
            manager,
            atomId,
            package.decision,
            package.evidenceHash,
            package.contextHash,
            package.validUntil,
            package.proof,
            outsider,
            false
        );
    }

    function _assertMixedCutoff(IArbitrationCaseManager.ConsensusRoute route, bool advance)
        internal
    {
        bytes32 atomId = keccak256(abi.encode("mixed-cutoff", route, advance));
        _open(atomId, buyer);
        uint64 deadline = manager.caseSummary(atomId).negotiationDeadline;
        ATPTypes.SettlementDecision memory decision = _refundDecision("mixed-cutoff");
        bool buyerRoute = route == IArbitrationCaseManager.ConsensusRoute.SINERA_BUYER;
        (
            IArbitrationCaseManager.SignerSignature memory first,
            IArbitrationCaseManager.SignerSignature memory second
        ) = _signedPair(
            atomId,
            route,
            decision,
            EVIDENCE_HASH,
            CONTEXT_HASH,
            deadline + 2 days,
            address(approval),
            APPROVAL_OWNER_KEY,
            buyerRoute ? buyer : seller,
            buyerRoute ? BUYER_KEY : SELLER_KEY
        );
        vm.warp(deadline);
        if (advance) manager.advanceCase(atomId);
        bytes32 beforeTrace = manager.caseSummary(atomId).caseTraceRoot;
        vm.expectRevert(
            abi.encodeWithSelector(
                ArbitrationCaseManager.ConsensusRouteClosed.selector, route, deadline
            )
        );
        core.consume(
            manager,
            atomId,
            route,
            decision,
            EVIDENCE_HASH,
            CONTEXT_HASH,
            deadline + 2 days,
            first,
            second,
            address(execution)
        );
        assertEq(manager.caseSummary(atomId).caseTraceRoot, beforeTrace);
    }

    function _open(bytes32 atomId, address openedBy) internal {
        core.openCase(manager, atomId, CONFIG_ID, openedBy, buyer, seller, _policy());
    }

    function _enterArbitration(string memory label) internal returns (bytes32 atomId) {
        atomId = _atom(label);
        _open(atomId, buyer);
        vm.warp(manager.caseSummary(atomId).negotiationDeadline);
        manager.advanceCase(atomId);
    }

    function _attest(bytes32 atomId, bytes32 filingHash, bytes32 proceedingHash) internal {
        caseOps.forward(
            address(manager),
            abi.encodeCall(manager.attestFiling, (atomId, filingHash, proceedingHash))
        );
    }

    function _consumeSigned(
        bytes32 atomId,
        IArbitrationCaseManager.ConsensusRoute route,
        ATPTypes.SettlementDecision memory decision,
        address submitter,
        address firstSigner,
        uint256 firstKey,
        address secondSigner,
        uint256 secondKey
    ) internal {
        uint64 validUntil = uint64(block.timestamp + 1 days);
        (
            IArbitrationCaseManager.SignerSignature memory first,
            IArbitrationCaseManager.SignerSignature memory second
        ) = _signedPair(
            atomId,
            route,
            decision,
            EVIDENCE_HASH,
            CONTEXT_HASH,
            validUntil,
            firstSigner,
            firstKey,
            secondSigner,
            secondKey
        );
        core.consume(
            manager,
            atomId,
            route,
            decision,
            EVIDENCE_HASH,
            CONTEXT_HASH,
            validUntil,
            first,
            second,
            submitter
        );
    }

    function _signedPair(
        bytes32 atomId,
        IArbitrationCaseManager.ConsensusRoute route,
        ATPTypes.SettlementDecision memory decision,
        bytes32 evidenceHash,
        bytes32 contextHash,
        uint64 validUntil,
        address firstSigner,
        uint256 firstKey,
        address secondSigner,
        uint256 secondKey
    )
        internal
        view
        returns (
            IArbitrationCaseManager.SignerSignature memory first,
            IArbitrationCaseManager.SignerSignature memory second
        )
    {
        bytes32 digest = _digest(atomId, route, decision, evidenceHash, contextHash, validUntil);
        first = _signed(firstSigner, firstKey, digest);
        second = _signed(secondSigner, secondKey, digest);
    }

    function _digest(
        bytes32 atomId,
        IArbitrationCaseManager.ConsensusRoute route,
        ATPTypes.SettlementDecision memory decision,
        bytes32 evidenceHash,
        bytes32 contextHash,
        uint64 validUntil
    ) internal view returns (bytes32) {
        return manager.hashConsensusApproval(
            atomId, route, manager.hashDecision(decision), evidenceHash, contextHash, validUntil
        );
    }

    function _signed(address signer, uint256 key, bytes32 digest)
        internal
        view
        returns (IArbitrationCaseManager.SignerSignature memory signerSignature)
    {
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(key, digest);
        signerSignature = IArbitrationCaseManager.SignerSignature({
            signer: signer, signature: abi.encodePacked(r, s, v)
        });
    }

    function _assertConsumed(
        bytes32 atomId,
        IArbitrationCaseManager.DecisionSource expectedSource,
        address expectedSubmitter
    ) internal view {
        IArbitrationCaseManager.CaseSummary memory summary = manager.caseSummary(atomId);
        assertEq(uint8(summary.phase), uint8(IArbitrationCaseManager.CasePhase.CONSUMED));
        assertEq(uint8(summary.source), uint8(expectedSource));
        assertEq(summary.submitter, expectedSubmitter);
        assertEq(summary.consumedAt, uint64(block.timestamp));
    }

    function _policy() internal view returns (ATPTypes.ResolutionPolicy memory policy) {
        policy.openingMode = ATPTypes.DisputeOpeningMode.EITHER_ROOT;
        policy.authorityProfileHash = manager.authorityProfileHash();
        policy.arbitrationAgreementHash = AGREEMENT_HASH;
        policy.negotiationWindow = NEGOTIATION_WINDOW;
    }

    function _authoritySetHash() internal view returns (bytes32) {
        return keccak256(
            abi.encode(
                manager.AUTHORITY_SET_TYPEHASH(),
                buyer,
                seller,
                address(approval),
                address(execution),
                address(caseOps),
                address(award),
                award.committeeHash()
            )
        );
    }

    function _releaseDecision(string memory label)
        internal
        pure
        returns (ATPTypes.SettlementDecision memory decision)
    {
        decision.outcome = ATPTypes.TerminalOutcome.RELEASE;
        decision.sellerShareBps = 10_000;
        decision.entitledToBuyer = 10;
        decision.resolutionId = keccak256(bytes(label));
    }

    function _refundDecision(string memory label)
        internal
        pure
        returns (ATPTypes.SettlementDecision memory decision)
    {
        decision.outcome = ATPTypes.TerminalOutcome.REFUND;
        decision.unlockedToSeller = 10;
        decision.resolutionId = keccak256(bytes(label));
    }

    function _splitDecision(string memory label, uint16 sellerShareBps)
        internal
        pure
        returns (ATPTypes.SettlementDecision memory decision)
    {
        decision.outcome = ATPTypes.TerminalOutcome.SPLIT;
        decision.sellerShareBps = sellerShareBps;
        decision.entitledToBuyer = 4;
        decision.unlockedToSeller = 6;
        decision.resolutionId = keccak256(bytes(label));
    }

    function _atom(string memory label) internal pure returns (bytes32) {
        return keccak256(bytes(label));
    }
}
