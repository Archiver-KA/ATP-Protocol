// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { Test } from "forge-std/Test.sol";
import { IERC721Errors } from "openzeppelin-contracts/interfaces/draft-IERC6093.sol";

import { IArbitrationCaseManager } from "../../src/interfaces/IArbitrationCaseManager.sol";
import { IAtomCore } from "../../src/interfaces/IAtomCore.sol";
import { IATPMetadataRegistry } from "../../src/interfaces/IATPMetadataRegistry.sol";
import { ATPMetadataRegistry } from "../../src/metadata/ATPMetadataRegistry.sol";
import { ATPReceipt, IERC5192 } from "../../src/receipt/ATPReceipt.sol";
import { ATPTypes } from "../../src/types/ATPTypes.sol";
import { ATPConstants } from "../../src/libraries/ATPConstants.sol";

contract ReceiptCoreMock is IAtomCore {
    mapping(bytes32 atomId => ReceiptData data) private _data;

    function setReceiptData(bytes32 atomId, ReceiptData calldata data) external {
        _data[atomId] = data;
    }

    function executeTimeout(bytes32) external pure returns (bool) {
        return true;
    }

    function finalizeDisputeByConsensus(
        bytes32,
        IArbitrationCaseManager.ConsensusRoute,
        ATPTypes.SettlementDecision calldata,
        bytes32,
        bytes32,
        uint64,
        IArbitrationCaseManager.SignerSignature calldata,
        IArbitrationCaseManager.SignerSignature calldata
    ) external { }

    function finalizeDisputeByAward(
        bytes32,
        ATPTypes.SettlementDecision calldata,
        bytes32,
        bytes32,
        uint64,
        bytes calldata
    ) external { }

    function isValidResolutionDecision(bytes32, ATPTypes.SettlementDecision calldata)
        external
        pure
        returns (bool)
    {
        return false;
    }

    function hashSettlementDecision(ATPTypes.SettlementDecision calldata decision)
        external
        pure
        returns (bytes32)
    {
        return keccak256(abi.encode(decision));
    }

    function receiptData(bytes32 atomId) external view returns (ReceiptData memory) {
        return _data[atomId];
    }
}

/// @dev An ERC-1271 root that deliberately does not implement IERC721Receiver.
contract NonReceiver1271Root {
    function isValidSignature(bytes32, bytes calldata) external pure returns (bytes4) {
        return 0x1626ba7e;
    }

    fallback() external {
        revert("NO_CALLBACKS");
    }
}

contract ATPReceiptBurnHarness is ATPReceipt {
    constructor(address atomCore_) ATPReceipt(atomCore_, address(0)) { }

    function burn(uint256 tokenId) external {
        _burn(tokenId);
    }
}

contract UnavailableMetadata {
    IAtomCore public immutable atomCore;

    constructor(IAtomCore core) {
        atomCore = core;
    }

    function latestMetadata(bytes32, address)
        external
        pure
        returns (IATPMetadataRegistry.MetadataRecord memory)
    {
        revert("METADATA_UNAVAILABLE");
    }
}

contract ATPReceiptTest is Test {
    ReceiptCoreMock private core;
    ATPReceipt private receipt;

    address private constant ROOT_BUYER = address(0xB0B);
    address private constant ROOT_SELLER = address(0x5E11);
    address private constant KEEPER = address(0xB07);
    address private constant RECIPIENT = address(0xCAFE);
    bytes32 private constant ATOM_ID = keccak256("finalized-atom");
    bytes32 private constant CONFIG_ID = keccak256("config-v2.1");
    bytes32 private constant OBJECT_REF = keccak256("asset/SINERA/42");
    bytes32 private constant ASSET_ID = keccak256("asset-id");
    bytes32 private constant RELEASE_ID = keccak256("ATP_RELEASE");

    function setUp() public {
        core = new ReceiptCoreMock();
        receipt = new ATPReceipt(address(core), address(0));
    }

    function testProtocolVersionBindingAndSoulboundInterface() public view {
        assertEq(receipt.protocolVersion(), ATPConstants.PROTOCOL_VERSION);
        assertEq(address(receipt.atomCore()), address(core));
        assertTrue(receipt.SOULBOUND());
        assertTrue(receipt.supportsInterface(type(IERC5192).interfaceId));
    }

    function testTokenURIUsesSnapshotAndCanonicalKeyWithoutMetadata() public {
        core.setReceiptData(ATOM_ID, _nonDisputeData(ROOT_BUYER));
        uint256 id = receipt.claim(ATOM_ID);
        // Display remains based on the receipt snapshot even if a mock Core changes afterwards.
        core.setReceiptData(ATOM_ID, _nonDisputeData(RECIPIENT));
        string memory json = _decodeURI(receipt.tokenURI(id));
        assertEq(
            vm.parseJsonString(json, ".coreVerified.atomKey"),
            vm.toString(keccak256(abi.encode(block.chainid, address(core), ATOM_ID)))
        );
        assertEq(
            vm.parseJsonString(json, ".coreVerified.rootBuyer"),
            vm.toLowercase(vm.toString(ROOT_BUYER))
        );
        assertEq(vm.parseJsonString(json, ".coreVerified.quantity"), "42");
        assertEq(
            vm.parseJsonUint(json, ".coreVerified.route"),
            uint256(IAtomCore.FinalizationRoute.ACTIVE_TIMEOUT)
        );
        assertEq(vm.parseJson(json, ".publisherAssertions"), abi.encode(bytes32(0)));
        vm.expectRevert(
            abi.encodeWithSelector(IERC721Errors.ERC721NonexistentToken.selector, uint256(123))
        );
        receipt.tokenURI(123);
    }

    function testTokenURILabelsBuyerPublicationAndNeverInterpolatesUntrustedURI() public {
        ATPMetadataRegistry metadata = new ATPMetadataRegistry(address(core));
        ATPReceipt linked = new ATPReceipt(address(core), address(metadata));
        core.setReceiptData(ATOM_ID, _nonDisputeData(ROOT_BUYER));
        IATPMetadataRegistry.MetadataInput memory input;
        // Even invalid UTF-8 and JSON-looking bytes cannot inject Core facts into tokenURI.
        input.metadataURI =
            string(abi.encodePacked("ipfs://a\"},\"coreVerified\":{}", bytes1(0xff)));
        input.contentDigest = keccak256("exact content bytes");
        input.schemaVersion = 1;
        vm.prank(ROOT_BUYER);
        metadata.publish(ATOM_ID, 0, input);
        input.contentDigest = keccak256("seller assertions");
        vm.prank(ROOT_SELLER);
        metadata.publish(ATOM_ID, 0, input);
        uint256 id = linked.claim(ATOM_ID);
        string memory json = _decodeURI(linked.tokenURI(id));
        assertEq(
            vm.parseJsonString(json, ".publisherAssertions.publisher"),
            vm.toLowercase(vm.toString(ROOT_BUYER))
        );
        assertEq(
            vm.parseJsonString(json, ".publisherAssertions.metadataDigest"),
            vm.toString(keccak256("exact content bytes"))
        );
        assertEq(vm.parseJsonString(json, ".publisherAssertions.revision"), "1");
        assertFalse(vm.keyExistsJson(json, ".publisherAssertions.metadataURI"));
        assertEq(metadata.latestMetadata(ATOM_ID, ROOT_BUYER).metadataURI, input.metadataURI);
        input.contentDigest = keccak256("second buyer content");
        input.schemaVersion = 2;
        vm.prank(ROOT_BUYER);
        metadata.publish(ATOM_ID, 1, input);
        json = _decodeURI(linked.tokenURI(id));
        assertEq(vm.parseJsonString(json, ".publisherAssertions.revision"), "2");
        assertEq(vm.parseJsonUint(json, ".publisherAssertions.schemaVersion"), 2);
        assertEq(linked.receiptOf(id).objectRef, OBJECT_REF);
    }

    function testMetadataFailureCannotBlockClaimAndFallsBackToCoreFacts() public {
        UnavailableMetadata unavailable = new UnavailableMetadata(core);
        ATPReceipt linked = new ATPReceipt(address(core), address(unavailable));
        core.setReceiptData(ATOM_ID, _nonDisputeData(ROOT_BUYER));
        uint256 id = linked.claim(ATOM_ID);
        assertEq(linked.ownerOf(id), ROOT_BUYER);
        string memory json = _decodeURI(linked.tokenURI(id));
        assertEq(vm.parseJsonString(json, ".coreVerified.objectRef"), vm.toString(OBJECT_REF));
        assertEq(vm.parseJson(json, ".publisherAssertions"), abi.encode(bytes32(0)));
        ATPMetadataRegistry wrong = new ATPMetadataRegistry(address(new ReceiptCoreMock()));
        vm.expectRevert(abi.encodeWithSelector(ATPReceipt.InvalidModule.selector, address(wrong)));
        new ATPReceipt(address(core), address(wrong));
    }

    function _decodeURI(string memory uri) private pure returns (string memory) {
        bytes memory encoded = bytes(uri);
        bytes memory alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        bytes memory decoded = new bytes(encoded.length);
        uint256 value;
        uint256 bits;
        uint256 length;
        // The data:application/json;base64, prefix is 29 bytes.
        require(encoded.length > 29);
        for (uint256 i = 29; i < encoded.length && encoded[i] != "="; ++i) {
            uint256 digit;
            while (digit < 64 && alphabet[digit] != encoded[i]) ++digit;
            require(digit < 64);
            value = (value << 6) | digit;
            bits += 6;
            if (bits >= 8) {
                bits -= 8;
                decoded[length++] = bytes1(uint8(value >> bits));
            }
            value &= (1 << bits) - 1;
        }
        assembly ("memory-safe") { mstore(decoded, length) }
        return string(decoded);
    }

    function testPermissionlessClaimSnapshotsFullNonDisputeProjection() public {
        IAtomCore.ReceiptData memory data = _nonDisputeData(ROOT_BUYER);
        core.setReceiptData(ATOM_ID, data);

        vm.prank(KEEPER);
        uint256 tokenId = receipt.claim(ATOM_ID);
        ATPReceipt.ReceiptRecord memory stored = receipt.receiptOf(tokenId);

        assertEq(receipt.ownerOf(tokenId), ROOT_BUYER);
        assertTrue(receipt.locked(tokenId));
        assertEq(stored.atomId, ATOM_ID);
        assertEq(stored.configId, CONFIG_ID);
        assertEq(stored.rootBuyer, ROOT_BUYER);
        assertEq(stored.rootSeller, ROOT_SELLER);
        assertEq(stored.objectRef, OBJECT_REF);
        assertEq(stored.assetId, ASSET_ID);
        assertEq(stored.quantity, 42);
        assertEq(uint8(stored.openingMode), uint8(ATPTypes.DisputeOpeningMode.EITHER_ROOT));
        assertFalse(stored.disputeOpened);
        assertEq(uint8(stored.route), uint8(IAtomCore.FinalizationRoute.ACTIVE_TIMEOUT));
        assertEq(stored.finalizedBy, KEEPER);
        assertEq(uint8(stored.outcome), uint8(ATPTypes.TerminalOutcome.RELEASE));
        assertEq(stored.sellerShareBps, 10_000);
        assertEq(stored.decisionHash, data.decisionHash);
        assertEq(stored.resolutionId, RELEASE_ID);
        assertEq(stored.finalizedAt, 1_234);
        assertEq(stored.openedBy, address(0));
        assertEq(stored.caseNonce, 0);
        assertEq(stored.evidenceHash, bytes32(0));
        assertEq(stored.caseTraceSequence, 0);
        assertEq(stored.caseTraceRoot, bytes32(0));
    }

    function testClaimSnapshotsConsumedDisputeTrace() public {
        IAtomCore.ReceiptData memory data = _nonDisputeData(ROOT_BUYER);
        data.disputeOpened = true;
        data.openedBy = ROOT_SELLER;
        data.route = IAtomCore.FinalizationRoute.DISPUTE_BUYER_SELLER;
        data.finalizedBy = address(0xBEEF);
        data.outcome = ATPTypes.TerminalOutcome.SPLIT;
        data.sellerShareBps = 6_000;
        data.evidenceHash = keccak256("evidence");
        data.resolutionId = keccak256("resolution");
        data.caseNonce = 1;
        data.caseTraceSequence = 4;
        data.caseTraceRoot = keccak256("ordered-trace");
        core.setReceiptData(ATOM_ID, data);

        ATPReceipt.ReceiptRecord memory stored = receipt.receiptOf(receipt.claim(ATOM_ID));
        assertTrue(stored.disputeOpened);
        assertEq(stored.openedBy, ROOT_SELLER);
        assertEq(uint8(stored.route), uint8(IAtomCore.FinalizationRoute.DISPUTE_BUYER_SELLER));
        assertEq(stored.evidenceHash, data.evidenceHash);
        assertEq(stored.caseNonce, 1);
        assertEq(stored.caseTraceSequence, 4);
        assertEq(stored.caseTraceRoot, data.caseTraceRoot);
    }

    function testCanonicalZeroAndDisputeCoherenceAreFailClosed() public {
        IAtomCore.ReceiptData memory data = _nonDisputeData(ROOT_BUYER);
        data.evidenceHash = keccak256("must-be-zero");
        core.setReceiptData(ATOM_ID, data);
        vm.expectRevert(abi.encodeWithSelector(ATPReceipt.InvalidReceiptData.selector, ATOM_ID));
        receipt.claim(ATOM_ID);

        data = _nonDisputeData(ROOT_BUYER);
        data.disputeOpened = true;
        data.openedBy = ROOT_BUYER;
        data.route = IAtomCore.FinalizationRoute.DISPUTE_BUYER_SELLER;
        data.evidenceHash = keccak256("evidence");
        data.caseNonce = 1;
        data.caseTraceSequence = 0;
        data.caseTraceRoot = keccak256("trace");
        core.setReceiptData(ATOM_ID, data);
        vm.expectRevert(abi.encodeWithSelector(ATPReceipt.InvalidReceiptData.selector, ATOM_ID));
        receipt.claim(ATOM_ID);
    }

    function testAwardReceiptPreservesTraceAndRelayerWithoutMetadataDependency() public {
        UnavailableMetadata unavailable = new UnavailableMetadata(core);
        ATPReceipt linked = new ATPReceipt(address(core), address(unavailable));
        IAtomCore.ReceiptData memory data = _nonDisputeData(ROOT_BUYER);
        data.disputeOpened = true;
        data.openedBy = ROOT_SELLER;
        data.route = IAtomCore.FinalizationRoute.DISPUTE_ARBITRATION_AWARD;
        data.finalizedBy = KEEPER;
        data.outcome = ATPTypes.TerminalOutcome.SPLIT;
        data.sellerShareBps = 6_000;
        data.evidenceHash = keccak256("award evidence");
        data.resolutionId = keccak256("independent award identifier");
        data.caseNonce = 1;
        data.caseTraceSequence = 3;
        data.caseTraceRoot = keccak256("trace committing committee authority and proof");
        core.setReceiptData(ATOM_ID, data);
        uint256 tokenId = linked.claim(ATOM_ID);
        core.setReceiptData(ATOM_ID, _nonDisputeData(RECIPIENT));

        assertEq(linked.ownerOf(tokenId), ROOT_BUYER);
        string memory json = _decodeURI(linked.tokenURI(tokenId));
        assertEq(vm.parseJsonUint(json, ".coreVerified.route"), 9);
        assertEq(
            vm.parseJsonString(json, ".coreVerified.evidenceHash"), vm.toString(data.evidenceHash)
        );
        assertEq(
            vm.parseJsonString(json, ".coreVerified.resolutionId"), vm.toString(data.resolutionId)
        );
        assertEq(
            vm.parseJsonString(json, ".coreVerified.finalizedBy"),
            vm.toLowercase(vm.toString(KEEPER))
        );
        assertEq(vm.parseJsonString(json, ".coreVerified.caseNonce"), "1");
        assertEq(vm.parseJsonString(json, ".coreVerified.caseTraceSequence"), "3");
        assertEq(
            vm.parseJsonString(json, ".coreVerified.caseTraceRoot"), vm.toString(data.caseTraceRoot)
        );
        assertEq(vm.parseJson(json, ".publisherAssertions"), abi.encode(bytes32(0)));
    }

    function testUnfinalizedMalformedAndReplayAreRejected() public {
        IAtomCore.ReceiptData memory data = _nonDisputeData(ROOT_BUYER);
        data.finalized = false;
        core.setReceiptData(ATOM_ID, data);
        vm.expectRevert(abi.encodeWithSelector(ATPReceipt.AtomNotFinalized.selector, ATOM_ID));
        receipt.claim(ATOM_ID);

        data.finalized = true;
        data.finalizedBy = address(0);
        core.setReceiptData(ATOM_ID, data);
        vm.expectRevert(abi.encodeWithSelector(ATPReceipt.InvalidReceiptData.selector, ATOM_ID));
        receipt.claim(ATOM_ID);

        data = _nonDisputeData(ROOT_BUYER);
        core.setReceiptData(ATOM_ID, data);
        receipt.claim(ATOM_ID);
        vm.expectRevert(abi.encodeWithSelector(ATPReceipt.ReceiptAlreadyClaimed.selector, ATOM_ID));
        receipt.claim(ATOM_ID);
    }

    function testClaimedProjectionCannotBeRewrittenByCore() public {
        core.setReceiptData(ATOM_ID, _nonDisputeData(ROOT_BUYER));
        uint256 tokenId = receipt.claim(ATOM_ID);

        IAtomCore.ReceiptData memory changed = _nonDisputeData(RECIPIENT);
        changed.outcome = ATPTypes.TerminalOutcome.REFUND;
        changed.route = IAtomCore.FinalizationRoute.CANCELLED;
        core.setReceiptData(ATOM_ID, changed);

        ATPReceipt.ReceiptRecord memory stored = receipt.receiptOf(tokenId);
        assertEq(stored.rootBuyer, ROOT_BUYER);
        assertEq(uint8(stored.outcome), uint8(ATPTypes.TerminalOutcome.RELEASE));
        assertEq(uint8(stored.route), uint8(IAtomCore.FinalizationRoute.ACTIVE_TIMEOUT));
    }

    function testNonReceiverContractRootCanOwnReceiptWithoutCallback() public {
        NonReceiver1271Root root = new NonReceiver1271Root();
        core.setReceiptData(ATOM_ID, _nonDisputeData(address(root)));
        uint256 tokenId = receipt.claim(ATOM_ID);
        assertEq(receipt.ownerOf(tokenId), address(root));
    }

    function testTransfersApprovalsAndBurnCannotMoveReceipt() public {
        core.setReceiptData(ATOM_ID, _nonDisputeData(ROOT_BUYER));
        uint256 tokenId = receipt.claim(ATOM_ID);

        vm.prank(ROOT_BUYER);
        receipt.approve(RECIPIENT, tokenId);
        vm.prank(RECIPIENT);
        vm.expectRevert(abi.encodeWithSelector(ATPReceipt.ReceiptIsSoulbound.selector, tokenId));
        receipt.transferFrom(ROOT_BUYER, RECIPIENT, tokenId);

        ATPReceiptBurnHarness harness = new ATPReceiptBurnHarness(address(core));
        bytes32 otherId = keccak256("other-atom");
        IAtomCore.ReceiptData memory data = _nonDisputeData(ROOT_BUYER);
        data.atomId = otherId;
        core.setReceiptData(otherId, data);
        uint256 otherToken = harness.claim(otherId);
        vm.expectRevert(abi.encodeWithSelector(ATPReceipt.ReceiptIsSoulbound.selector, otherToken));
        harness.burn(otherToken);
    }

    function testLockedRejectsNonexistentAndConstructorRejectsInvalidCore() public {
        uint256 missing = uint256(keccak256("missing"));
        vm.expectRevert(
            abi.encodeWithSelector(IERC721Errors.ERC721NonexistentToken.selector, missing)
        );
        receipt.locked(missing);

        vm.expectRevert(ATPReceipt.ZeroAddress.selector);
        new ATPReceipt(address(0), address(0));
        vm.expectRevert(abi.encodeWithSelector(ATPReceipt.InvalidModule.selector, address(0xBEEF)));
        new ATPReceipt(address(0xBEEF), address(0));
        vm.expectRevert(ATPReceipt.InvalidAtomId.selector);
        receipt.claim(bytes32(0));
    }

    function _nonDisputeData(address rootBuyer)
        private
        pure
        returns (IAtomCore.ReceiptData memory data)
    {
        data = IAtomCore.ReceiptData({
            atomId: ATOM_ID,
            configId: CONFIG_ID,
            rootBuyer: rootBuyer,
            rootSeller: ROOT_SELLER,
            objectRef: OBJECT_REF,
            assetId: ASSET_ID,
            quantity: 42,
            openingMode: ATPTypes.DisputeOpeningMode.EITHER_ROOT,
            disputeOpened: false,
            openedBy: address(0),
            route: IAtomCore.FinalizationRoute.ACTIVE_TIMEOUT,
            finalizedBy: KEEPER,
            outcome: ATPTypes.TerminalOutcome.RELEASE,
            sellerShareBps: 10_000,
            decisionHash: keccak256("canonical-decision"),
            evidenceHash: bytes32(0),
            resolutionId: RELEASE_ID,
            caseNonce: 0,
            finalizedAt: 1_234,
            caseTraceSequence: 0,
            caseTraceRoot: bytes32(0),
            finalized: true
        });
    }
}
