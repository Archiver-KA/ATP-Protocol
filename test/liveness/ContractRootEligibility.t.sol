// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { IERC1271 } from "openzeppelin-contracts/interfaces/IERC1271.sol";
import { IERC20 } from "openzeppelin-contracts/token/ERC20/IERC20.sol";
import { AtomCore } from "../../src/core/AtomCore.sol";
import { DelegationManager } from "../../src/delegation/DelegationManager.sol";
import { ATPConstants } from "../../src/libraries/ATPConstants.sol";
import { ATPHashing } from "../../src/libraries/ATPHashing.sol";
import { ArbitrationCaseManager } from "../../src/resolution/ArbitrationCaseManager.sol";
import { ATPTypes } from "../../src/types/ATPTypes.sol";
import { SettlementCoreIntegrationTest } from "../settlement/SettlementCoreIntegration.t.sol";

/// @dev Execution-capable wallet with no fallback and no ERC-1271 implementation.
contract ExecutionOnlyRootWallet {
    address private immutable _owner = msg.sender;

    function execute(address target, bytes calldata payload)
        external
        returns (bytes memory result)
    {
        require(msg.sender == _owner, "owner only");
        bool success;
        (success, result) = target.call(payload);
        if (!success) {
            assembly ("memory-safe") {
                revert(add(result, 0x20), mload(result))
            }
        }
    }
}

/// @dev Approves exact digests only when the immediate caller is the configured ACM.
contract EligibilityContextRootWallet is ExecutionOnlyRootWallet, IERC1271 {
    address private immutable _proofOwner = msg.sender;
    address private immutable _expectedCaller;
    mapping(bytes32 digest => bytes32 signatureHash) private _approved;

    constructor(address expectedCaller) {
        _expectedCaller = expectedCaller;
    }

    function approveDigest(bytes32 digest, bytes calldata signature) external {
        require(msg.sender == _proofOwner, "owner only");
        _approved[digest] = keccak256(signature);
    }

    function isValidSignature(bytes32 digest, bytes calldata signature)
        external
        view
        override
        returns (bytes4)
    {
        return msg.sender == _expectedCaller && _approved[digest] == keccak256(signature)
            ? IERC1271.isValidSignature.selector
            : bytes4(0xffffffff);
    }
}

/// @notice FL-01 A regression: contract-root proof precedes escrow and delegated spend.
contract ContractRootEligibilityTest is SettlementCoreIntegrationTest {
    uint256 private constant AMOUNT = 10_000;
    bytes private constant BUYER_PROOF = hex"b001";
    bytes private constant SELLER_PROOF = hex"5e11";

    struct Creation {
        ATPTypes.AtomIntent intent;
        ATPTypes.TimePolicy timePolicy;
        ATPTypes.AssetPolicy assetPolicy;
        ATPTypes.ResolutionPolicy resolutionPolicy;
    }

    function testExecutionOnlyContractRootsRejectedBeforeEscrow() public {
        ExecutionOnlyRootWallet buyerWallet = new ExecutionOnlyRootWallet();
        ExecutionOnlyRootWallet sellerWallet = new ExecutionOnlyRootWallet();
        Creation memory c = _creation(address(buyerWallet), address(sellerWallet), true);
        _fund(buyerWallet);
        bytes memory payload = _payload(c, BUYER_PROOF, SELLER_PROOF);
        vm.expectRevert(
            abi.encodeWithSelector(
                ArbitrationCaseManager.InvalidRootEligibilityProof.selector, address(buyerWallet)
            )
        );
        buyerWallet.execute(address(core), payload);
        _assertNoEscrow(c.intent);
        assertEq(sin.balanceOf(address(buyerWallet)), AMOUNT);
    }

    function testContractSellerProofRequiredBeforeDeferredAcceptance() public {
        ExecutionOnlyRootWallet sellerWallet = new ExecutionOnlyRootWallet();
        Creation memory c = _creation(BUYER, address(sellerWallet), true);
        vm.prank(BUYER);
        vm.expectRevert(
            abi.encodeWithSelector(
                ArbitrationCaseManager.InvalidRootEligibilityProof.selector, address(sellerWallet)
            )
        );
        core.createAndEscrow(
            c.intent,
            c.timePolicy,
            c.assetPolicy,
            c.resolutionPolicy,
            bytes(""),
            bytes(""),
            bytes(""),
            SELLER_PROOF
        );
        _assertNoEscrow(c.intent);
    }

    /// @dev Documents the current FL-01 residual: no runtime code exists at admission.
    function testCounterfactualSellerAdmissionRemainsOutsideRuntimeProofGuarantee() public {
        bytes32 salt = keccak256("future-execution-only-seller");
        address futureSeller = address(
            uint160(
                uint256(
                    keccak256(
                        abi.encodePacked(
                            bytes1(0xff),
                            address(this),
                            salt,
                            keccak256(type(ExecutionOnlyRootWallet).creationCode)
                        )
                    )
                )
            )
        );
        assertEq(futureSeller.code.length, 0);
        Creation memory c = _creation(BUYER, futureSeller, true);
        vm.prank(BUYER);
        bytes32 atomId = core.createAndEscrow(
            c.intent,
            c.timePolicy,
            c.assetPolicy,
            c.resolutionPolicy,
            bytes(""),
            bytes(""),
            bytes(""),
            bytes("")
        );
        assertEq(vault.escrowOf(atomId).amount, AMOUNT);
        ExecutionOnlyRootWallet sellerWallet = new ExecutionOnlyRootWallet{ salt: salt }();
        assertEq(address(sellerWallet), futureSeller);
        sellerWallet.execute(address(core), abi.encodeCall(AtomCore.acceptOriginal, (atomId)));
        (ATPTypes.AtomState state,,,) = core.atomStatus(atomId);
        assertEq(uint8(state), uint8(ATPTypes.AtomState.ACTIVE));
        vm.expectRevert(
            abi.encodeWithSelector(
                ArbitrationCaseManager.InvalidRootEligibilityProof.selector, futureSeller
            )
        );
        arbitration.validateRootEligibility(c.intent, bytes(""), bytes(""));
    }

    function testDisabledExecutionOnlyRootsRemainEligibleAndCanCancel() public {
        ExecutionOnlyRootWallet buyerWallet = new ExecutionOnlyRootWallet();
        ExecutionOnlyRootWallet sellerWallet = new ExecutionOnlyRootWallet();
        Creation memory c = _creation(address(buyerWallet), address(sellerWallet), false);
        _fund(buyerWallet);
        bytes32 atomId = abi.decode(
            buyerWallet.execute(address(core), _payload(c, bytes(""), bytes(""))), (bytes32)
        );
        buyerWallet.execute(address(core), abi.encodeCall(AtomCore.cancelPending, (atomId)));
        (ATPTypes.AtomState state, ATPTypes.TerminalOutcome outcome,,) = core.atomStatus(atomId);
        assertEq(uint8(state), uint8(ATPTypes.AtomState.FINALIZED));
        assertEq(uint8(outcome), uint8(ATPTypes.TerminalOutcome.CANCELLED));
        assertEq(sin.balanceOf(address(buyerWallet)), AMOUNT);
        assertEq(vault.totalAccounted(address(sin)), 0);
    }

    function testValidProofUsesAcmContextAndDoesNotReplaceSellerAcceptance() public {
        EligibilityContextRootWallet buyerWallet =
            new EligibilityContextRootWallet(address(arbitration));
        EligibilityContextRootWallet sellerWallet =
            new EligibilityContextRootWallet(address(arbitration));
        Creation memory c = _creation(address(buyerWallet), address(sellerWallet), true);
        _fund(buyerWallet);
        bytes32 digest = arbitration.hashRootEligibility(c.intent);
        buyerWallet.approveDigest(digest, BUYER_PROOF);
        sellerWallet.approveDigest(digest, SELLER_PROOF);
        // This would fail if admission checked from Validator or another caller.
        assertEq(buyerWallet.isValidSignature(digest, BUYER_PROOF), bytes4(0xffffffff));
        arbitration.validateRootEligibility(c.intent, BUYER_PROOF, SELLER_PROOF);
        bytes32 atomId = abi.decode(
            buyerWallet.execute(address(core), _payload(c, BUYER_PROOF, SELLER_PROOF)), (bytes32)
        );
        (ATPTypes.AtomState state,,,) = core.atomStatus(atomId);
        assertEq(uint8(state), uint8(ATPTypes.AtomState.PENDING_ACCEPTANCE));
        sellerWallet.execute(address(core), abi.encodeCall(AtomCore.acceptOriginal, (atomId)));
        (state,,,) = core.atomStatus(atomId);
        assertEq(uint8(state), uint8(ATPTypes.AtomState.ACTIVE));
        buyerWallet.execute(address(core), abi.encodeCall(AtomCore.confirmCompletion, (atomId)));
        (state,,,) = core.atomStatus(atomId);
        assertEq(uint8(state), uint8(ATPTypes.AtomState.FINALIZED));
    }

    function testProofBindsIntentRootsConfigSaltDeadlineChainCoreAndManager() public {
        EligibilityContextRootWallet buyerWallet =
            new EligibilityContextRootWallet(address(arbitration));
        Creation memory c = _creation(address(buyerWallet), SELLER, true);
        bytes32 digest = arbitration.hashRootEligibility(c.intent);
        buyerWallet.approveDigest(digest, BUYER_PROOF);
        arbitration.validateRootEligibility(c.intent, BUYER_PROOF, bytes(""));
        // Each mutation changes the committed proof while keeping every other field fixed.
        bytes32 originalObject = c.intent.objectRef;
        c.intent.objectRef = keccak256("different-object");
        _expectRejectedProof(c.intent, address(buyerWallet));
        c.intent.objectRef = originalObject;
        c.intent.configId = keccak256("different-config");
        _expectRejectedProof(c.intent, address(buyerWallet));
        c.intent.configId = configId;
        c.intent.rootSeller = address(0x1234);
        _expectRejectedProof(c.intent, address(buyerWallet));
        c.intent.rootSeller = SELLER;
        c.intent.intentSalt += 1;
        _expectRejectedProof(c.intent, address(buyerWallet));
        c.intent.intentSalt -= 1;
        c.intent.intentDeadline += 1;
        _expectRejectedProof(c.intent, address(buyerWallet));
        c.intent.intentDeadline -= 1;

        uint256 originalChain = block.chainid;
        vm.chainId(originalChain + 1);
        _expectRejectedProof(c.intent, address(buyerWallet));
        vm.chainId(originalChain);
        ArbitrationCaseManager anotherManager = new ArbitrationCaseManager(
            address(core),
            address(approvalAuthority),
            address(executionAuthority),
            address(caseAuthority),
            arbitration.awardAuthority()
        );
        assertNotEq(anotherManager.hashRootEligibility(c.intent), digest);
        vm.expectRevert(
            abi.encodeWithSelector(
                ArbitrationCaseManager.InvalidRootEligibilityProof.selector, address(buyerWallet)
            )
        );
        anotherManager.validateRootEligibility(c.intent, BUYER_PROOF, bytes(""));
        ArbitrationCaseManager otherCoreManager = new ArbitrationCaseManager(
            address(new ExecutionOnlyRootWallet()),
            address(approvalAuthority),
            address(executionAuthority),
            address(caseAuthority),
            arbitration.awardAuthority()
        );
        assertNotEq(otherCoreManager.hashRootEligibility(c.intent), digest);

        vm.warp(c.intent.intentDeadline);
        vm.expectRevert(
            abi.encodeWithSelector(
                ArbitrationCaseManager.SignatureExpired.selector, c.intent.intentDeadline
            )
        );
        arbitration.validateRootEligibility(c.intent, BUYER_PROOF, bytes(""));
    }

    function testDelegatedProofFailurePreservesBudgetThenValidProofCreates() public {
        EligibilityContextRootWallet buyerWallet =
            new EligibilityContextRootWallet(address(arbitration));
        Creation memory c = _creation(address(buyerWallet), SELLER, true);
        c.intent.payer = address(this);
        ATPTypes.DelegationTerms memory terms = _delegationTerms(c);
        bytes32 sessionId = abi.decode(
            buyerWallet.execute(
                address(delegation), abi.encodeCall(DelegationManager.createSession, (terms))
            ),
            (bytes32)
        );
        sin.mint(address(this), AMOUNT);
        sin.approve(address(vault), AMOUNT);
        vm.expectRevert(
            abi.encodeWithSelector(
                ArbitrationCaseManager.InvalidRootEligibilityProof.selector, address(buyerWallet)
            )
        );
        core.createAndEscrowWithSession(
            sessionId,
            c.intent,
            c.timePolicy,
            c.assetPolicy,
            c.resolutionPolicy,
            bytes(""),
            bytes(""),
            bytes("")
        );
        assertEq(delegation.lifetimeSpent(sessionId), 0);
        assertTrue(delegation.isSessionActive(sessionId));
        _assertNoEscrow(c.intent);
        assertEq(sin.balanceOf(address(this)), AMOUNT);

        buyerWallet.approveDigest(arbitration.hashRootEligibility(c.intent), BUYER_PROOF);
        bytes32 atomId = core.createAndEscrowWithSession(
            sessionId,
            c.intent,
            c.timePolicy,
            c.assetPolicy,
            c.resolutionPolicy,
            bytes(""),
            BUYER_PROOF,
            bytes("")
        );
        assertEq(delegation.lifetimeSpent(sessionId), AMOUNT);
        assertFalse(delegation.isSessionActive(sessionId));
        assertEq(vault.escrowOf(atomId).amount, AMOUNT);
    }

    function testRootEligibilityDigestMatchesIndependentEncoding() public view {
        Creation memory c = _creation(BUYER, SELLER, true);
        bytes32 atomId = keccak256(
            abi.encode(
                keccak256("ATP_ATOM_ID_V1"),
                block.chainid,
                address(core),
                BUYER,
                c.intent.intentSalt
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
                address(arbitration)
            )
        );
        bytes32 structHash = keccak256(
            abi.encode(
                keccak256(
                    "RootEligibility(address atomCore,bytes32 atomId,bytes32 configId,bytes32 intentHash,address rootBuyer,address rootSeller,uint64 validUntil)"
                ),
                address(core),
                atomId,
                configId,
                ATPHashing.hashAtomIntent(c.intent),
                BUYER,
                SELLER,
                c.intent.intentDeadline
            )
        );
        assertEq(
            arbitration.hashRootEligibility(c.intent),
            keccak256(abi.encodePacked("\x19\x01", domain, structHash))
        );
    }

    function _expectRejectedProof(ATPTypes.AtomIntent memory intent, address root) private {
        vm.expectRevert(
            abi.encodeWithSelector(
                ArbitrationCaseManager.InvalidRootEligibilityProof.selector, root
            )
        );
        arbitration.validateRootEligibility(intent, BUYER_PROOF, bytes(""));
    }

    function _fund(ExecutionOnlyRootWallet wallet) private {
        sin.mint(address(wallet), AMOUNT);
        wallet.execute(address(sin), abi.encodeCall(IERC20.approve, (address(vault), AMOUNT)));
    }

    function _creation(address buyerRoot, address sellerRoot, bool disputed)
        private
        view
        returns (Creation memory c)
    {
        c.timePolicy = ATPTypes.TimePolicy(1 days, 1 days, 0, 1 days);
        c.resolutionPolicy.openingMode = disputed
            ? ATPTypes.DisputeOpeningMode.EITHER_ROOT
            : ATPTypes.DisputeOpeningMode.DISABLED;
        if (disputed) {
            c.resolutionPolicy.authorityProfileHash = arbitration.authorityProfileHash();
            c.resolutionPolicy.arbitrationAgreementHash = keccak256("eligibility-agreement");
            c.resolutionPolicy.negotiationWindow = 30 days;
        }
        c.intent = ATPTypes.AtomIntent({
            profileId: keccak256("eligibility-profile"),
            rootBuyer: buyerRoot,
            rootSeller: sellerRoot,
            payer: buyerRoot,
            refundBeneficiary: buyerRoot,
            objectRef: keccak256("eligibility-object"),
            quantity: 0,
            settlementToken: address(sin),
            grossValue: AMOUNT,
            acceptanceMode: ATPTypes.AcceptanceMode.SELLER,
            completionMode: ATPTypes.CompletionMode.ROOT_ONLY,
            timePolicyHash: ATPHashing.hashTimePolicy(c.timePolicy),
            assetPolicyHash: ATPHashing.hashAssetPolicy(c.assetPolicy),
            resolutionPolicyHash: ATPHashing.hashResolutionPolicy(c.resolutionPolicy),
            expectedFeePolicyHash: feePolicy.snapshotHash(address(sin)),
            commercialPolicyHash: keccak256("eligibility-terms"),
            configId: configId,
            intentDeadline: uint64(vm.getBlockTimestamp() + 1 days),
            intentSalt: 777
        });
    }

    function _payload(Creation memory c, bytes memory buyerProof, bytes memory sellerProof)
        private
        pure
        returns (bytes memory)
    {
        return abi.encodeCall(
            AtomCore.createAndEscrow,
            (
                c.intent,
                c.timePolicy,
                c.assetPolicy,
                c.resolutionPolicy,
                bytes(""),
                bytes(""),
                buyerProof,
                sellerProof
            )
        );
    }

    function _assertNoEscrow(ATPTypes.AtomIntent memory intent) private view {
        bytes32 atomId =
            intentValidator.atomIdFor(address(core), intent.rootBuyer, intent.intentSalt);
        assertFalse(core.consumedIntent(atomId));
        assertEq(vault.escrowOf(atomId).amount, 0);
        assertEq(core.activeAtomsForConfig(configId), 0);
        assertEq(vault.activeEscrowsForConfig(configId), 0);
        assertEq(vault.totalAccounted(address(sin)), 0);
        assertEq(assets.activeLocksForConfig(configId), 0);
    }

    function _delegationTerms(Creation memory c)
        private
        view
        returns (ATPTypes.DelegationTerms memory terms)
    {
        terms.root = c.intent.rootBuyer;
        terms.delegate = address(this);
        terms.configId = configId;
        terms.profileScope = c.intent.profileId;
        terms.settlementToken = address(sin);
        terms.counterpartyScope = SELLER;
        terms.objectScope = c.intent.objectRef;
        terms.commercialPolicyScope = c.intent.commercialPolicyHash;
        terms.assetPolicyScope = c.intent.assetPolicyHash;
        terms.resolutionPolicyScope = c.intent.resolutionPolicyHash;
        terms.completionModeMask = uint8(1) << uint8(ATPTypes.CompletionMode.ROOT_ONLY);
        terms.minAcceptanceWindow = 1 days;
        terms.maxAcceptanceWindow = 1 days;
        terms.minReacceptanceWindow = 1 days;
        terms.maxReacceptanceWindow = 1 days;
        terms.minChallengeWindow = 1 days;
        terms.maxChallengeWindow = 1 days;
        terms.actionMask = ATPConstants.BUY_CREATE_AND_ESCROW;
        terms.lifetime = ATPTypes.DelegationLifetime.ONE_SHOT;
        terms.maxPerAtom = AMOUNT;
        terms.lifetimeCap = AMOUNT;
    }
}
