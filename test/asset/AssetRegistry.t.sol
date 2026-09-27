// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { Test } from "forge-std/Test.sol";

import { AssetRegistry } from "../../src/asset/AssetRegistry.sol";
import { ATPTypes } from "../../src/types/ATPTypes.sol";

contract AssetRegistryTest is Test {
    AssetRegistry internal registry;

    address internal constant SELLER = address(0x5E11);
    address internal constant BUYER = address(0xB0B);
    address internal constant EXTRA_ROLE_HOLDER = address(0xBAD);

    bytes32 internal constant OBJECT_REF = keccak256("asset");
    bytes32 internal constant CONFIG = keccak256("config");
    bytes32 internal constant ATOM = keccak256("atom");
    bytes32 internal assetId;

    function setUp() public {
        registry = new AssetRegistry(address(this), address(this));
        registry.grantRole(registry.RESERVER_ROLE(), address(this));
        registry.grantRole(registry.SETTLER_ROLE(), address(this));

        vm.prank(SELLER);
        assetId = registry.createAsset(OBJECT_REF, 1_000, 10, 5);
    }

    function test_UnitSemanticsAreStoredAndEnforcedPerAsset() public {
        AssetRegistry.AssetView memory asset = registry.assetOf(assetId);
        assertEq(asset.seller, SELLER);
        assertEq(asset.minimumQuantity, 10);
        assertEq(asset.quantityStep, 5);

        vm.expectRevert(abi.encodeWithSelector(AssetRegistry.InvalidQuantity.selector, 12, 10, 5));
        registry.reserve(CONFIG, ATOM, assetId, address(this), SELLER, 12);
    }

    function test_SellerNamespacePreventsObjectReferenceSquatting() public {
        address attacker = address(0xBAD);
        vm.prank(attacker);
        bytes32 attackerAssetId = registry.createAsset(OBJECT_REF, 100, 10, 5);

        assertNotEq(attackerAssetId, assetId);
        assertEq(registry.assetOf(attackerAssetId).seller, attacker);
        assertEq(registry.assetOf(assetId).seller, SELLER);
    }

    function test_ReservePreventsDoubleLockAndTracksConfig() public {
        registry.reserve(CONFIG, ATOM, assetId, address(this), SELLER, 100);

        assertEq(registry.lockedQuantity(ATOM), 100);
        assertEq(registry.activeLocksForConfig(CONFIG), 1);
        AssetRegistry.AssetView memory asset = registry.assetOf(assetId);
        assertEq(asset.available, 900);
        assertEq(asset.locked, 100);
        assertTrue(registry.conservationHolds(assetId));

        vm.expectRevert(abi.encodeWithSelector(AssetRegistry.LockAlreadyExists.selector, ATOM));
        registry.reserve(CONFIG, ATOM, assetId, address(this), SELLER, 100);
    }

    function test_SettlementRecordsAllDispositionDimensionsAndConserves() public {
        registry.reserve(CONFIG, ATOM, assetId, address(this), SELLER, 100);
        ATPTypes.SettlementDecision memory decision = _decision(40, 20, 30, 10);

        registry.settle(CONFIG, ATOM, BUYER, decision);

        AssetRegistry.AssetView memory asset = registry.assetOf(assetId);
        assertEq(asset.available, 930);
        assertEq(asset.locked, 0);
        assertEq(asset.entitled, 40);
        assertEq(asset.consumed, 20);
        assertEq(asset.burned, 10);
        assertEq(registry.entitlementOf(assetId, BUYER), 40);
        assertEq(registry.consumedFor(assetId, BUYER), 20);
        assertEq(registry.lockedQuantity(ATOM), 0);
        assertEq(registry.activeLocksForConfig(CONFIG), 0);
        assertTrue(registry.conservationHolds(assetId));
    }

    function test_DoubleSettlementReverts() public {
        registry.reserve(CONFIG, ATOM, assetId, address(this), SELLER, 100);
        ATPTypes.SettlementDecision memory decision = _decision(100, 0, 0, 0);
        registry.settle(CONFIG, ATOM, BUYER, decision);

        vm.expectRevert(abi.encodeWithSelector(AssetRegistry.LockAlreadySettled.selector, ATOM));
        registry.settle(CONFIG, ATOM, BUYER, decision);
    }

    function test_SettlementMustExactlyDistributeLockedQuantity() public {
        registry.reserve(CONFIG, ATOM, assetId, address(this), SELLER, 100);
        ATPTypes.SettlementDecision memory decision = _decision(40, 20, 30, 9);

        vm.expectRevert(
            abi.encodeWithSelector(AssetRegistry.AssetConservationViolation.selector, 100, 99)
        );
        registry.settle(CONFIG, ATOM, BUYER, decision);

        assertEq(registry.lockedQuantity(ATOM), 100);
        assertEq(registry.activeLocksForConfig(CONFIG), 1);
        assertTrue(registry.conservationHolds(assetId));
    }

    function test_SplitFragmentMustRespectImmutableMinimumAndStep() public {
        registry.reserve(CONFIG, ATOM, assetId, address(this), SELLER, 100);
        ATPTypes.SettlementDecision memory decision = _decision(95, 0, 5, 0);

        vm.expectRevert(abi.encodeWithSelector(AssetRegistry.InvalidQuantity.selector, 5, 10, 5));
        registry.settle(CONFIG, ATOM, BUYER, decision);

        assertEq(registry.lockedQuantity(ATOM), 100);
        assertEq(registry.activeLocksForConfig(CONFIG), 1);
        assertTrue(registry.conservationHolds(assetId));
    }

    function testFuzz_AnyExactDispositionPreservesConservation(
        uint16 entitledSeed,
        uint16 consumedSeed,
        uint16 unlockedSeed
    ) public {
        uint256 quantity = 1_000;
        bytes32 fuzzAsset = registry.createAssetFor(SELLER, keccak256("fuzz-asset"), quantity, 1, 1);
        registry.reserve(CONFIG, ATOM, fuzzAsset, address(this), SELLER, quantity);

        uint256 entitled = bound(entitledSeed, 0, quantity);
        uint256 consumed = bound(consumedSeed, 0, quantity - entitled);
        uint256 unlocked = bound(unlockedSeed, 0, quantity - entitled - consumed);
        uint256 burned = quantity - entitled - consumed - unlocked;

        registry.settle(CONFIG, ATOM, BUYER, _decision(entitled, consumed, unlocked, burned));

        AssetRegistry.AssetView memory asset = registry.assetOf(fuzzAsset);
        assertEq(
            asset.totalMinted,
            asset.available + asset.locked + asset.entitled + asset.consumed + asset.burned
        );
        assertTrue(registry.conservationHolds(fuzzAsset));
    }

    function test_ExtraReserverRoleCannotReserveForAtomCore() public {
        registry.grantRole(registry.RESERVER_ROLE(), EXTRA_ROLE_HOLDER);

        vm.expectRevert(
            abi.encodeWithSelector(AssetRegistry.UnauthorizedAtomCore.selector, EXTRA_ROLE_HOLDER)
        );
        vm.prank(EXTRA_ROLE_HOLDER);
        registry.reserve(
            CONFIG, keccak256("unauthorized-reserve"), assetId, address(this), SELLER, 100
        );
    }

    function test_ExtraSettlerRoleCannotSettleSnapshotOwnedByAnotherEngine() public {
        registry.reserve(CONFIG, ATOM, assetId, address(this), SELLER, 100);
        registry.grantRole(registry.SETTLER_ROLE(), EXTRA_ROLE_HOLDER);

        vm.expectRevert(
            abi.encodeWithSelector(
                AssetRegistry.UnauthorizedSettlementEngine.selector,
                address(this),
                EXTRA_ROLE_HOLDER
            )
        );
        vm.prank(EXTRA_ROLE_HOLDER);
        registry.settle(CONFIG, ATOM, BUYER, _decision(100, 0, 0, 0));

        assertEq(registry.lockedQuantity(ATOM), 100);
        assertTrue(registry.conservationHolds(assetId));
    }

    function _decision(uint256 entitled, uint256 consumed, uint256 unlocked, uint256 burned)
        private
        pure
        returns (ATPTypes.SettlementDecision memory)
    {
        return ATPTypes.SettlementDecision({
            outcome: ATPTypes.TerminalOutcome.SPLIT,
            sellerShareBps: 5_000,
            entitledToBuyer: entitled,
            consumedForBuyer: consumed,
            unlockedToSeller: unlocked,
            burned: burned,
            resolutionId: bytes32(0)
        });
    }
}
