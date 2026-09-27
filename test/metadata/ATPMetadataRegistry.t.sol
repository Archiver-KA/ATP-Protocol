// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { Test } from "forge-std/Test.sol";

import { IATPMetadataRegistry } from "../../src/interfaces/IATPMetadataRegistry.sol";
import { IAtomCore } from "../../src/interfaces/IAtomCore.sol";
import { ATPMetadataRegistry } from "../../src/metadata/ATPMetadataRegistry.sol";
import { ATPConstants } from "../../src/libraries/ATPConstants.sol";

/// @dev Deliberately exposes no Core lifecycle or token mutation selector.
contract MetadataCoreMock {
    mapping(bytes32 atomId => IAtomCore.ReceiptData projection) private _projections;
    bool public rejectReads;

    error ProjectionUnavailable();

    function setProjection(bytes32 atomId, IAtomCore.ReceiptData calldata projection) external {
        _projections[atomId] = projection;
    }

    function setRejectReads(bool reject) external {
        rejectReads = reject;
    }

    function receiptData(bytes32 atomId) external view returns (IAtomCore.ReceiptData memory) {
        if (rejectReads) revert ProjectionUnavailable();
        return _projections[atomId];
    }
}

contract MetadataPublishingRoot {
    function publish(
        ATPMetadataRegistry registry,
        bytes32 atomId,
        uint64 previousRevision,
        IATPMetadataRegistry.MetadataInput calldata input
    ) external returns (uint64) {
        return registry.publish(atomId, previousRevision, input);
    }
}

contract ATPMetadataRegistryTest is Test {
    MetadataCoreMock private core;
    ATPMetadataRegistry private registry;

    address private constant BUYER = address(0xB0B);
    address private constant SELLER = address(0x5E11);
    address private constant OUTSIDER = address(0xBAD);
    bytes32 private constant ATOM = keccak256("metadata-atom");
    bytes32 private constant OTHER_ATOM = keccak256("other-metadata-atom");
    bytes32 private constant OBJECT = keccak256("stable-commercial-object");
    bytes32 private constant ASSET = keccak256("asset-registry-identity");
    bytes32 private constant CONFIG = keccak256("metadata-config");
    bytes32 private constant DECISION = keccak256("final-decision");

    function setUp() public {
        vm.warp(1_000);
        core = new MetadataCoreMock();
        registry = new ATPMetadataRegistry(address(core));
        core.setProjection(ATOM, _projection(ATOM));
        core.setProjection(OTHER_ATOM, _projection(OTHER_ATOM));
    }

    function testCanonicalKeySeparatesChainCoreAndAtom() public view {
        bytes32 key = registry.atomKey(ATOM);
        assertEq(key, keccak256(abi.encode(block.chainid, address(core), ATOM)));
        assertNotEq(key, registry.atomKeyFor(block.chainid + 1, address(core), ATOM));
        assertNotEq(key, registry.atomKeyFor(block.chainid, OUTSIDER, ATOM));
        assertNotEq(key, registry.atomKey(OTHER_ATOM));
        assertEq(address(registry.atomCore()), address(core));
        assertEq(registry.protocolVersion(), ATPConstants.PROTOCOL_VERSION);
    }

    function testOutsiderCannotPoisonUnpublishedRootNamespaces() public {
        IATPMetadataRegistry.MetadataInput memory input = _input();
        vm.prank(OUTSIDER);
        vm.expectRevert(
            abi.encodeWithSelector(ATPMetadataRegistry.UnauthorizedPublisher.selector, OUTSIDER)
        );
        registry.publish(ATOM, 0, input);

        assertEq(registry.latestRevision(registry.atomKey(ATOM), BUYER), 0);
        assertEq(registry.latestRevision(registry.atomKey(ATOM), SELLER), 0);
        assertEq(registry.latestRevision(registry.atomKey(ATOM), OUTSIDER), 0);
        assertEq(registry.latestMetadata(ATOM, BUYER).revision, 0);
        assertEq(registry.latestMetadata(ATOM, BUYER).metadataURI, "");
    }

    function testPublicationLinksCoreFactsWithoutTreatingRWAAsVerified() public {
        IATPMetadataRegistry.MetadataInput memory input = _input();
        // A different chain and an address with no code are valid publisher assertions.
        input.rwaBinding = _binding();
        input.parentAtomKeys = new bytes32[](2);
        input.parentAtomKeys[0] = registry.atomKeyFor(1, address(0xCAFE), OTHER_ATOM);
        input.parentAtomKeys[1] = registry.atomKey(OTHER_ATOM);

        vm.prank(BUYER);
        assertEq(registry.publish(ATOM, 0, input), 1);
        IATPMetadataRegistry.MetadataRecord memory record = registry.latestMetadata(ATOM, BUYER);
        assertEq(record.atomKey, registry.atomKey(ATOM));
        assertEq(record.atomId, ATOM);
        assertEq(record.configId, CONFIG);
        assertEq(record.objectRef, OBJECT);
        assertEq(record.assetId, ASSET);
        assertEq(record.decisionHash, DECISION);
        assertEq(record.finalizedAt, 500);
        assertEq(record.publisher, BUYER);
        assertEq(record.publishedAt, 1_000);
        assertEq(record.schemaVersion, 1);
        assertEq(record.contentDigest, input.contentDigest);
        assertEq(record.previousContentDigest, bytes32(0));
        assertEq(record.metadataURI, input.metadataURI);
        assertEq(record.parentAtomKeys, input.parentAtomKeys);
        assertEq(record.rwaBinding.chainId, input.rwaBinding.chainId);
        assertEq(record.rwaBinding.tokenContract, input.rwaBinding.tokenContract);
        assertEq(record.rwaBinding.tokenId, 0);
        assertEq(record.rwaBinding.lotRef, input.rwaBinding.lotRef);
        assertEq(core.receiptData(ATOM).decisionHash, DECISION);
    }

    function testBuyerAndSellerNamespacesAreIndependent() public {
        IATPMetadataRegistry.MetadataInput memory buyerInput = _input();
        buyerInput.rwaBinding = _binding();
        vm.prank(BUYER);
        registry.publish(ATOM, 0, buyerInput);

        IATPMetadataRegistry.MetadataInput memory sellerInput = _input();
        sellerInput.metadataURI = "ipfs://seller-assertions";
        sellerInput.contentDigest = keccak256("seller content");
        sellerInput.rwaBinding = _binding();
        sellerInput.rwaBinding.tokenId = 99;
        vm.prank(SELLER);
        registry.publish(ATOM, 0, sellerInput);

        assertEq(registry.latestMetadata(ATOM, BUYER).contentDigest, buyerInput.contentDigest);
        assertEq(registry.latestMetadata(ATOM, SELLER).contentDigest, sellerInput.contentDigest);
        assertEq(registry.rwaBindingOf(OBJECT, BUYER).tokenId, 0);
        assertEq(registry.rwaBindingOf(OBJECT, SELLER).tokenId, 99);
    }

    function testAwardPublicationBindsFinalDecisionWithoutAuthorityReadback() public {
        // This Core mock has no config/ACM/authority selectors: publication uses finality only.
        IAtomCore.ReceiptData memory projection = _projection(ATOM);
        projection.route = IAtomCore.FinalizationRoute.DISPUTE_ARBITRATION_AWARD;
        projection.disputeOpened = true;
        projection.openedBy = SELLER;
        projection.evidenceHash = keccak256("award evidence");
        projection.caseNonce = 1;
        projection.caseTraceSequence = 3;
        projection.caseTraceRoot = keccak256("award trace");
        core.setProjection(ATOM, projection);
        IATPMetadataRegistry.MetadataInput memory input = _input();
        input.schemaVersion = 2;
        input.contentDigest = keccak256("award provenance document");
        vm.prank(SELLER);
        registry.publish(ATOM, 0, input);
        IATPMetadataRegistry.MetadataRecord memory record = registry.latestMetadata(ATOM, SELLER);
        assertEq(record.decisionHash, projection.decisionHash);
        assertEq(record.schemaVersion, 2);
        assertEq(record.contentDigest, input.contentDigest);
        assertEq(record.publisher, SELLER);
        assertTrue(core.receiptData(ATOM).finalized);
        assertEq(core.receiptData(ATOM).caseTraceRoot, projection.caseTraceRoot);
    }

    function testRevisionsAppendWithOptimisticGuardAndPreserveHistory() public {
        IATPMetadataRegistry.MetadataInput memory first = _input();
        vm.prank(BUYER);
        registry.publish(ATOM, 0, first);

        IATPMetadataRegistry.MetadataInput memory second = _input();
        second.metadataURI = "https://publisher.example/atom/revision-2.json";
        second.contentDigest = keccak256("revision two exact bytes");
        second.schemaVersion = 2;
        vm.prank(BUYER);
        vm.expectRevert(
            abi.encodeWithSelector(
                ATPMetadataRegistry.UnexpectedRevision.selector, uint64(0), uint64(1)
            )
        );
        registry.publish(ATOM, 0, second);

        vm.warp(1_001);
        vm.prank(BUYER);
        assertEq(registry.publish(ATOM, 1, second), 2);
        bytes32 key = registry.atomKey(ATOM);
        IATPMetadataRegistry.MetadataRecord memory oldRecord = registry.metadataAt(key, BUYER, 1);
        IATPMetadataRegistry.MetadataRecord memory latest = registry.latestMetadata(ATOM, BUYER);
        assertEq(oldRecord.contentDigest, first.contentDigest);
        assertEq(oldRecord.metadataURI, first.metadataURI);
        assertEq(oldRecord.publishedAt, 1_000);
        assertEq(latest.contentDigest, second.contentDigest);
        assertEq(latest.previousContentDigest, first.contentDigest);
        assertEq(latest.schemaVersion, 2);
        assertEq(latest.publishedAt, 1_001);
        assertEq(latest.revision, 2);
    }

    function testStableObjectBindingCannotChangeThroughAnotherAtom() public {
        IATPMetadataRegistry.MetadataInput memory input = _input();
        input.rwaBinding = _binding();
        vm.prank(BUYER);
        registry.publish(ATOM, 0, input);

        vm.prank(BUYER);
        registry.publish(OTHER_ATOM, 0, input);
        input.rwaBinding.lotRef = keccak256("different-lot");
        vm.prank(BUYER);
        vm.expectRevert(
            abi.encodeWithSelector(ATPMetadataRegistry.ImmutableRWABinding.selector, OBJECT, BUYER)
        );
        registry.publish(OTHER_ATOM, 1, input);
        assertEq(registry.latestMetadata(OTHER_ATOM, BUYER).revision, 1);
        assertEq(registry.rwaBindingOf(OBJECT, BUYER).lotRef, _binding().lotRef);
    }

    function testRWAFirstBindingMayFollowUnboundMetadataButCannotBeCleared() public {
        IATPMetadataRegistry.MetadataInput memory input = _input();
        vm.prank(BUYER);
        registry.publish(ATOM, 0, input);
        assertEq(registry.rwaBindingOf(OBJECT, BUYER).tokenContract, address(0));

        input.rwaBinding = _binding();
        vm.prank(BUYER);
        registry.publish(ATOM, 1, input);
        delete input.rwaBinding;
        vm.prank(BUYER);
        vm.expectRevert(
            abi.encodeWithSelector(ATPMetadataRegistry.ImmutableRWABinding.selector, OBJECT, BUYER)
        );
        registry.publish(ATOM, 2, input);
        assertEq(
            registry.metadataAt(registry.atomKey(ATOM), BUYER, 1).rwaBinding.tokenContract,
            address(0)
        );
        assertEq(registry.latestMetadata(ATOM, BUYER).revision, 2);
    }

    function testParentKeysAreBoundedUniqueNonzeroAndNotSelf() public {
        IATPMetadataRegistry.MetadataInput memory input = _input();
        input.parentAtomKeys = new bytes32[](17);
        vm.prank(BUYER);
        vm.expectRevert(abi.encodeWithSelector(ATPMetadataRegistry.TooManyParents.selector, 17));
        registry.publish(ATOM, 0, input);

        input.parentAtomKeys = new bytes32[](1);
        vm.prank(BUYER);
        vm.expectRevert(
            abi.encodeWithSelector(ATPMetadataRegistry.InvalidParentAtomKey.selector, bytes32(0))
        );
        registry.publish(ATOM, 0, input);

        input.parentAtomKeys[0] = registry.atomKey(ATOM);
        vm.prank(BUYER);
        vm.expectRevert(
            abi.encodeWithSelector(
                ATPMetadataRegistry.InvalidParentAtomKey.selector, input.parentAtomKeys[0]
            )
        );
        registry.publish(ATOM, 0, input);

        input.parentAtomKeys = new bytes32[](2);
        input.parentAtomKeys[0] = registry.atomKey(OTHER_ATOM);
        input.parentAtomKeys[1] = input.parentAtomKeys[0];
        vm.prank(BUYER);
        vm.expectRevert(
            abi.encodeWithSelector(
                ATPMetadataRegistry.DuplicateParentAtomKey.selector, input.parentAtomKeys[0]
            )
        );
        registry.publish(ATOM, 0, input);

        input.parentAtomKeys = new bytes32[](16);
        for (uint256 i; i < 16; ++i) {
            input.parentAtomKeys[i] = registry.atomKeyFor(1, address(core), bytes32(i + 1));
        }
        vm.prank(BUYER);
        registry.publish(ATOM, 0, input);
        assertEq(registry.latestMetadata(ATOM, BUYER).parentAtomKeys.length, 16);
    }

    function testURIAndDigestAndSchemaRequireExplicitBoundedValues() public {
        IATPMetadataRegistry.MetadataInput memory input = _input();
        input.metadataURI = "";
        vm.prank(BUYER);
        vm.expectRevert(abi.encodeWithSelector(ATPMetadataRegistry.InvalidMetadataURI.selector, 0));
        registry.publish(ATOM, 0, input);

        input.metadataURI = string(new bytes(2049));
        vm.prank(BUYER);
        vm.expectRevert(
            abi.encodeWithSelector(ATPMetadataRegistry.InvalidMetadataURI.selector, 2049)
        );
        registry.publish(ATOM, 0, input);

        input.metadataURI = "ipfs://metadata";
        input.contentDigest = bytes32(0);
        vm.prank(BUYER);
        vm.expectRevert(ATPMetadataRegistry.InvalidContentDigest.selector);
        registry.publish(ATOM, 0, input);

        input.contentDigest = keccak256("metadata bytes");
        input.schemaVersion = 0;
        vm.prank(BUYER);
        vm.expectRevert(ATPMetadataRegistry.InvalidSchemaVersion.selector);
        registry.publish(ATOM, 0, input);
        assertEq(registry.latestRevision(registry.atomKey(ATOM), BUYER), 0);
    }

    function testMalformedRWABindingsCannotPartiallyCommit() public {
        IATPMetadataRegistry.MetadataInput memory input = _input();
        input.rwaBinding.tokenId = 1;
        vm.prank(BUYER);
        vm.expectRevert(ATPMetadataRegistry.InvalidRWABinding.selector);
        registry.publish(ATOM, 0, input);

        input.rwaBinding = _binding();
        input.rwaBinding.chainId = 0;
        vm.prank(BUYER);
        vm.expectRevert(ATPMetadataRegistry.InvalidRWABinding.selector);
        registry.publish(ATOM, 0, input);
        assertEq(registry.latestRevision(registry.atomKey(ATOM), BUYER), 0);
        assertEq(registry.rwaBindingOf(OBJECT, BUYER).tokenContract, address(0));
    }

    function testCannotPublishBeforeFinalityOrAgainstMismatchedProjection() public {
        IATPMetadataRegistry.MetadataInput memory input = _input();
        IAtomCore.ReceiptData memory projection = _projection(ATOM);
        projection.finalized = false;
        core.setProjection(ATOM, projection);
        vm.prank(BUYER);
        vm.expectRevert(abi.encodeWithSelector(ATPMetadataRegistry.AtomNotFinalized.selector, ATOM));
        registry.publish(ATOM, 0, input);

        projection.finalized = true;
        projection.atomId = OTHER_ATOM;
        core.setProjection(ATOM, projection);
        vm.prank(BUYER);
        vm.expectRevert(
            abi.encodeWithSelector(ATPMetadataRegistry.InvalidCoreProjection.selector, ATOM)
        );
        registry.publish(ATOM, 0, input);

        projection = _projection(ATOM);
        projection.objectRef = bytes32(0);
        core.setProjection(ATOM, projection);
        vm.prank(BUYER);
        vm.expectRevert(
            abi.encodeWithSelector(ATPMetadataRegistry.InvalidCoreProjection.selector, ATOM)
        );
        registry.publish(ATOM, 0, input);
        assertEq(registry.latestRevision(registry.atomKey(ATOM), BUYER), 0);
    }

    function testContractRootCanPublishThroughItsOwnCall() public {
        MetadataPublishingRoot root = new MetadataPublishingRoot();
        IAtomCore.ReceiptData memory projection = _projection(ATOM);
        projection.rootBuyer = address(root);
        core.setProjection(ATOM, projection);
        assertEq(root.publish(registry, ATOM, 0, _input()), 1);
        assertEq(registry.latestMetadata(ATOM, address(root)).publisher, address(root));
        assertEq(registry.latestMetadata(ATOM, BUYER).revision, 0);
    }

    function testUnavailableCoreBlocksOnlyPublicationAndDoesNotEraseHistory() public {
        vm.prank(BUYER);
        registry.publish(ATOM, 0, _input());
        core.setRejectReads(true);
        vm.prank(BUYER);
        vm.expectRevert(MetadataCoreMock.ProjectionUnavailable.selector);
        registry.publish(ATOM, 1, _input());
        assertEq(registry.latestMetadata(ATOM, BUYER).revision, 1);
        core.setRejectReads(false);
        assertTrue(core.receiptData(ATOM).finalized);
        assertEq(core.receiptData(ATOM).decisionHash, DECISION);
    }

    function testMissingRevisionAndInvalidConstructorFailExplicitly() public {
        bytes32 key = registry.atomKey(ATOM);
        vm.expectRevert(
            abi.encodeWithSelector(
                ATPMetadataRegistry.MetadataNotFound.selector, key, BUYER, uint64(0)
            )
        );
        registry.metadataAt(key, BUYER, 0);
        vm.expectRevert(
            abi.encodeWithSelector(
                ATPMetadataRegistry.MetadataNotFound.selector, key, BUYER, uint64(1)
            )
        );
        registry.metadataAt(key, BUYER, 1);
        vm.expectRevert(ATPMetadataRegistry.ZeroAddress.selector);
        new ATPMetadataRegistry(address(0));
        vm.expectRevert(
            abi.encodeWithSelector(ATPMetadataRegistry.InvalidModule.selector, OUTSIDER)
        );
        new ATPMetadataRegistry(OUTSIDER);
        vm.expectRevert(ATPMetadataRegistry.InvalidAtomId.selector);
        registry.publish(bytes32(0), 0, _input());
    }

    function _projection(bytes32 atomId) private pure returns (IAtomCore.ReceiptData memory data) {
        data.atomId = atomId;
        data.configId = CONFIG;
        data.rootBuyer = BUYER;
        data.rootSeller = SELLER;
        data.objectRef = OBJECT;
        data.assetId = ASSET;
        data.decisionHash = DECISION;
        data.finalizedAt = 500;
        data.finalized = true;
    }

    function _input() private pure returns (IATPMetadataRegistry.MetadataInput memory input) {
        input.metadataURI = "ipfs://immutable-metadata-content";
        input.contentDigest = keccak256("exact metadata content bytes");
        input.schemaVersion = 1;
        input.parentAtomKeys = new bytes32[](0);
    }

    function _binding() private pure returns (IATPMetadataRegistry.RWABinding memory binding) {
        binding.chainId = 8453;
        binding.tokenContract = address(0x1234);
        binding.tokenId = 0;
        binding.lotRef = keccak256("publisher-asserted-lot");
    }
}
