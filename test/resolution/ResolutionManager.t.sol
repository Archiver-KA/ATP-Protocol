// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { Test } from "forge-std/Test.sol";
import { ERC20Mock } from "openzeppelin-contracts/mocks/token/ERC20Mock.sol";

import { ResolutionManager } from "../../src/resolution/ResolutionManager.sol";
import { ATPTypes } from "../../src/types/ATPTypes.sol";

contract ResolutionManagerTest is Test {
    ResolutionManager internal manager;
    ERC20Mock internal token;

    address internal constant BUYER = address(0xB0B);
    address internal constant SELLER = address(0x5E11E2);
    address internal constant RESOLVER = address(0xA11CE);
    address internal constant NEXT_RESOLVER = address(0xBEEF);
    address internal constant STRANGER = address(0xBAD);

    bytes32 internal constant ATOM_ID = keccak256("atom-1");
    bytes32 internal constant ATOM_ID_2 = keccak256("atom-2");

    function isValidResolutionDecision(bytes32, ATPTypes.SettlementDecision calldata)
        external
        pure
        returns (bool)
    {
        return true;
    }

    function setUp() public {
        // This test contract represents AtomCore and therefore receives CORE_ROLE at deployment.
        manager = new ResolutionManager(address(this), address(this));
        manager.grantRole(manager.RESOLVER_ROLE(), RESOLVER);
        token = new ERC20Mock();
    }

    function testProtocolVersionAndNarrowInitialRoles() public view {
        assertEq(manager.protocolVersion(), "1.0.0-DEPRECATED");
        assertEq(manager.atomCore(), address(this));
        assertTrue(manager.hasRole(manager.CORE_ROLE(), address(this)));
        assertTrue(manager.hasRole(manager.DEFAULT_ADMIN_ROLE(), address(this)));
        assertFalse(manager.hasRole(manager.CORE_ROLE(), RESOLVER));
        assertFalse(manager.hasRole(manager.RESOLVER_ROLE(), address(this)));
    }

    function testOnlyCoreCanOpenAndConsume() public {
        vm.prank(STRANGER);
        vm.expectRevert();
        manager.openCase(ATOM_ID, BUYER, SELLER, uint64(block.timestamp + 1 days));

        _openCase(ATOM_ID);
        vm.prank(RESOLVER);
        manager.recordDecision(ATOM_ID, _releaseDecision(keccak256("resolver")));

        vm.prank(STRANGER);
        vm.expectRevert();
        manager.consumeDecision(ATOM_ID);
    }

    function test_ExtraCoreRoleCannotOpenOrConsumeForBoundAtomCore() public {
        manager.grantRole(manager.CORE_ROLE(), STRANGER);

        vm.expectRevert(
            abi.encodeWithSelector(ResolutionManager.UnauthorizedAtomCore.selector, STRANGER)
        );
        vm.prank(STRANGER);
        manager.openCase(ATOM_ID, BUYER, SELLER, uint64(block.timestamp + 1 days));

        _openCase(ATOM_ID);
        vm.prank(RESOLVER);
        manager.recordDecision(ATOM_ID, _releaseDecision(keccak256("exclusive-core")));

        vm.expectRevert(
            abi.encodeWithSelector(ResolutionManager.UnauthorizedAtomCore.selector, STRANGER)
        );
        vm.prank(STRANGER);
        manager.consumeDecision(ATOM_ID);

        (,,,,,,, bool consumed) = manager.caseStatus(ATOM_ID);
        assertFalse(consumed);
    }

    function testMutualDecisionRequiresIdenticalRootApprovals() public {
        _openCase(ATOM_ID);
        ATPTypes.SettlementDecision memory release = _releaseDecision(keccak256("mutual"));
        ATPTypes.SettlementDecision memory refund = _refundDecision(keccak256("other"));

        vm.prank(BUYER);
        manager.approveDecision(ATOM_ID, release);
        vm.prank(SELLER);
        manager.approveDecision(ATOM_ID, refund);

        vm.expectRevert(
            abi.encodeWithSelector(ResolutionManager.DecisionNotAvailable.selector, ATOM_ID)
        );
        manager.decisionOf(ATOM_ID);

        vm.prank(SELLER);
        manager.approveDecision(ATOM_ID, release);

        (
            ,,,
            bytes32 buyerHash,
            bytes32 sellerHash,
            ResolutionManager.DecisionSource source,
            bool available,
            bool consumed
        ) = manager.caseStatus(ATOM_ID);
        assertEq(buyerHash, sellerHash);
        assertEq(uint8(source), uint8(ResolutionManager.DecisionSource.MUTUAL_ROOTS));
        assertTrue(available);
        assertFalse(consumed);

        ATPTypes.SettlementDecision memory consumedDecision = manager.consumeDecision(ATOM_ID);
        assertEq(uint8(consumedDecision.outcome), uint8(ATPTypes.TerminalOutcome.RELEASE));
        assertEq(consumedDecision.sellerShareBps, 10_000);

        vm.expectRevert(
            abi.encodeWithSelector(ResolutionManager.DecisionAlreadyConsumed.selector, ATOM_ID)
        );
        manager.consumeDecision(ATOM_ID);
    }

    function testNonRootCannotApprove() public {
        _openCase(ATOM_ID);

        vm.prank(STRANGER);
        vm.expectRevert(
            abi.encodeWithSelector(ResolutionManager.NotCaseRoot.selector, ATOM_ID, STRANGER)
        );
        manager.approveDecision(ATOM_ID, _releaseDecision(keccak256("bad-root")));
    }

    function testResolverDecisionIsFinalOnceRecorded() public {
        _openCase(ATOM_ID);
        ATPTypes.SettlementDecision memory decision = _splitDecision(keccak256("award"), 6_000);

        vm.prank(RESOLVER);
        manager.recordDecision(ATOM_ID, decision);

        vm.prank(RESOLVER);
        vm.expectRevert(
            abi.encodeWithSelector(ResolutionManager.DecisionAlreadyAvailable.selector, ATOM_ID)
        );
        manager.recordDecision(ATOM_ID, decision);

        manager.consumeDecision(ATOM_ID);
        vm.prank(RESOLVER);
        vm.expectRevert(
            abi.encodeWithSelector(ResolutionManager.DecisionAlreadyConsumed.selector, ATOM_ID)
        );
        manager.recordDecision(ATOM_ID, decision);
    }

    function testResolverRotationRemovesOldResolverAuthority() public {
        manager.grantRole(manager.RESOLVER_ROLE(), NEXT_RESOLVER);
        manager.revokeRole(manager.RESOLVER_ROLE(), RESOLVER);
        _openCase(ATOM_ID);

        vm.prank(RESOLVER);
        vm.expectRevert();
        manager.recordDecision(ATOM_ID, _refundDecision(keccak256("old")));

        vm.prank(NEXT_RESOLVER);
        manager.recordDecision(ATOM_ID, _refundDecision(keccak256("new")));
        assertEq(uint8(manager.decisionOf(ATOM_ID).outcome), uint8(ATPTypes.TerminalOutcome.REFUND));
    }

    function testDecisionsAtOrAfterDeadlineAreRejected() public {
        uint64 deadline = uint64(block.timestamp + 1 days);
        manager.openCase(ATOM_ID, BUYER, SELLER, deadline);

        vm.warp(deadline);
        vm.prank(RESOLVER);
        vm.expectRevert(
            abi.encodeWithSelector(
                ResolutionManager.ResolutionDeadlineElapsed.selector, ATOM_ID, deadline
            )
        );
        manager.recordDecision(ATOM_ID, _releaseDecision(keccak256("late")));
    }

    function testInvalidOutcomesAndBpsAreRejected() public {
        _openCase(ATOM_ID);

        ATPTypes.SettlementDecision memory invalid = _releaseDecision(keccak256("invalid"));
        invalid.sellerShareBps = 9_999;
        _expectInvalidShare(invalid);

        invalid = _refundDecision(keccak256("invalid"));
        invalid.sellerShareBps = 1;
        _expectInvalidShare(invalid);

        invalid = _splitDecision(keccak256("invalid"), 0);
        _expectInvalidShare(invalid);

        invalid = _splitDecision(keccak256("invalid"), 10_000);
        _expectInvalidShare(invalid);

        invalid = _releaseDecision(keccak256("invalid"));
        invalid.outcome = ATPTypes.TerminalOutcome.CANCELLED;
        vm.prank(RESOLVER);
        vm.expectPartialRevert(ResolutionManager.InvalidDecisionOutcome.selector);
        manager.recordDecision(ATOM_ID, invalid);
    }

    function testInvalidResolutionIdAndOverflowingAssetQuantitiesAreRejected() public {
        _openCase(ATOM_ID);

        ATPTypes.SettlementDecision memory invalid = _releaseDecision(bytes32(0));
        vm.prank(RESOLVER);
        vm.expectRevert(ResolutionManager.InvalidResolutionId.selector);
        manager.recordDecision(ATOM_ID, invalid);

        invalid = _splitDecision(keccak256("overflow"), 5_000);
        invalid.entitledToBuyer = type(uint256).max;
        invalid.consumedForBuyer = 1;
        vm.prank(RESOLVER);
        vm.expectRevert(ResolutionManager.InvalidAssetQuantities.selector);
        manager.recordDecision(ATOM_ID, invalid);
    }

    function testDecisionLifecycleCannotMoveTokensHeldByManager() public {
        uint256 strandedBalance = 100 ether;
        token.mint(address(manager), strandedBalance);
        _openCase(ATOM_ID);

        vm.prank(RESOLVER);
        manager.recordDecision(ATOM_ID, _releaseDecision(keccak256("no-funds-capability")));
        manager.consumeDecision(ATOM_ID);

        assertEq(token.balanceOf(address(manager)), strandedBalance);
        assertEq(token.balanceOf(BUYER), 0);
        assertEq(token.balanceOf(SELLER), 0);
    }

    function testOpenCaseRejectsInvalidIdentityDeadlineAndReplay() public {
        vm.expectRevert(ResolutionManager.InvalidAtomId.selector);
        manager.openCase(bytes32(0), BUYER, SELLER, uint64(block.timestamp + 1));

        vm.expectRevert(ResolutionManager.ZeroAddress.selector);
        manager.openCase(ATOM_ID, address(0), SELLER, uint64(block.timestamp + 1));

        vm.expectRevert(ResolutionManager.IdenticalRoots.selector);
        manager.openCase(ATOM_ID, BUYER, BUYER, uint64(block.timestamp + 1));

        vm.expectPartialRevert(ResolutionManager.InvalidResolutionDeadline.selector);
        manager.openCase(ATOM_ID, BUYER, SELLER, uint64(block.timestamp));

        _openCase(ATOM_ID);
        vm.expectRevert(
            abi.encodeWithSelector(ResolutionManager.CaseAlreadyOpened.selector, ATOM_ID)
        );
        manager.openCase(ATOM_ID, BUYER, SELLER, uint64(block.timestamp + 2 days));
    }

    function _openCase(bytes32 atomId) internal {
        manager.openCase(atomId, BUYER, SELLER, uint64(block.timestamp + 1 days));
    }

    function _expectInvalidShare(ATPTypes.SettlementDecision memory decision) internal {
        vm.prank(RESOLVER);
        vm.expectPartialRevert(ResolutionManager.InvalidSellerShareBps.selector);
        manager.recordDecision(ATOM_ID, decision);
    }

    function _releaseDecision(bytes32 resolutionId)
        internal
        pure
        returns (ATPTypes.SettlementDecision memory)
    {
        return ATPTypes.SettlementDecision({
            outcome: ATPTypes.TerminalOutcome.RELEASE,
            sellerShareBps: 10_000,
            entitledToBuyer: 10,
            consumedForBuyer: 0,
            unlockedToSeller: 0,
            burned: 0,
            resolutionId: resolutionId
        });
    }

    function _refundDecision(bytes32 resolutionId)
        internal
        pure
        returns (ATPTypes.SettlementDecision memory)
    {
        return ATPTypes.SettlementDecision({
            outcome: ATPTypes.TerminalOutcome.REFUND,
            sellerShareBps: 0,
            entitledToBuyer: 0,
            consumedForBuyer: 0,
            unlockedToSeller: 10,
            burned: 0,
            resolutionId: resolutionId
        });
    }

    function _splitDecision(bytes32 resolutionId, uint16 sellerShareBps)
        internal
        pure
        returns (ATPTypes.SettlementDecision memory)
    {
        return ATPTypes.SettlementDecision({
            outcome: ATPTypes.TerminalOutcome.SPLIT,
            sellerShareBps: sellerShareBps,
            entitledToBuyer: 4,
            consumedForBuyer: 0,
            unlockedToSeller: 6,
            burned: 0,
            resolutionId: resolutionId
        });
    }
}
