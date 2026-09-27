// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { Test } from "forge-std/Test.sol";

import { DelegationManager } from "../../src/delegation/DelegationManager.sol";
import { ATPConstants } from "../../src/libraries/ATPConstants.sol";
import { ATPTypes } from "../../src/types/ATPTypes.sol";

contract DelegationConsumerHarness {
    DelegationManager internal _manager;

    error DownstreamFailure();

    function initialize(DelegationManager manager_) external {
        require(address(_manager) == address(0), "already initialized");
        _manager = manager_;
    }

    function consume(
        bytes32 sessionId,
        address expectedRoot,
        address actor,
        ATPTypes.DelegatedAction calldata action
    ) external {
        _manager.validateAndConsume(sessionId, expectedRoot, actor, action);
    }

    function consumeThenRevert(
        bytes32 sessionId,
        address expectedRoot,
        address actor,
        ATPTypes.DelegatedAction calldata action
    ) external {
        _manager.validateAndConsume(sessionId, expectedRoot, actor, action);
        revert DownstreamFailure();
    }
}

contract DelegationManagerTest is Test {
    DelegationManager internal manager;
    DelegationConsumerHarness internal consumer;

    address internal constant ROOT = address(0xA11CE);
    address internal constant OTHER_ROOT = address(0xB0B);
    address internal constant DELEGATE = address(0xD311);
    address internal constant COUNTERPARTY = address(0xCAFE);
    address internal constant TOKEN = address(0x5151);
    bytes32 internal constant CONFIG_ID = keccak256("config-1");
    bytes32 internal constant PROFILE_ID = keccak256("consumer");
    bytes32 internal constant OBJECT_REF = keccak256("object");
    bytes32 internal constant ASSET_ID = keccak256("asset");
    bytes32 internal constant COMMERCIAL_POLICY = keccak256("commercial-policy");
    bytes32 internal constant ASSET_POLICY = keccak256("asset-policy");
    bytes32 internal constant RESOLUTION_POLICY = keccak256("resolution-policy");

    uint64 internal constant PERIOD = 1 days;

    function setUp() public {
        vm.warp(1_000_000);
        consumer = new DelegationConsumerHarness();
        manager = new DelegationManager(address(this), address(consumer));
        consumer.initialize(manager);
        manager.grantRole(manager.CONSUMER_ROLE(), address(consumer));
    }

    function test_ExtraConsumerRoleCannotConsumeForBoundAtomCore() public {
        ATPTypes.DelegationTerms memory terms = _defaultTerms();
        bytes32 sessionId = _create(terms);
        address extraRoleHolder = address(0xBAD);
        manager.grantRole(manager.CONSUMER_ROLE(), extraRoleHolder);

        vm.expectRevert(
            abi.encodeWithSelector(DelegationManager.UnauthorizedConsumer.selector, extraRoleHolder)
        );
        vm.prank(extraRoleHolder);
        manager.validateAndConsume(sessionId, ROOT, DELEGATE, _action(1, 1));

        assertEq(manager.lifetimeSpent(sessionId), 0);
    }

    function test_CreateSessionIsDeterministicAndSupportsMultipleSessions() public {
        ATPTypes.DelegationTerms memory terms = _defaultTerms();
        bytes32 expected = manager.computeSessionId(terms, 0, 0);

        bytes32 first = _create(terms);
        bytes32 second = _create(terms);

        assertEq(first, expected);
        assertNotEq(first, second);
        assertEq(manager.nextSessionNonce(ROOT), 2);
        assertEq(manager.sessionRoot(first), ROOT);
        assertEq(manager.sessionConfig(first), CONFIG_ID);
        assertEq(manager.sessionDelegate(first), DELEGATE);
        assertEq(manager.sessionSettlementToken(first), TOKEN);
        assertTrue(manager.isSessionActive(first));
        assertTrue(manager.isSessionActive(second));
    }

    function test_OnlyDeclaredRootCanCreateSession() public {
        ATPTypes.DelegationTerms memory terms = _defaultTerms();

        vm.prank(OTHER_ROOT);
        vm.expectRevert(
            abi.encodeWithSelector(
                DelegationManager.RootMustCreateSession.selector, OTHER_ROOT, ROOT
            )
        );
        manager.createSession(terms);
    }

    function test_UntilTimestampMustBeStrictlyInFuture() public {
        ATPTypes.DelegationTerms memory terms = _defaultTerms();
        terms.lifetime = ATPTypes.DelegationLifetime.UNTIL_TIMESTAMP;
        terms.validUntil = uint64(block.timestamp);

        vm.prank(ROOT);
        vm.expectRevert(
            abi.encodeWithSelector(
                DelegationManager.InvalidExpiry.selector, terms.lifetime, terms.validUntil
            )
        );
        manager.createSession(terms);
    }

    function test_PeriodLimitAndDurationMustBeConfiguredTogether() public {
        ATPTypes.DelegationTerms memory terms = _defaultTerms();
        terms.periodSeconds = 0;

        vm.prank(ROOT);
        vm.expectRevert(
            abi.encodeWithSelector(
                DelegationManager.InvalidPeriodPolicy.selector, terms.maxPerPeriod, uint64(0)
            )
        );
        manager.createSession(terms);
    }

    function test_SessionIdBindsAllAuthorityScopes() public view {
        ATPTypes.DelegationTerms memory base = _defaultTerms();
        bytes32 baseId = manager.computeSessionId(base, 0, 0);

        ATPTypes.DelegationTerms memory changed = base;
        changed.root = OTHER_ROOT;
        assertNotEq(baseId, manager.computeSessionId(changed, 0, 0));

        changed = base;
        changed.delegate = address(0xD312);
        assertNotEq(baseId, manager.computeSessionId(changed, 0, 0));

        changed = base;
        changed.configId = keccak256("config-2");
        assertNotEq(baseId, manager.computeSessionId(changed, 0, 0));

        changed = base;
        changed.profileScope = keccak256("profile-2");
        assertNotEq(baseId, manager.computeSessionId(changed, 0, 0));

        changed = base;
        changed.settlementToken = address(0x5152);
        assertNotEq(baseId, manager.computeSessionId(changed, 0, 0));

        changed = base;
        changed.counterpartyScope = address(0xCAFF);
        assertNotEq(baseId, manager.computeSessionId(changed, 0, 0));

        changed = base;
        changed.objectScope = keccak256("object-2");
        assertNotEq(baseId, manager.computeSessionId(changed, 0, 0));

        changed = base;
        changed.actionMask = ATPConstants.BUY_REACCEPT_TERMS;
        assertNotEq(baseId, manager.computeSessionId(changed, 0, 0));

        changed = base;
        changed.minGrossValue = 1;
        assertNotEq(baseId, manager.computeSessionId(changed, 0, 0));

        changed = base;
        changed.minUnitPrice = 1;
        assertNotEq(baseId, manager.computeSessionId(changed, 0, 0));

        changed = base;
        changed.maxUnitPrice = base.maxUnitPrice + 1;
        assertNotEq(baseId, manager.computeSessionId(changed, 0, 0));

        changed = base;
        changed.minAcceptanceWindow = base.minAcceptanceWindow + 1;
        assertNotEq(baseId, manager.computeSessionId(changed, 0, 0));
    }

    function test_UntilTimestampBoundary_TMinusOne_T_TPlusOne() public {
        uint64 deadline = uint64(block.timestamp + 100);
        ATPTypes.DelegationTerms memory terms = _defaultTerms();
        terms.lifetime = ATPTypes.DelegationLifetime.UNTIL_TIMESTAMP;
        terms.validUntil = deadline;
        bytes32 sessionId = _create(terms);

        vm.warp(deadline - 1);
        assertTrue(manager.isSessionActive(sessionId));

        vm.warp(deadline);
        assertFalse(manager.isSessionActive(sessionId));
        vm.expectRevert(
            abi.encodeWithSelector(DelegationManager.SessionInactive.selector, sessionId)
        );
        consumer.consume(sessionId, ROOT, DELEGATE, _action(1, 1));

        vm.warp(deadline + 1);
        assertFalse(manager.isSessionActive(sessionId));
    }

    function test_NoExpiryRemainsActiveAfterLongTime() public {
        bytes32 sessionId = _create(_defaultTerms());

        vm.warp(block.timestamp + 100 * 365 days);

        assertTrue(manager.isSessionActive(sessionId));
        consumer.consume(sessionId, ROOT, DELEGATE, _action(10, 1));
        assertEq(manager.lifetimeSpent(sessionId), 10);
    }

    function test_NoExpiryRejectsUnboundedOrWildcardPolicy() public {
        ATPTypes.DelegationTerms memory terms = _defaultTerms();
        terms.maxPerAtom = 0;
        vm.expectRevert(DelegationManager.UnsafeNoExpiry.selector);
        _create(terms);

        terms = _defaultTerms();
        terms.maxPerPeriod = 0;
        terms.periodSeconds = 0;
        terms.lifetimeCap = 0;
        vm.expectRevert(DelegationManager.UnsafeNoExpiry.selector);
        _create(terms);

        terms = _defaultTerms();
        terms.profileScope = bytes32(0);
        terms.counterpartyScope = address(0);
        terms.objectScope = bytes32(0);
        vm.expectRevert(DelegationManager.UnsafeNoExpiry.selector);
        _create(terms);
    }

    function test_TermsFormingActionsRequireExactResolutionPolicyScope() public {
        ATPTypes.DelegationTerms memory terms = _defaultTerms();
        terms.resolutionPolicyScope = bytes32(0);

        vm.expectRevert(DelegationManager.InvalidDelegationPolicy.selector);
        _create(terms);
    }

    function test_CompletionOnlySessionMayUseWildcardResolutionPolicyScope() public {
        ATPTypes.DelegationTerms memory terms = _defaultTerms();
        terms.actionMask = ATPConstants.BUY_CONFIRM_COMPLETION;
        terms.resolutionPolicyScope = bytes32(0);
        bytes32 sessionId = _create(terms);

        ATPTypes.DelegatedAction memory action = _action(10, 1);
        action.action = ATPConstants.BUY_CONFIRM_COMPLETION;
        action.spendValue = 0;
        consumer.consume(sessionId, ROOT, DELEGATE, action);

        assertEq(manager.lifetimeSpent(sessionId), 0);
    }

    function test_OnlyConsumerRoleCanConsume() public {
        bytes32 sessionId = _create(_defaultTerms());

        vm.expectRevert(
            abi.encodeWithSelector(DelegationManager.UnauthorizedConsumer.selector, address(this))
        );
        manager.validateAndConsume(sessionId, ROOT, DELEGATE, _action(1, 1));
    }

    function test_RevokeOneDoesNotAffectSiblingOrEpoch() public {
        ATPTypes.DelegationTerms memory terms = _defaultTerms();
        bytes32 first = _create(terms);
        bytes32 second = _create(terms);

        vm.prank(ROOT);
        manager.revokeSession(first);

        assertFalse(manager.isSessionActive(first));
        assertTrue(manager.isSessionActive(second));
        assertEq(manager.rootEpoch(ROOT), 0);
        consumer.consume(second, ROOT, DELEGATE, _action(1, 1));
    }

    function test_RevokeAllInvalidatesOldEpochButNotNewSessions() public {
        ATPTypes.DelegationTerms memory terms = _defaultTerms();
        bytes32 first = _create(terms);
        bytes32 second = _create(terms);

        vm.prank(ROOT);
        uint256 newEpoch = manager.revokeAll();

        assertEq(newEpoch, 1);
        assertFalse(manager.isSessionActive(first));
        assertFalse(manager.isSessionActive(second));

        bytes32 third = _create(terms);
        assertEq(manager.sessionEpoch(third), 1);
        assertTrue(manager.isSessionActive(third));
    }

    function test_OnlyRootCanRevokeItsSession() public {
        bytes32 sessionId = _create(_defaultTerms());

        vm.prank(OTHER_ROOT);
        vm.expectRevert(
            abi.encodeWithSelector(DelegationManager.UnauthorizedRoot.selector, OTHER_ROOT, ROOT)
        );
        manager.revokeSession(sessionId);
    }

    function test_OneShotConsumesExactlyOneAction() public {
        ATPTypes.DelegationTerms memory terms = _defaultTerms();
        terms.lifetime = ATPTypes.DelegationLifetime.ONE_SHOT;
        terms.validUntil = 0;
        bytes32 sessionId = _create(terms);

        consumer.consume(sessionId, ROOT, DELEGATE, _action(10, 1));

        assertFalse(manager.isSessionActive(sessionId));
        vm.expectRevert(
            abi.encodeWithSelector(DelegationManager.SessionInactive.selector, sessionId)
        );
        consumer.consume(sessionId, ROOT, DELEGATE, _action(1, 1));
    }

    function test_ActionBitsAreIndependent() public {
        ATPTypes.DelegationTerms memory terms = _defaultTerms();
        terms.actionMask = ATPConstants.BUY_CREATE_AND_ESCROW;
        bytes32 sessionId = _create(terms);

        ATPTypes.DelegatedAction memory action = _action(0, 0);
        action.action = ATPConstants.BUY_REACCEPT_TERMS;
        vm.expectRevert(
            abi.encodeWithSelector(
                DelegationManager.ActionNotAllowed.selector,
                ATPConstants.BUY_REACCEPT_TERMS,
                ATPConstants.BUY_CREATE_AND_ESCROW
            )
        );
        consumer.consume(sessionId, ROOT, DELEGATE, action);

        action.action = ATPConstants.BUY_CONFIRM_COMPLETION;
        vm.expectRevert(
            abi.encodeWithSelector(
                DelegationManager.ActionNotAllowed.selector,
                ATPConstants.BUY_CONFIRM_COMPLETION,
                ATPConstants.BUY_CREATE_AND_ESCROW
            )
        );
        consumer.consume(sessionId, ROOT, DELEGATE, action);

        action.action = ATPConstants.BUY_CREATE_AND_ESCROW;
        consumer.consume(sessionId, ROOT, DELEGATE, action);
    }

    function test_RejectsCombinedActionBits() public {
        bytes32 sessionId = _create(_defaultTerms());
        ATPTypes.DelegatedAction memory action = _action(0, 0);
        action.action = ATPConstants.BUY_CREATE_AND_ESCROW | ATPConstants.BUY_REACCEPT_TERMS;

        vm.expectRevert(
            abi.encodeWithSelector(DelegationManager.InvalidAction.selector, action.action)
        );
        consumer.consume(sessionId, ROOT, DELEGATE, action);
    }

    function test_SellerCannotAcceptOneWeiSale() public {
        ATPTypes.DelegationTerms memory terms = _sellerTerms();
        bytes32 sessionId = _create(terms);
        ATPTypes.DelegatedAction memory action =
            _sellerAction(1, 1, ATPConstants.SELL_ACCEPT_ORIGINAL);

        vm.expectRevert(
            abi.encodeWithSelector(DelegationManager.GrossValueBelowMinimum.selector, 1, 100)
        );
        consumer.consume(sessionId, ROOT, DELEGATE, action);
    }

    function test_SellerUnitPriceBelowMinimumFails() public {
        ATPTypes.DelegationTerms memory terms = _sellerTerms();
        bytes32 sessionId = _create(terms);
        ATPTypes.DelegatedAction memory action =
            _sellerAction(100, 11, ATPConstants.SELL_PROPOSE_REVISION);

        vm.expectRevert(
            abi.encodeWithSelector(DelegationManager.UnitPriceBelowMinimum.selector, 100, 11, 10)
        );
        consumer.consume(sessionId, ROOT, DELEGATE, action);
    }

    function test_SellerPriceBoundaryPasses() public {
        ATPTypes.DelegationTerms memory terms = _sellerTerms();
        bytes32 sessionId = _create(terms);

        consumer.consume(
            sessionId, ROOT, DELEGATE, _sellerAction(100, 10, ATPConstants.SELL_ACCEPT_ORIGINAL)
        );

        assertEq(manager.lifetimeSpent(sessionId), 0);
    }

    function test_AssetSellerSessionRequiresGrossAndUnitFloors() public {
        ATPTypes.DelegationTerms memory terms = _sellerTerms();
        terms.minGrossValue = 0;
        vm.expectRevert(DelegationManager.UnsafeSellerDelegation.selector);
        _create(terms);

        terms = _sellerTerms();
        terms.minUnitPrice = 0;
        vm.expectRevert(DelegationManager.UnsafeSellerDelegation.selector);
        _create(terms);
    }

    function test_PaymentOnlySellerUsesGrossFloorWithoutUnitPrice() public {
        ATPTypes.DelegationTerms memory terms = _sellerTerms();
        terms.assetScope = bytes32(0);
        terms.minUnitPrice = 0;
        bytes32 sessionId = _create(terms);

        ATPTypes.DelegatedAction memory action =
            _sellerAction(100, 0, ATPConstants.SELL_ACCEPT_ORIGINAL);
        action.assetId = bytes32(0);
        consumer.consume(sessionId, ROOT, DELEGATE, action);
    }

    function test_BuyerUnitPriceAboveMaximumFailsWithoutRoundingBypass() public {
        ATPTypes.DelegationTerms memory terms = _defaultTerms();
        terms.maxPerAtom = 1_000;
        terms.maxPerPeriod = 1_000;
        terms.lifetimeCap = 1_000;
        terms.maxUnitPrice = 10;
        bytes32 sessionId = _create(terms);

        ATPTypes.DelegatedAction memory action = _action(101, 10);
        vm.expectRevert(
            abi.encodeWithSelector(DelegationManager.UnitPriceAboveMaximum.selector, 101, 10, 10)
        );
        consumer.consume(sessionId, ROOT, DELEGATE, action);

        action = _action(21, 2);
        vm.expectRevert(
            abi.encodeWithSelector(DelegationManager.UnitPriceAboveMaximum.selector, 21, 2, 10)
        );
        consumer.consume(sessionId, ROOT, DELEGATE, action);
    }

    function test_BuyerUnitPriceBoundaryPasses() public {
        ATPTypes.DelegationTerms memory terms = _defaultTerms();
        terms.maxPerAtom = 1_000;
        terms.maxPerPeriod = 1_000;
        terms.lifetimeCap = 1_000;
        terms.maxUnitPrice = 10;
        bytes32 sessionId = _create(terms);

        consumer.consume(sessionId, ROOT, DELEGATE, _action(100, 10));
        assertEq(manager.lifetimeSpent(sessionId), 100);
    }

    function test_UnitPriceChecksDoNotOverflow() public {
        ATPTypes.DelegationTerms memory buyerTerms = _defaultTerms();
        buyerTerms.maxPerAtom = type(uint256).max;
        buyerTerms.maxPerPeriod = type(uint256).max;
        buyerTerms.lifetimeCap = 0;
        buyerTerms.maxUnitPrice = (type(uint256).max / 2) + 1;
        bytes32 buyerSession = _create(buyerTerms);
        consumer.consume(buyerSession, ROOT, DELEGATE, _action(type(uint256).max, 2));

        ATPTypes.DelegationTerms memory sellerTerms = _sellerTerms();
        sellerTerms.maxPerAtom = type(uint256).max;
        sellerTerms.minGrossValue = 1;
        sellerTerms.minUnitPrice = (type(uint256).max / 2) + 1;
        bytes32 sellerSession = _create(sellerTerms);
        ATPTypes.DelegatedAction memory sellerAction =
            _sellerAction(type(uint256).max, 2, ATPConstants.SELL_ACCEPT_ORIGINAL);
        vm.expectRevert(
            abi.encodeWithSelector(
                DelegationManager.UnitPriceBelowMinimum.selector,
                type(uint256).max,
                2,
                sellerTerms.minUnitPrice
            )
        );
        consumer.consume(sellerSession, ROOT, DELEGATE, sellerAction);
    }

    function test_TimePolicyBoundariesPass() public {
        ATPTypes.DelegationTerms memory terms = _defaultTerms();
        bytes32 sessionId = _create(terms);
        ATPTypes.DelegatedAction memory action = _action(1, 1);
        action.acceptanceWindow = terms.minAcceptanceWindow;
        action.reacceptanceWindow = terms.maxReacceptanceWindow;
        action.executionDuration = terms.minExecutionDuration;
        action.challengeWindow = terms.maxChallengeWindow;

        consumer.consume(sessionId, ROOT, DELEGATE, action);
    }

    function test_ZeroExecutionDurationCanBeExplicitlyDelegated() public {
        ATPTypes.DelegationTerms memory terms = _defaultTerms();
        terms.minExecutionDuration = 0;
        bytes32 sessionId = _create(terms);

        ATPTypes.DelegatedAction memory action = _action(1, 1);
        action.executionDuration = 0;

        consumer.consume(sessionId, ROOT, DELEGATE, action);
    }

    function test_TimePolicyBelowAndAboveBoundsFail() public {
        ATPTypes.DelegationTerms memory terms = _defaultTerms();
        bytes32 sessionId = _create(terms);
        ATPTypes.DelegatedAction memory action = _action(1, 1);

        action.acceptanceWindow = terms.minAcceptanceWindow - 1;
        vm.expectRevert(
            abi.encodeWithSelector(
                DelegationManager.AcceptanceWindowOutOfBounds.selector,
                action.acceptanceWindow,
                terms.minAcceptanceWindow,
                terms.maxAcceptanceWindow
            )
        );
        consumer.consume(sessionId, ROOT, DELEGATE, action);

        action = _action(1, 1);
        action.reacceptanceWindow = terms.maxReacceptanceWindow + 1;
        vm.expectRevert(
            abi.encodeWithSelector(
                DelegationManager.ReacceptanceWindowOutOfBounds.selector,
                action.reacceptanceWindow,
                terms.minReacceptanceWindow,
                terms.maxReacceptanceWindow
            )
        );
        consumer.consume(sessionId, ROOT, DELEGATE, action);
    }

    function test_FixedPeriodBudgetResetsOnlyAtBoundary() public {
        ATPTypes.DelegationTerms memory terms = _defaultTerms();
        terms.maxPerAtom = 250;
        terms.maxPerPeriod = 250;
        terms.maxUnitPrice = 250;
        uint256 createdAt = block.timestamp;
        bytes32 sessionId = _create(terms);
        uint256 currentPeriod = 0;

        consumer.consume(sessionId, ROOT, DELEGATE, _action(100, 1));
        consumer.consume(sessionId, ROOT, DELEGATE, _action(150, 1));
        assertEq(manager.spentByPeriod(sessionId, currentPeriod), 250);

        vm.expectRevert(
            abi.encodeWithSelector(DelegationManager.PeriodLimitExceeded.selector, 1, 0)
        );
        consumer.consume(sessionId, ROOT, DELEGATE, _action(1, 1));

        uint256 nextBoundary = createdAt + PERIOD;
        vm.warp(nextBoundary - 1);
        assertEq((block.timestamp - createdAt) / PERIOD, currentPeriod);
        vm.expectRevert(
            abi.encodeWithSelector(DelegationManager.PeriodLimitExceeded.selector, 1, 0)
        );
        consumer.consume(sessionId, ROOT, DELEGATE, _action(1, 1));

        vm.warp(nextBoundary);
        consumer.consume(sessionId, ROOT, DELEGATE, _action(250, 1));
        assertEq(manager.spentByPeriod(sessionId, 1), 250);
    }

    function test_LifetimeCapDoesNotResetWithPeriod() public {
        ATPTypes.DelegationTerms memory terms = _defaultTerms();
        terms.maxPerAtom = 100;
        terms.maxPerPeriod = 100;
        terms.lifetimeCap = 150;
        bytes32 sessionId = _create(terms);

        consumer.consume(sessionId, ROOT, DELEGATE, _action(100, 1));
        vm.warp(block.timestamp + PERIOD);
        consumer.consume(sessionId, ROOT, DELEGATE, _action(50, 1));

        vm.expectRevert(
            abi.encodeWithSelector(DelegationManager.LifetimeLimitExceeded.selector, 1, 0)
        );
        consumer.consume(sessionId, ROOT, DELEGATE, _action(1, 1));
        assertEq(manager.lifetimeSpent(sessionId), 150);
    }

    function test_QuantityBoundIsIndependentFromValueBudget() public {
        bytes32 sessionId = _create(_defaultTerms());

        vm.expectRevert(
            abi.encodeWithSelector(DelegationManager.QuantityLimitExceeded.selector, 11, 10)
        );
        consumer.consume(sessionId, ROOT, DELEGATE, _action(0, 11));

        assertEq(manager.lifetimeSpent(sessionId), 0);
        consumer.consume(sessionId, ROOT, DELEGATE, _action(0, 10));
    }

    function test_RejectedActionDoesNotConsumeAnyBudget() public {
        ATPTypes.DelegationTerms memory terms = _defaultTerms();
        terms.maxPerAtom = 100;
        terms.maxPerPeriod = 100;
        terms.lifetimeCap = 100;
        bytes32 sessionId = _create(terms);
        uint256 periodIndex = 0;

        vm.expectRevert(
            abi.encodeWithSelector(DelegationManager.PerAtomLimitExceeded.selector, 101, 100)
        );
        consumer.consume(sessionId, ROOT, DELEGATE, _action(101, 1));

        assertEq(manager.spentByPeriod(sessionId, periodIndex), 0);
        assertEq(manager.lifetimeSpent(sessionId), 0);
    }

    function test_DownstreamRevertRollsBackConsumption() public {
        bytes32 sessionId = _create(_defaultTerms());
        uint256 periodIndex = 0;

        vm.expectRevert(DelegationConsumerHarness.DownstreamFailure.selector);
        consumer.consumeThenRevert(sessionId, ROOT, DELEGATE, _action(50, 1));

        assertEq(manager.spentByPeriod(sessionId, periodIndex), 0);
        assertEq(manager.lifetimeSpent(sessionId), 0);
        assertTrue(manager.isSessionActive(sessionId));
    }

    function test_ConsumedBudgetIsNotRestorable() public {
        bytes32 sessionId = _create(_defaultTerms());
        consumer.consume(sessionId, ROOT, DELEGATE, _action(80, 1));

        // DelegationManager intentionally exposes no refund/decrement path.
        assertEq(manager.lifetimeSpent(sessionId), 80);
        vm.warp(block.timestamp + PERIOD);
        assertEq(manager.lifetimeSpent(sessionId), 80);
    }

    function testFuzz_ValidConsumptionStaysWithinAllBounds(uint256 value, uint256 quantity) public {
        value = bound(value, 0, 100);
        quantity = bound(quantity, 0, 10);
        bytes32 sessionId = _create(_defaultTerms());

        consumer.consume(sessionId, ROOT, DELEGATE, _action(value, quantity));

        assertEq(manager.lifetimeSpent(sessionId), value);
        assertLe(manager.lifetimeSpent(sessionId), 1_000);
        assertLe(manager.spentByPeriod(sessionId, 0), 250);
    }

    function testFuzz_PerAtomOverspendAlwaysReverts(uint256 value) public {
        value = bound(value, 101, type(uint128).max);
        bytes32 sessionId = _create(_defaultTerms());

        vm.expectRevert(
            abi.encodeWithSelector(DelegationManager.PerAtomLimitExceeded.selector, value, 100)
        );
        consumer.consume(sessionId, ROOT, DELEGATE, _action(value, 1));
        assertEq(manager.lifetimeSpent(sessionId), 0);
    }

    function test_ScopeAndIdentityMustMatch() public {
        bytes32 sessionId = _create(_defaultTerms());

        vm.expectRevert(
            abi.encodeWithSelector(DelegationManager.RootMismatch.selector, ROOT, OTHER_ROOT)
        );
        consumer.consume(sessionId, OTHER_ROOT, DELEGATE, _action(1, 1));

        vm.expectRevert(
            abi.encodeWithSelector(
                DelegationManager.ActorMismatch.selector, DELEGATE, address(0xBAD)
            )
        );
        consumer.consume(sessionId, ROOT, address(0xBAD), _action(1, 1));

        ATPTypes.DelegatedAction memory action = _action(1, 1);
        action.objectRef = keccak256("wrong-object");
        vm.expectRevert(
            abi.encodeWithSelector(
                DelegationManager.ObjectMismatch.selector, OBJECT_REF, action.objectRef
            )
        );
        consumer.consume(sessionId, ROOT, DELEGATE, action);
    }

    function _create(ATPTypes.DelegationTerms memory terms) internal returns (bytes32) {
        vm.prank(terms.root);
        return manager.createSession(terms);
    }

    function _defaultTerms() internal pure returns (ATPTypes.DelegationTerms memory terms) {
        terms.root = ROOT;
        terms.delegate = DELEGATE;
        terms.configId = CONFIG_ID;
        terms.profileScope = PROFILE_ID;
        terms.settlementToken = TOKEN;
        terms.counterpartyScope = COUNTERPARTY;
        terms.objectScope = OBJECT_REF;
        terms.assetScope = ASSET_ID;
        terms.commercialPolicyScope = COMMERCIAL_POLICY;
        terms.assetPolicyScope = ASSET_POLICY;
        terms.resolutionPolicyScope = RESOLUTION_POLICY;
        terms.completionModeMask = uint8(1) << uint8(ATPTypes.CompletionMode.ROOT_ONLY);
        terms.minAcceptanceWindow = 1 hours;
        terms.maxAcceptanceWindow = 7 days;
        terms.minReacceptanceWindow = 1 hours;
        terms.maxReacceptanceWindow = 7 days;
        terms.minExecutionDuration = 1 hours;
        terms.maxExecutionDuration = 30 days;
        terms.minChallengeWindow = 1 hours;
        terms.maxChallengeWindow = 7 days;
        terms.actionMask = ATPConstants.BUY_CREATE_AND_ESCROW | ATPConstants.BUY_REACCEPT_TERMS
            | ATPConstants.BUY_CONFIRM_COMPLETION;
        terms.lifetime = ATPTypes.DelegationLifetime.NO_EXPIRY;
        terms.validUntil = 0;
        terms.periodSeconds = PERIOD;
        terms.maxPerAtom = 100;
        terms.maxPerPeriod = 250;
        terms.lifetimeCap = 1_000;
        terms.maxQuantity = 10;
        terms.maxUnitPrice = 100;
    }

    function _sellerTerms() internal pure returns (ATPTypes.DelegationTerms memory terms) {
        terms = _defaultTerms();
        terms.actionMask = ATPConstants.SELL_ACCEPT_ORIGINAL | ATPConstants.SELL_PROPOSE_REVISION;
        terms.maxPerAtom = 1_000;
        terms.maxPerPeriod = 1_000;
        terms.lifetimeCap = 0;
        terms.maxQuantity = 20;
        terms.minGrossValue = 100;
        terms.minUnitPrice = 10;
        terms.maxUnitPrice = 0;
    }

    function _action(uint256 value, uint256 quantity)
        internal
        pure
        returns (ATPTypes.DelegatedAction memory action)
    {
        action.configId = CONFIG_ID;
        action.profileId = PROFILE_ID;
        action.settlementToken = TOKEN;
        action.counterparty = COUNTERPARTY;
        action.objectRef = OBJECT_REF;
        action.assetId = ASSET_ID;
        action.commercialPolicyHash = COMMERCIAL_POLICY;
        action.assetPolicyHash = ASSET_POLICY;
        action.resolutionPolicyHash = RESOLUTION_POLICY;
        action.completionMode = ATPTypes.CompletionMode.ROOT_ONLY;
        action.acceptanceWindow = 1 days;
        action.reacceptanceWindow = 1 days;
        action.executionDuration = 1 days;
        action.challengeWindow = 1 days;
        action.action = ATPConstants.BUY_CREATE_AND_ESCROW;
        action.value = value;
        action.spendValue = value;
        action.quantity = quantity;
    }

    function _sellerAction(uint256 value, uint256 quantity, uint256 actionId)
        internal
        pure
        returns (ATPTypes.DelegatedAction memory action)
    {
        action = _action(value, quantity);
        action.action = actionId;
        action.spendValue = 0;
    }
}
