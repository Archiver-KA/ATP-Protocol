// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { Test } from "forge-std/Test.sol";

import { AssetRegistry } from "../../src/asset/AssetRegistry.sol";
import { ProtocolConfigRegistry } from "../../src/config/ProtocolConfigRegistry.sol";
import { AtomCore } from "../../src/core/AtomCore.sol";
import { IntentValidator } from "../../src/core/IntentValidator.sol";
import { DelegationManager } from "../../src/delegation/DelegationManager.sol";
import { SessionExecutor } from "../../src/delegation/SessionExecutor.sol";
import { SessionExecutorFactory } from "../../src/delegation/SessionExecutorFactory.sol";
import { IAtomCore } from "../../src/interfaces/IAtomCore.sol";
import { IEscrowVault } from "../../src/interfaces/IEscrowVault.sol";
import { ATPConstants } from "../../src/libraries/ATPConstants.sol";
import { ATPHashing } from "../../src/libraries/ATPHashing.sol";
import { ArbitrationCaseManager } from "../../src/resolution/ArbitrationCaseManager.sol";
import { ArbitrationAwardAuthority } from "../../src/resolution/ArbitrationAwardAuthority.sol";
import { EscrowVault } from "../../src/settlement/EscrowVault.sol";
import { SettlementEngine } from "../../src/settlement/SettlementEngine.sol";
import { SettlementFeePolicy } from "../../src/settlement/SettlementFeePolicy.sol";
import { ATPTypes } from "../../src/types/ATPTypes.sol";
import { MockERC20 } from "../settlement/mocks/MockTokens.sol";

/// @dev The dispute authorities are real code addresses, but this fixture never asks them to sign.
contract SellerFixtureAuthority {
    function isValidSignature(bytes32, bytes calldata) external pure returns (bytes4) {
        return 0xffffffff;
    }
}

/// @notice Seller session integration against the deployed-shape Core/module stack, not a mock consumer.
/// @dev EOA callers here test ATP authorization, not Privy or actual EIP-7702 execution.
///      Read time through Vm: the optimizer assumes block.timestamp is constant within one test call.
contract AtomCoreSellerDelegationTest is Test {
    uint256 private constant BUYER_KEY = 0xB0B;
    uint256 private constant SELLER_KEY = 0x5E11;
    uint256 private constant AGENT_KEY = 0xA631;
    uint256 private constant GROSS = 10_000;
    uint256 private constant QUANTITY = 10;
    uint256 private constant INVENTORY = 100;
    bytes32 private constant PROFILE = keccak256("SELLER_SESSION_PROFILE");
    bytes32 private constant OBJECT = keccak256("seller-object");
    bytes32 private constant COMMERCIAL_POLICY = keccak256("fixed-commercial-policy");
    address private constant OTHER = address(0xBAD);

    address private buyer;
    address private seller;
    address private agent;
    MockERC20 private usdc;
    MockERC20 private usdt;
    AtomCore private core;
    IntentValidator private validator;
    ProtocolConfigRegistry private registry;
    DelegationManager private manager;
    AssetRegistry private assets;
    EscrowVault private vault;
    SettlementEngine private engine;
    SettlementFeePolicy private fees;
    ArbitrationCaseManager private arbitration;
    bytes32 private configId;
    bytes32 private assetId;
    uint256 private nextSalt = 1;

    event OriginalTermsAccepted(bytes32 indexed atomId, address indexed actor);
    event RevisionProposed(
        bytes32 indexed atomId,
        bytes32 indexed revisionHash,
        address indexed actor,
        uint64 reacceptanceDeadline
    );

    function setUp() public {
        vm.warp(1_000_000);
        buyer = vm.addr(BUYER_KEY);
        seller = vm.addr(SELLER_KEY);
        agent = vm.addr(AGENT_KEY);
        usdc = new MockERC20("USD Coin", "USDC");
        usdt = new MockERC20("Tether", "USDT");
        MockERC20 sin = new MockERC20("Sinera", "SIN");
        registry = new ProtocolConfigRegistry(address(this), address(this));
        validator = new IntentValidator();
        core = new AtomCore(address(registry), address(validator));
        registry.bindAtomCore(address(core));
        vault = new EscrowVault(address(this), address(core));
        assets = new AssetRegistry(address(this), address(core));
        fees = new SettlementFeePolicy(
            address(this),
            address(this),
            address(vault),
            address(sin),
            address(0xC011),
            address(0xEC05),
            address(0xD15FEE)
        );
        fees.enableStablecoin(address(usdc));
        fees.enableStablecoin(address(usdt));
        engine = new SettlementEngine(address(this), address(core), vault, assets, fees);
        manager = new DelegationManager(address(this), address(core));
        arbitration = new ArbitrationCaseManager(
            address(core),
            address(new SellerFixtureAuthority()),
            address(new SellerFixtureAuthority()),
            address(new SellerFixtureAuthority()),
            address(new ArbitrationAwardAuthority(vm.addr(0xAA1), vm.addr(0xAA2), vm.addr(0xAA3)))
        );
        vault.grantRole(vault.DEPOSITOR_ROLE(), address(core));
        vault.grantRole(vault.SETTLER_ROLE(), address(engine));
        assets.grantRole(assets.RESERVER_ROLE(), address(core));
        assets.grantRole(assets.SETTLER_ROLE(), address(engine));
        manager.grantRole(manager.CONSUMER_ROLE(), address(core));
        configId = registry.registerConfig(
            ProtocolConfigRegistry.ConfigInput({
                escrowVault: address(vault),
                assetRegistry: address(assets),
                feePolicy: address(fees),
                settlementEngine: address(engine),
                delegationManager: address(manager),
                arbitrationCaseManager: address(arbitration),
                authorityProfileHash: arbitration.authorityProfileHash()
            })
        );
        registry.activateConfig(configId);
        vm.prank(seller);
        assetId = assets.createAsset(OBJECT, INVENTORY, 1, 1);
        usdc.mint(buyer, 10_000_000);
        usdt.mint(buyer, 10_000_000);
        vm.startPrank(buyer);
        usdc.approve(address(vault), type(uint256).max);
        usdt.approve(address(vault), type(uint256).max);
        vm.stopPrank();
    }

    // SELL-01: no Seller stablecoin or allowance is needed to accept; proceeds remain with Root.
    function testAcceptReservesSellerInventoryAndPaysRootNotDelegate() public {
        bytes32 atomId = _pending();
        ATPTypes.DelegationTerms memory terms = _terms();
        terms.actionMask = ATPConstants.SELL_ACCEPT_ORIGINAL;
        bytes32 sessionId = _session(terms);

        vm.expectEmit(true, true, false, true, address(core));
        emit OriginalTermsAccepted(atomId, agent);
        vm.prank(agent);
        core.acceptOriginalWithSession(atomId, sessionId);

        _assertState(atomId, ATPTypes.AtomState.ACTIVE);
        assertEq(assets.lockedQuantity(atomId), QUANTITY);
        assertEq(assets.assetOf(assetId).available, INVENTORY - QUANTITY);
        assertEq(assets.lockOf(atomId).seller, seller);
        assertEq(usdc.balanceOf(seller), 0);
        assertEq(usdc.balanceOf(agent), 0);
        assertEq(usdc.allowance(seller, address(vault)), 0);
        assertEq(manager.lifetimeSpent(sessionId), 0);

        vm.prank(buyer);
        core.confirmCompletion(atomId);
        assertEq(usdc.balanceOf(seller), GROSS - (GROSS * 250 / 10_000));
        assertEq(usdc.balanceOf(agent), 0);
        assertEq(assets.entitlementOf(assetId, buyer), QUANTITY);
        assertEq(core.receiptData(atomId).rootSeller, seller);
        assertTrue(vault.escrowOf(atomId).settled);
    }

    // SELL-03, TIME-13/14/18: proposal is not ACTIVE; execution starts at Buyer reacceptance.
    function testRevisionRequiresBuyerReacceptAndKeepsEconomicTerms() public {
        bytes32 atomId = _pending();
        bytes32 sessionId = _session(_terms());
        IEscrowVault.EscrowView memory beforeEscrow = vault.escrowOf(atomId);
        ATPTypes.RevisionTerms memory revision = _revision();
        revision.executionDuration = 2 days;
        revision.challengeWindow = 3 days;
        uint64 reacceptanceDeadline = uint64(vm.getBlockTimestamp() + 12 hours);

        vm.expectEmit(true, true, true, true, address(core));
        emit RevisionProposed(
            atomId, ATPHashing.hashRevisionTerms(revision), agent, reacceptanceDeadline
        );
        vm.prank(agent);
        core.proposeRevisionWithSession(atomId, sessionId, revision);
        _assertState(atomId, ATPTypes.AtomState.PENDING_REACCEPTANCE);
        assertEq(assets.lockedQuantity(atomId), 0);
        assertEq(keccak256(abi.encode(vault.escrowOf(atomId))), keccak256(abi.encode(beforeEscrow)));

        vm.expectRevert(abi.encodeWithSelector(AtomCore.UnauthorizedRoot.selector, buyer, agent));
        vm.prank(agent);
        core.acceptRevision(atomId);
        vm.warp(vm.getBlockTimestamp() + 1 hours);
        uint64 activatedAt = uint64(vm.getBlockTimestamp());
        vm.prank(buyer);
        core.acceptRevision(atomId);
        _assertState(atomId, ATPTypes.AtomState.ACTIVE);
        assertEq(assets.lockedQuantity(atomId), QUANTITY);
        assertEq(core.receiptData(atomId).rootBuyer, buyer);
        assertEq(core.receiptData(atomId).rootSeller, seller);
        assertEq(core.receiptData(atomId).quantity, QUANTITY);
        assertEq(keccak256(abi.encode(vault.escrowOf(atomId))), keccak256(abi.encode(beforeEscrow)));

        vm.warp(activatedAt + 2 days - 1);
        vm.expectRevert(
            abi.encodeWithSelector(AtomCore.DeadlineNotReached.selector, activatedAt + 2 days)
        );
        vm.prank(seller);
        core.openDispute(atomId);
        vm.warp(activatedAt + 2 days);
        vm.prank(seller);
        core.openDispute(atomId);
        _assertState(atomId, ATPTypes.AtomState.DISPUTED);
    }

    // SELL-11: these counters are spending budgets, not cumulative sales caps.
    function testRepeatedSellerAcceptAndProposalDoNotConsumeSpendBudgets() public {
        ATPTypes.DelegationTerms memory terms = _terms();
        terms.maxPerPeriod = 1;
        terms.lifetimeCap = 1;
        bytes32 sessionId = _session(terms);
        for (uint256 i; i < 3; ++i) {
            bytes32 atomId = _pending();
            _act(atomId, sessionId, i == 2);
            assertEq(vault.escrowOf(atomId).amount, GROSS);
        }
        assertEq(manager.spentByPeriod(sessionId, 0), 0);
        assertEq(manager.lifetimeSpent(sessionId), 0);
        assertTrue(manager.isSessionActive(sessionId));
        assertEq(vault.totalAccounted(address(usdc)), 3 * GROSS);
    }

    function testAcceptOnlySessionCannotPropose() public {
        ATPTypes.DelegationTerms memory terms = _terms();
        terms.actionMask = ATPConstants.SELL_ACCEPT_ORIGINAL;
        _reject(
            terms,
            true,
            abi.encodeWithSelector(
                DelegationManager.ActionNotAllowed.selector,
                ATPConstants.SELL_PROPOSE_REVISION,
                ATPConstants.SELL_ACCEPT_ORIGINAL
            )
        );
    }

    function testProposeOnlySessionCannotAccept() public {
        ATPTypes.DelegationTerms memory terms = _terms();
        terms.actionMask = ATPConstants.SELL_PROPOSE_REVISION;
        _reject(
            terms,
            false,
            abi.encodeWithSelector(
                DelegationManager.ActionNotAllowed.selector,
                ATPConstants.SELL_ACCEPT_ORIGINAL,
                ATPConstants.SELL_PROPOSE_REVISION
            )
        );
    }

    function testBothSellerActionsRequireExactDelegateEvenForRootCaller() public {
        bytes32 sessionId = _session(_terms());
        for (uint256 i; i < 2; ++i) {
            bytes32 atomId = _pending();
            for (uint256 j; j < 2; ++j) {
                address caller = j == 0 ? OTHER : seller;
                vm.expectRevert(
                    abi.encodeWithSelector(DelegationManager.ActorMismatch.selector, agent, caller)
                );
                vm.prank(caller);
                if (i == 0) core.acceptOriginalWithSession(atomId, sessionId);
                else core.proposeRevisionWithSession(atomId, sessionId, _revision());
                _assertPending(atomId);
            }
        }
    }

    function testBothSellerActionsRejectSessionForAnotherRoot() public {
        ATPTypes.DelegationTerms memory terms = _terms();
        terms.root = OTHER;
        _rejectBoth(
            terms, abi.encodeWithSelector(DelegationManager.RootMismatch.selector, OTHER, seller)
        );
    }

    function testBothSellerActionsRequireExactSettlementToken() public {
        bytes32 sessionId = _session(_terms());
        for (uint256 i; i < 2; ++i) {
            bytes32 atomId = _create(address(usdt), GROSS, QUANTITY);
            vm.expectRevert(
                abi.encodeWithSelector(
                    DelegationManager.TokenMismatch.selector, address(usdc), address(usdt)
                )
            );
            _act(atomId, sessionId, i == 1);
            _assertPending(atomId);
            assertEq(vault.escrowOf(atomId).token, address(usdt));
        }
    }

    function testSameAgentCanUseSeparateSellerSessionsForTwoTokens() public {
        ATPTypes.DelegationTerms memory terms = _terms();
        bytes32 usdcSession = _session(terms);
        terms.settlementToken = address(usdt);
        bytes32 usdtSession = _session(terms);
        bytes32 usdcAtom = _pending();
        bytes32 usdtAtom = _create(address(usdt), GROSS, QUANTITY);
        _act(usdcAtom, usdcSession, false);
        _act(usdtAtom, usdtSession, false);
        _assertState(usdcAtom, ATPTypes.AtomState.ACTIVE);
        _assertState(usdtAtom, ATPTypes.AtomState.ACTIVE);
        assertEq(vault.totalAccounted(address(usdc)), GROSS);
        assertEq(vault.totalAccounted(address(usdt)), GROSS);
    }

    function testBothSellerActionsEnforceAllIdentityAndPolicyScopes() public {
        bytes32 wrong = keccak256("wrong");
        for (uint256 i; i < 8; ++i) {
            ATPTypes.DelegationTerms memory terms = _terms();
            bytes memory expected;
            if (i == 0) {
                terms.configId = wrong;
                expected = abi.encodeWithSelector(
                    DelegationManager.ConfigMismatch.selector, wrong, configId
                );
            } else if (i == 1) {
                terms.profileScope = wrong;
                expected = abi.encodeWithSelector(
                    DelegationManager.ProfileMismatch.selector, wrong, PROFILE
                );
            } else if (i == 2) {
                terms.counterpartyScope = OTHER;
                expected = abi.encodeWithSelector(
                    DelegationManager.CounterpartyMismatch.selector, OTHER, buyer
                );
            } else if (i == 3) {
                terms.objectScope = wrong;
                expected = abi.encodeWithSelector(
                    DelegationManager.ObjectMismatch.selector, wrong, OBJECT
                );
            } else if (i == 4) {
                terms.assetScope = wrong;
                expected = abi.encodeWithSelector(
                    DelegationManager.AssetMismatch.selector, wrong, assetId
                );
            } else if (i == 5) {
                terms.commercialPolicyScope = wrong;
                expected = abi.encodeWithSelector(
                    DelegationManager.CommercialPolicyMismatch.selector, wrong, COMMERCIAL_POLICY
                );
            } else if (i == 6) {
                terms.assetPolicyScope = wrong;
                expected = abi.encodeWithSelector(
                    DelegationManager.AssetPolicyMismatch.selector,
                    wrong,
                    validator.hashAssetPolicy(_assetPolicy())
                );
            } else {
                terms.resolutionPolicyScope = wrong;
                expected = abi.encodeWithSelector(
                    DelegationManager.ResolutionPolicyMismatch.selector,
                    wrong,
                    validator.hashResolutionPolicy(_resolution())
                );
            }
            _rejectBoth(terms, expected);
        }
    }

    function testBothSellerActionsEnforceGrossAndUnitPriceFloors() public {
        ATPTypes.DelegationTerms memory terms = _terms();
        terms.minGrossValue = GROSS + 1;
        _rejectBoth(
            terms,
            abi.encodeWithSelector(
                DelegationManager.GrossValueBelowMinimum.selector, GROSS, GROSS + 1
            )
        );
        terms = _terms();
        terms.minUnitPrice = GROSS / QUANTITY + 1;
        _rejectBoth(
            terms,
            abi.encodeWithSelector(
                DelegationManager.UnitPriceBelowMinimum.selector,
                GROSS,
                QUANTITY,
                terms.minUnitPrice
            )
        );
    }

    function testBothSellerActionsEnforcePerAtomAndQuantityLimits() public {
        ATPTypes.DelegationTerms memory terms = _terms();
        terms.maxPerAtom = GROSS - 1;
        _rejectBoth(
            terms,
            abi.encodeWithSelector(
                DelegationManager.PerAtomLimitExceeded.selector, GROSS, GROSS - 1
            )
        );
        terms = _terms();
        terms.maxQuantity = QUANTITY - 1;
        _rejectBoth(
            terms,
            abi.encodeWithSelector(
                DelegationManager.QuantityLimitExceeded.selector, QUANTITY, QUANTITY - 1
            )
        );
    }

    function testBothSellerActionsEnforceCompletionAndAllTimeBounds() public {
        ATPTypes.DelegationTerms memory terms = _terms();
        terms.completionModeMask = uint8(1) << uint8(ATPTypes.CompletionMode.TIMEOUT_ONLY);
        _rejectBoth(
            terms,
            abi.encodeWithSelector(
                DelegationManager.CompletionModeNotAllowed.selector,
                ATPTypes.CompletionMode.ROOT_ONLY,
                terms.completionModeMask
            )
        );
        terms = _terms();
        terms.minAcceptanceWindow = 2 days;
        terms.maxAcceptanceWindow = 2 days;
        _rejectBoth(
            terms,
            abi.encodeWithSelector(
                DelegationManager.AcceptanceWindowOutOfBounds.selector,
                uint64(1 days),
                uint64(2 days),
                uint64(2 days)
            )
        );
        terms = _terms();
        terms.minReacceptanceWindow = 1 days;
        terms.maxReacceptanceWindow = 1 days;
        _rejectBoth(
            terms,
            abi.encodeWithSelector(
                DelegationManager.ReacceptanceWindowOutOfBounds.selector,
                uint64(12 hours),
                uint64(1 days),
                uint64(1 days)
            )
        );
        terms = _terms();
        terms.minExecutionDuration = 2 days;
        _rejectBoth(
            terms,
            abi.encodeWithSelector(
                DelegationManager.ExecutionDurationOutOfBounds.selector,
                uint64(1 days),
                uint64(2 days),
                uint64(3 days)
            )
        );
        terms = _terms();
        terms.minChallengeWindow = 2 days;
        _rejectBoth(
            terms,
            abi.encodeWithSelector(
                DelegationManager.ChallengeWindowOutOfBounds.selector,
                uint64(1 days),
                uint64(2 days),
                uint64(3 days)
            )
        );
    }

    function testSellerSessionExpiryAtExactBoundaryForBothActions() public {
        for (uint256 i; i < 2; ++i) {
            ATPTypes.DelegationTerms memory terms = _terms();
            terms.validUntil = uint64(vm.getBlockTimestamp() + 1 hours);
            bytes32 sessionId = _session(terms);
            bytes32 beforeId = _pending();
            bytes32 exactId = _pending();
            bytes32 afterId = _pending();
            vm.warp(terms.validUntil - 1);
            _act(beforeId, sessionId, i == 1);
            vm.warp(terms.validUntil);
            vm.expectRevert(
                abi.encodeWithSelector(DelegationManager.SessionInactive.selector, sessionId)
            );
            _act(exactId, sessionId, i == 1);
            _assertPending(exactId);
            vm.warp(terms.validUntil + 1);
            vm.expectRevert(
                abi.encodeWithSelector(DelegationManager.SessionInactive.selector, sessionId)
            );
            _act(afterId, sessionId, i == 1);
            _assertPending(afterId);
        }
    }

    function testRevokeSessionStopsBothActionsWithoutRevokingSibling() public {
        bytes32 revoked = _session(_terms());
        bytes32 sibling = _session(_terms());
        vm.prank(seller);
        manager.revokeSession(revoked);
        for (uint256 i; i < 2; ++i) {
            bytes32 atomId = _pending();
            vm.expectRevert(
                abi.encodeWithSelector(DelegationManager.SessionInactive.selector, revoked)
            );
            _act(atomId, revoked, i == 1);
            _assertPending(atomId);
            _act(atomId, sibling, i == 1);
        }
        assertTrue(manager.isSessionActive(sibling));
    }

    function testRevokeAllInvalidatesOldSellerSessionsButNotNewEpoch() public {
        bytes32 oldSession = _session(_terms());
        vm.prank(seller);
        manager.revokeAll();
        bytes32 newSession = _session(_terms());
        for (uint256 i; i < 2; ++i) {
            bytes32 atomId = _pending();
            vm.expectRevert(
                abi.encodeWithSelector(DelegationManager.SessionInactive.selector, oldSession)
            );
            _act(atomId, oldSession, i == 1);
            _assertPending(atomId);
            _act(atomId, newSession, i == 1);
        }
    }

    function testOneShotConsumesOneSellerActionIncludingProposal() public {
        for (uint256 i; i < 2; ++i) {
            ATPTypes.DelegationTerms memory terms = _terms();
            terms.lifetime = ATPTypes.DelegationLifetime.ONE_SHOT;
            terms.validUntil = 0;
            bytes32 sessionId = _session(terms);
            bytes32 firstId = _pending();
            _act(firstId, sessionId, i == 1);
            assertFalse(manager.isSessionActive(sessionId));
            bytes32 secondId = _pending();
            vm.expectRevert(
                abi.encodeWithSelector(DelegationManager.SessionInactive.selector, sessionId)
            );
            _act(secondId, sessionId, i == 0);
            _assertPending(secondId);
        }
    }

    function testAcceptanceDeadlineBeforeAtAndAfterForBothActions() public {
        for (uint256 actionIndex; actionIndex < 2; ++actionIndex) {
            bytes32 sessionId = _session(_terms());
            bytes32 beforeId = _pending();
            bytes32 exactId = _pending();
            bytes32 afterId = _pending();
            uint64 deadline = uint64(vm.getBlockTimestamp() + 1 days);
            vm.warp(deadline - 1);
            _act(beforeId, sessionId, actionIndex == 1);
            vm.warp(deadline);
            vm.expectRevert(abi.encodeWithSelector(AtomCore.DeadlinePassed.selector, deadline));
            _act(exactId, sessionId, actionIndex == 1);
            _assertPending(exactId);
            vm.warp(deadline + 1);
            vm.expectRevert(abi.encodeWithSelector(AtomCore.DeadlinePassed.selector, deadline));
            _act(afterId, sessionId, actionIndex == 1);
            _assertPending(afterId);
            assertTrue(core.executeTimeout(exactId));
            assertTrue(core.executeTimeout(afterId));
        }
    }

    function testDelegatedProposalCannotShortenWindowAndStaleDeadlineDoesNotConsumeOneShot()
        public
    {
        ATPTypes.DelegationTerms memory terms = _terms();
        terms.lifetime = ATPTypes.DelegationLifetime.ONE_SHOT;
        terms.validUntil = 0;
        bytes32 sessionId = _session(terms);
        bytes32 atomId = _pending();
        ATPTypes.RevisionTerms memory revision = _revision();
        revision.proposalDeadline -= 1;
        vm.expectRevert(AtomCore.InvalidRevision.selector);
        vm.prank(agent);
        core.proposeRevisionWithSession(atomId, sessionId, revision);
        assertTrue(manager.isSessionActive(sessionId));
        _assertPending(atomId);

        revision.proposalDeadline += 1;
        vm.warp(vm.getBlockTimestamp() + 1);
        vm.expectRevert(AtomCore.InvalidRevision.selector);
        vm.prank(agent);
        core.proposeRevisionWithSession(atomId, sessionId, revision);
        assertTrue(manager.isSessionActive(sessionId));
        revision.proposalDeadline = uint64(vm.getBlockTimestamp() + 12 hours);
        vm.prank(agent);
        core.proposeRevisionWithSession(atomId, sessionId, revision);
        _assertState(atomId, ATPTypes.AtomState.PENDING_REACCEPTANCE);
        assertFalse(manager.isSessionActive(sessionId));
    }

    function testReacceptDeadlineBeforeAtAndAfterFollowingDelegatedProposal() public {
        bytes32 sessionId = _session(_terms());
        bytes32[3] memory ids;
        uint64 deadline = uint64(vm.getBlockTimestamp() + 12 hours);
        for (uint256 i; i < 3; ++i) {
            ids[i] = _pending();
            ATPTypes.RevisionTerms memory revision = _revision();
            revision.proposalDeadline += 1 hours;
            vm.prank(agent);
            core.proposeRevisionWithSession(ids[i], sessionId, revision);
        }
        vm.warp(deadline - 1);
        vm.prank(buyer);
        core.acceptRevision(ids[0]);
        _assertState(ids[0], ATPTypes.AtomState.ACTIVE);
        for (uint256 i = 1; i < 3; ++i) {
            vm.warp(deadline + i - 1);
            vm.expectRevert(abi.encodeWithSelector(AtomCore.DeadlinePassed.selector, deadline));
            vm.prank(buyer);
            core.acceptRevision(ids[i]);
            assertTrue(core.executeTimeout(ids[i]));
            assertEq(
                uint8(core.receiptData(ids[i]).route), uint8(IAtomCore.FinalizationRoute.EXPIRED)
            );
        }
    }

    function testInventoryFailureRollsBackOneShotAndCanRetryAfterRootRestocks() public {
        ATPTypes.DelegationTerms memory terms = _terms();
        terms.lifetime = ATPTypes.DelegationLifetime.ONE_SHOT;
        terms.validUntil = 0;
        terms.minUnitPrice = 1;
        terms.maxQuantity = INVENTORY + 1;
        bytes32 sessionId = _session(terms);
        bytes32 atomId = _create(address(usdc), GROSS, INVENTORY + 1);
        vm.expectRevert(
            abi.encodeWithSelector(
                AssetRegistry.InsufficientAvailable.selector, assetId, INVENTORY + 1, INVENTORY
            )
        );
        _act(atomId, sessionId, false);
        _assertPending(atomId);
        assertTrue(manager.isSessionActive(sessionId));
        assertEq(manager.lifetimeSpent(sessionId), 0);
        assertEq(assets.assetOf(assetId).available, INVENTORY);
        vm.prank(seller);
        assets.increaseInventory(assetId, 1);
        _act(atomId, sessionId, false);
        _assertState(atomId, ATPTypes.AtomState.ACTIVE);
        assertFalse(manager.isSessionActive(sessionId));
        assertEq(assets.assetOf(assetId).available, 0);
    }

    function testSessionDoesNotAuthorizeRootOnlyActionsOrBuyerCompletion() public {
        bytes32 atomId = _pending();
        bytes32 sessionId = _session(_terms());
        vm.expectRevert(abi.encodeWithSelector(AtomCore.UnauthorizedRoot.selector, seller, agent));
        vm.prank(agent);
        core.acceptOriginal(atomId);
        vm.expectRevert(abi.encodeWithSelector(AtomCore.UnauthorizedRoot.selector, seller, agent));
        vm.prank(agent);
        core.proposeRevision(atomId, _revision());
        vm.expectRevert(abi.encodeWithSelector(AtomCore.UnauthorizedRoot.selector, buyer, agent));
        vm.prank(agent);
        core.cancelPending(atomId);
        _act(atomId, sessionId, false);
        vm.expectRevert(abi.encodeWithSelector(AtomCore.UnauthorizedRoot.selector, buyer, agent));
        vm.prank(agent);
        core.confirmCompletion(atomId);
        vm.expectRevert(abi.encodeWithSelector(AtomCore.UnauthorizedRoot.selector, buyer, agent));
        vm.prank(agent);
        core.openDispute(atomId);
        _assertState(atomId, ATPTypes.AtomState.ACTIVE);
    }

    function testRevokingSellerSessionAfterAcceptanceDoesNotCancelExistingOrder() public {
        bytes32 atomId = _pending();
        bytes32 sessionId = _session(_terms());
        _act(atomId, sessionId, false);
        vm.prank(seller);
        manager.revokeSession(sessionId);
        _assertState(atomId, ATPTypes.AtomState.ACTIVE);
        vm.prank(buyer);
        core.confirmCompletion(atomId);
        assertEq(usdc.balanceOf(seller), 9_750);
    }

    function testDuplicateSellerActionCannotActivateOrReserveTwice() public {
        bytes32 sessionId = _session(_terms());
        bytes32 activeId = _pending();
        _act(activeId, sessionId, false);
        vm.expectRevert(
            abi.encodeWithSelector(AtomCore.InvalidState.selector, ATPTypes.AtomState.ACTIVE)
        );
        _act(activeId, sessionId, false);
        bytes32 revisionId = _pending();
        _act(revisionId, sessionId, true);
        vm.expectRevert(
            abi.encodeWithSelector(
                AtomCore.InvalidState.selector, ATPTypes.AtomState.PENDING_REACCEPTANCE
            )
        );
        _act(revisionId, sessionId, true);
        assertEq(assets.assetOf(assetId).locked, QUANTITY);
        assertEq(vault.totalAccounted(address(usdc)), 2 * GROSS);
    }

    function testBuyerExecutorCannotForwardSellerSelectorsAndOperatorCannotUseItsSession() public {
        SessionExecutorFactory factory = new SessionExecutorFactory(address(core), address(manager));
        bytes32 salt = keccak256("buyer-executor");
        address predicted = factory.predictExecutor(buyer, agent, address(usdc), salt);
        ATPTypes.DelegationTerms memory terms = _terms();
        terms.root = buyer;
        terms.delegate = predicted;
        terms.counterpartyScope = seller;
        terms.actionMask = ATPConstants.BUY_CREATE_AND_ESCROW;
        terms.maxUnitPrice = GROSS;
        bytes32 buyerSession = _session(terms);
        vm.prank(buyer);
        SessionExecutor executor =
            SessionExecutor(factory.createExecutor(buyerSession, agent, address(usdc), salt));
        bytes32 atomId = _pending();
        bytes32 sellerSession = _session(_terms());
        bytes memory callData =
            abi.encodeCall(core.acceptOriginalWithSession, (atomId, sellerSession));
        vm.expectRevert(
            abi.encodeWithSelector(
                SessionExecutor.InvalidCoreSelector.selector,
                core.acceptOriginalWithSession.selector
            )
        );
        vm.prank(agent);
        executor.executeCreate(callData, 0);
        vm.expectRevert(
            abi.encodeWithSelector(DelegationManager.RootMismatch.selector, buyer, seller)
        );
        _act(atomId, buyerSession, false);
        _assertPending(atomId);
    }

    function testSellerDelegateSignatureDoesNotReplaceRootConsentForAcceptanceNone() public {
        _session(_terms());
        ATPTypes.TimePolicy memory timePolicy = _timePolicy();
        ATPTypes.AssetPolicy memory assetPolicy = _assetPolicy();
        ATPTypes.ResolutionPolicy memory resolution = _resolution();
        ATPTypes.AtomIntent memory intent = _intent(address(usdc), GROSS, QUANTITY);
        intent.acceptanceMode = ATPTypes.AcceptanceMode.NONE;
        bytes32 digest = validator.hashIntentDigest(address(core), intent);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(AGENT_KEY, digest);
        vm.expectRevert(
            abi.encodeWithSelector(IntentValidator.InvalidRootSignature.selector, seller)
        );
        vm.prank(buyer);
        core.createAndEscrow(
            intent, timePolicy, assetPolicy, resolution, "", abi.encodePacked(r, s, v), "", ""
        );
        assertEq(vault.totalAccounted(address(usdc)), 0);
        assertEq(assets.assetOf(assetId).locked, 0);
    }

    function testSellerSessionDoesNotAuthorizeInventoryAdministration() public {
        _session(_terms());
        vm.expectRevert(
            abi.encodeWithSelector(AssetRegistry.NotAssetSeller.selector, assetId, agent)
        );
        vm.prank(agent);
        assets.increaseInventory(assetId, 1);
        vm.prank(agent);
        bytes32 agentAsset = assets.createAsset(OBJECT, 1, 1, 1);
        assertNotEq(agentAsset, assetId);
        assertEq(assets.assetOf(agentAsset).seller, agent);
        assertEq(assets.assetOf(assetId).seller, seller);
        assertEq(assets.assetOf(assetId).totalMinted, INVENTORY);
    }

    function _pending() private returns (bytes32) {
        return _create(address(usdc), GROSS, QUANTITY);
    }

    function _create(address token, uint256 gross, uint256 quantity)
        private
        returns (bytes32 atomId)
    {
        ATPTypes.AtomIntent memory intent = _intent(token, gross, quantity);
        ATPTypes.TimePolicy memory timePolicy = _timePolicy();
        ATPTypes.AssetPolicy memory assetPolicy = _assetPolicy();
        ATPTypes.ResolutionPolicy memory resolution = _resolution();
        vm.prank(buyer);
        return core.createAndEscrow(intent, timePolicy, assetPolicy, resolution, "", "", "", "");
    }

    function _intent(address token, uint256 gross, uint256 quantity)
        private
        returns (ATPTypes.AtomIntent memory intent)
    {
        intent = ATPTypes.AtomIntent({
            profileId: PROFILE,
            rootBuyer: buyer,
            rootSeller: seller,
            payer: buyer,
            refundBeneficiary: buyer,
            objectRef: OBJECT,
            quantity: quantity,
            settlementToken: token,
            grossValue: gross,
            acceptanceMode: ATPTypes.AcceptanceMode.SELLER,
            completionMode: ATPTypes.CompletionMode.ROOT_ONLY,
            timePolicyHash: validator.hashTimePolicy(_timePolicy()),
            assetPolicyHash: validator.hashAssetPolicy(_assetPolicy()),
            resolutionPolicyHash: validator.hashResolutionPolicy(_resolution()),
            expectedFeePolicyHash: fees.snapshotHash(token),
            commercialPolicyHash: COMMERCIAL_POLICY,
            configId: configId,
            intentDeadline: uint64(vm.getBlockTimestamp() + 7 days),
            intentSalt: nextSalt++
        });
    }

    function _terms() private view returns (ATPTypes.DelegationTerms memory terms) {
        terms.root = seller;
        terms.delegate = agent;
        terms.configId = configId;
        terms.profileScope = PROFILE;
        terms.settlementToken = address(usdc);
        terms.counterpartyScope = buyer;
        terms.objectScope = OBJECT;
        terms.assetScope = assetId;
        terms.commercialPolicyScope = COMMERCIAL_POLICY;
        terms.assetPolicyScope = validator.hashAssetPolicy(_assetPolicy());
        terms.resolutionPolicyScope = validator.hashResolutionPolicy(_resolution());
        terms.completionModeMask = uint8(1) << uint8(ATPTypes.CompletionMode.ROOT_ONLY);
        terms.minAcceptanceWindow = 1 days;
        terms.maxAcceptanceWindow = 1 days;
        terms.minReacceptanceWindow = 12 hours;
        terms.maxReacceptanceWindow = 12 hours;
        terms.minExecutionDuration = 1 days;
        terms.maxExecutionDuration = 3 days;
        terms.minChallengeWindow = 1 days;
        terms.maxChallengeWindow = 3 days;
        terms.actionMask = ATPConstants.SELL_ACCEPT_ORIGINAL | ATPConstants.SELL_PROPOSE_REVISION;
        terms.lifetime = ATPTypes.DelegationLifetime.UNTIL_TIMESTAMP;
        terms.validUntil = uint64(vm.getBlockTimestamp() + 7 days);
        terms.periodSeconds = 1 days;
        terms.maxPerAtom = 2 * GROSS;
        terms.maxPerPeriod = 100 * GROSS;
        terms.lifetimeCap = 1000 * GROSS;
        terms.maxQuantity = INVENTORY;
        terms.minGrossValue = 100;
        terms.minUnitPrice = 100;
    }

    function _timePolicy() private pure returns (ATPTypes.TimePolicy memory) {
        return ATPTypes.TimePolicy(1 days, 12 hours, 1 days, 1 days);
    }

    function _assetPolicy() private view returns (ATPTypes.AssetPolicy memory) {
        return ATPTypes.AssetPolicy(assetId, ATPTypes.AssetDisposition.ENTITLE_BUYER);
    }

    function _resolution() private view returns (ATPTypes.ResolutionPolicy memory) {
        return ATPTypes.ResolutionPolicy(
            ATPTypes.DisputeOpeningMode.EITHER_ROOT,
            arbitration.authorityProfileHash(),
            keccak256("seller-test-agreement"),
            30 days
        );
    }

    function _revision() private view returns (ATPTypes.RevisionTerms memory) {
        return ATPTypes.RevisionTerms(
            ATPTypes.CompletionMode.ROOT_ONLY,
            1 days,
            1 days,
            uint64(vm.getBlockTimestamp() + 12 hours)
        );
    }

    function _session(ATPTypes.DelegationTerms memory terms) private returns (bytes32) {
        vm.prank(terms.root);
        return manager.createSession(terms);
    }

    function _act(bytes32 atomId, bytes32 sessionId, bool propose) private {
        vm.prank(agent);
        if (propose) core.proposeRevisionWithSession(atomId, sessionId, _revision());
        else core.acceptOriginalWithSession(atomId, sessionId);
    }

    function _rejectBoth(ATPTypes.DelegationTerms memory terms, bytes memory expected) private {
        _reject(terms, false, expected);
        _reject(terms, true, expected);
    }

    function _reject(ATPTypes.DelegationTerms memory terms, bool propose, bytes memory expected)
        private
    {
        bytes32 sessionId = _session(terms);
        bytes32 atomId = _pending();
        uint256 beforeAvailable = assets.assetOf(assetId).available;
        uint256 beforeAccounted = vault.totalAccounted(address(usdc));
        vm.expectRevert(expected);
        _act(atomId, sessionId, propose);
        _assertPending(atomId);
        assertEq(assets.assetOf(assetId).available, beforeAvailable);
        assertEq(vault.totalAccounted(address(usdc)), beforeAccounted);
        assertEq(manager.lifetimeSpent(sessionId), 0);
        assertEq(manager.spentByPeriod(sessionId, 0), 0);
        assertTrue(manager.isSessionActive(sessionId));
    }

    function _assertPending(bytes32 atomId) private view {
        _assertState(atomId, ATPTypes.AtomState.PENDING_ACCEPTANCE);
        assertEq(assets.lockedQuantity(atomId), 0);
        IEscrowVault.EscrowView memory escrow = vault.escrowOf(atomId);
        assertEq(escrow.amount, GROSS);
        assertEq(escrow.refundBeneficiary, buyer);
        assertFalse(escrow.settled);
    }

    function _assertState(bytes32 atomId, ATPTypes.AtomState expected) private view {
        (ATPTypes.AtomState actual,,,) = core.atomStatus(atomId);
        assertEq(uint8(actual), uint8(expected));
    }
}
