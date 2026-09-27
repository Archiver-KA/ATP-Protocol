// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { Test } from "forge-std/Test.sol";
import { StdInvariant } from "forge-std/StdInvariant.sol";

import { AssetRegistry } from "../../src/asset/AssetRegistry.sol";
import { ATPTypes } from "../../src/types/ATPTypes.sol";

contract AssetRegistryHandler is Test {
    bytes32 public constant CONFIG_ID = keccak256("INVARIANT_CONFIG");
    bytes32 internal constant OBJECT_REF = keccak256("INVARIANT_ASSET");
    address internal constant BUYER = address(0xB0B);

    AssetRegistry internal registry;
    bytes32 public assetId;
    uint256 internal nextAtomNonce;
    uint256 public openLocks;

    bytes32[] private atoms;
    mapping(bytes32 atomId => bool open) private isOpen;

    function initialize(AssetRegistry registry_) external {
        if (address(registry) != address(0)) return;
        registry = registry_;
        assetId = registry.createAsset(OBJECT_REF, 1_000_000, 1, 1);
    }

    function increaseInventory(uint96 quantitySeed) external {
        uint256 quantity = bound(uint256(quantitySeed), 1, 10_000);
        registry.increaseInventory(assetId, quantity);
    }

    function reserve(uint96 quantitySeed) external {
        AssetRegistry.AssetView memory asset = registry.assetOf(assetId);
        if (asset.available == 0) return;
        uint256 maximum = asset.available < 10_000 ? asset.available : 10_000;
        uint256 quantity = bound(uint256(quantitySeed), 1, maximum);
        bytes32 atomId = keccak256(abi.encode("INVARIANT_ATOM", nextAtomNonce++));

        registry.reserve(CONFIG_ID, atomId, assetId, address(this), address(this), quantity);
        atoms.push(atomId);
        isOpen[atomId] = true;
        openLocks += 1;
    }

    function settle(uint256 atomSeed, uint8 dispositionSeed) external {
        if (atoms.length == 0) return;
        bytes32 atomId = atoms[atomSeed % atoms.length];
        if (!isOpen[atomId]) return;
        uint256 quantity = registry.lockedQuantity(atomId);
        if (quantity == 0) return;

        ATPTypes.SettlementDecision memory decision = ATPTypes.SettlementDecision({
            outcome: ATPTypes.TerminalOutcome.SPLIT,
            sellerShareBps: 5_000,
            entitledToBuyer: dispositionSeed % 4 == 0 ? quantity : 0,
            consumedForBuyer: dispositionSeed % 4 == 1 ? quantity : 0,
            unlockedToSeller: dispositionSeed % 4 == 2 ? quantity : 0,
            burned: dispositionSeed % 4 == 3 ? quantity : 0,
            resolutionId: keccak256(abi.encode("INVARIANT_SETTLEMENT", atomId))
        });
        registry.settle(CONFIG_ID, atomId, BUYER, decision);
        isOpen[atomId] = false;
        openLocks -= 1;
    }
}

contract AssetConservationInvariantTest is StdInvariant, Test {
    AssetRegistry private registry;
    AssetRegistryHandler private handler;

    function setUp() public {
        handler = new AssetRegistryHandler();
        registry = new AssetRegistry(address(this), address(handler));
        registry.grantRole(registry.RESERVER_ROLE(), address(handler));
        registry.grantRole(registry.SETTLER_ROLE(), address(handler));
        handler.initialize(registry);
        targetContract(address(handler));
    }

    function invariant_TotalInventoryIsAlwaysConserved() public view {
        assertTrue(registry.conservationHolds(handler.assetId()));
    }

    function invariant_OpenLockCounterMatchesConfigUsage() public view {
        assertEq(registry.activeLocksForConfig(handler.CONFIG_ID()), handler.openLocks());
    }
}
