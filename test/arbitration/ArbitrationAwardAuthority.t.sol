// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { Test } from "forge-std/Test.sol";
import { ECDSA } from "openzeppelin-contracts/utils/cryptography/ECDSA.sol";
import { IERC1271 } from "openzeppelin-contracts/interfaces/IERC1271.sol";
import { SignatureChecker } from "openzeppelin-contracts/utils/cryptography/SignatureChecker.sol";

import { IArbitrationCaseManager } from "../../src/interfaces/IArbitrationCaseManager.sol";
import { ATPConstants } from "../../src/libraries/ATPConstants.sol";
import { ArbitrationAwardAuthority } from "../../src/resolution/ArbitrationAwardAuthority.sol";

contract AwardMemberWallet is IERC1271 {
    address public immutable owner;
    address public expectedCaller;
    bool public enabled = true;
    bool public shouldRevert;

    constructor(address owner_) {
        owner = owner_;
    }

    function configure(address caller_, bool enabled_, bool shouldRevert_) external {
        expectedCaller = caller_;
        enabled = enabled_;
        shouldRevert = shouldRevert_;
    }

    function isValidSignature(bytes32 digest, bytes calldata signature)
        external
        view
        returns (bytes4)
    {
        require(!shouldRevert, "member unavailable");
        if (!enabled || msg.sender != expectedCaller) return bytes4(0xffffffff);
        (address recovered, ECDSA.RecoverError error,) = ECDSA.tryRecover(digest, signature);
        if (error == ECDSA.RecoverError.NoError && recovered == owner) {
            return IERC1271.isValidSignature.selector;
        }
        return bytes4(0xffffffff);
    }
}

contract AwardShortReturnWallet {
    fallback() external {
        assembly ("memory-safe") {
            mstore(0, shl(224, 0x1626ba7e))
            return(0, 4)
        }
    }
}

contract ArbitrationAwardAuthorityTest is Test {
    uint256 internal constant FIRST_KEY = 0xA1101;
    uint256 internal constant SECOND_KEY = 0xA1102;
    uint256 internal constant THIRD_KEY = 0xA1103;
    uint256 internal constant OUTSIDER_KEY = 0xA1104;
    bytes32 internal constant DIGEST = keccak256("domain-separated ATP award");

    ArbitrationAwardAuthority internal authority;
    address internal firstMember;
    address internal secondMember;
    address internal thirdMember;

    function setUp() public {
        firstMember = vm.addr(FIRST_KEY);
        secondMember = vm.addr(SECOND_KEY);
        thirdMember = vm.addr(THIRD_KEY);
        authority = new ArbitrationAwardAuthority(firstMember, secondMember, thirdMember);
    }

    function testConstructorCommitsExactMembersAndFixedThreshold() public view {
        assertEq(authority.protocolVersion(), ATPConstants.PROTOCOL_VERSION);
        assertEq(authority.threshold(), 2);
        assertEq(authority.memberCount(), 3);
        assertEq(authority.memberAt(0), firstMember);
        assertEq(authority.memberAt(1), secondMember);
        assertEq(authority.memberAt(2), thirdMember);
        address[3] memory members = authority.members();
        assertEq(members[0], firstMember);
        assertEq(members[1], secondMember);
        assertEq(members[2], thirdMember);
        bytes32 independentTypeHash = keccak256(
            "ArbitrationAwardCommittee(address firstMember,address secondMember,address thirdMember,uint256 threshold)"
        );
        assertEq(
            authority.committeeHash(),
            keccak256(
                abi.encode(independentTypeHash, firstMember, secondMember, thirdMember, uint256(2))
            )
        );
    }

    function testCommitteeCommitmentChangesWhenMemberOrOrderChanges() public {
        ArbitrationAwardAuthority substituted =
            new ArbitrationAwardAuthority(firstMember, secondMember, vm.addr(OUTSIDER_KEY));
        ArbitrationAwardAuthority reordered =
            new ArbitrationAwardAuthority(secondMember, firstMember, thirdMember);
        assertNotEq(authority.committeeHash(), substituted.committeeHash());
        assertNotEq(authority.committeeHash(), reordered.committeeHash());
    }

    function testConstructorRejectsZeroInEveryPosition() public {
        vm.expectRevert(ArbitrationAwardAuthority.ZeroMember.selector);
        new ArbitrationAwardAuthority(address(0), secondMember, thirdMember);
        vm.expectRevert(ArbitrationAwardAuthority.ZeroMember.selector);
        new ArbitrationAwardAuthority(firstMember, address(0), thirdMember);
        vm.expectRevert(ArbitrationAwardAuthority.ZeroMember.selector);
        new ArbitrationAwardAuthority(firstMember, secondMember, address(0));
    }

    function testConstructorRejectsEveryDuplicatePair() public {
        vm.expectRevert(
            abi.encodeWithSelector(ArbitrationAwardAuthority.DuplicateMember.selector, firstMember)
        );
        new ArbitrationAwardAuthority(firstMember, firstMember, thirdMember);
        vm.expectRevert(
            abi.encodeWithSelector(ArbitrationAwardAuthority.DuplicateMember.selector, firstMember)
        );
        new ArbitrationAwardAuthority(firstMember, secondMember, firstMember);
        vm.expectRevert(
            abi.encodeWithSelector(ArbitrationAwardAuthority.DuplicateMember.selector, secondMember)
        );
        new ArbitrationAwardAuthority(firstMember, secondMember, secondMember);
    }

    function testMemberIndexOutOfRangeRejects() public {
        vm.expectRevert(
            abi.encodeWithSelector(ArbitrationAwardAuthority.InvalidMemberIndex.selector, 3)
        );
        authority.memberAt(3);
    }

    function testAllThreePairsAndBothOrdersSatisfyQuorum() public view {
        _assertValidPair(FIRST_KEY, SECOND_KEY);
        _assertValidPair(FIRST_KEY, THIRD_KEY);
        _assertValidPair(SECOND_KEY, THIRD_KEY);
    }

    function testOneSignatureCannotSatisfyQuorum() public view {
        IArbitrationCaseManager.SignerSignature memory first =
            _signed(firstMember, FIRST_KEY, DIGEST);
        IArbitrationCaseManager.SignerSignature memory missing;
        assertEq(authority.isValidSignature(DIGEST, abi.encode(first, missing)), bytes4(0xffffffff));
        assertFalse(
            SignatureChecker.isValidERC1271SignatureNow(
                address(authority), DIGEST, abi.encode(first)
            )
        );
    }

    function testDuplicateMemberDoesNotCountTwice() public view {
        IArbitrationCaseManager.SignerSignature memory first =
            _signed(firstMember, FIRST_KEY, DIGEST);
        assertEq(authority.isValidSignature(DIGEST, abi.encode(first, first)), bytes4(0xffffffff));
    }

    function testSubmittingMemberDoesNotProvideImplicitSecondApproval() public {
        IArbitrationCaseManager.SignerSignature memory emptyFirst =
            IArbitrationCaseManager.SignerSignature({ signer: firstMember, signature: bytes("") });
        bytes memory proof = abi.encode(emptyFirst, _signed(secondMember, SECOND_KEY, DIGEST));
        vm.prank(firstMember);
        assertEq(authority.isValidSignature(DIGEST, proof), bytes4(0xffffffff));
        vm.prank(address(this));
        assertEq(authority.isValidSignature(DIGEST, proof), bytes4(0xffffffff));
    }

    function testCorrectlySignedOutsiderDoesNotCount() public view {
        bytes memory proof = abi.encode(
            _signed(firstMember, FIRST_KEY, DIGEST),
            _signed(vm.addr(OUTSIDER_KEY), OUTSIDER_KEY, DIGEST)
        );
        assertEq(authority.isValidSignature(DIGEST, proof), bytes4(0xffffffff));
    }

    function testWrongKeyCannotImpersonateCommitteeMember() public view {
        bytes memory proof = abi.encode(
            _signed(firstMember, FIRST_KEY, DIGEST), _signed(secondMember, OUTSIDER_KEY, DIGEST)
        );
        assertEq(authority.isValidSignature(DIGEST, proof), bytes4(0xffffffff));
    }

    function testFuzzApprovalCannotAuthorizeAnotherDigest(bytes32 changedDigest) public view {
        vm.assume(changedDigest != DIGEST);
        bytes memory proof = _proof(FIRST_KEY, SECOND_KEY, DIGEST);
        assertEq(authority.isValidSignature(changedDigest, proof), bytes4(0xffffffff));
    }

    function testTamperedSignatureFailsClosed() public view {
        IArbitrationCaseManager.SignerSignature memory second =
            _signed(secondMember, SECOND_KEY, DIGEST);
        second.signature[0] = bytes1(uint8(second.signature[0]) ^ 1);
        bytes memory proof = abi.encode(_signed(firstMember, FIRST_KEY, DIGEST), second);
        assertEq(authority.isValidSignature(DIGEST, proof), bytes4(0xffffffff));
    }

    function testTrailingProofDataRejectsInsteadOfIgnoringThirdSignature() public view {
        bytes memory proof =
            abi.encodePacked(_proof(FIRST_KEY, SECOND_KEY, DIGEST), bytes32(uint256(1)));
        assertEq(authority.isValidSignature(DIGEST, proof), bytes4(0xffffffff));
    }

    function testMalformedProofFailsClosedThroughERC1271Caller() public view {
        assertFalse(SignatureChecker.isValidERC1271SignatureNow(address(authority), DIGEST, hex""));
        assertFalse(
            SignatureChecker.isValidERC1271SignatureNow(address(authority), DIGEST, hex"010203")
        );
        assertFalse(
            SignatureChecker.isValidERC1271SignatureNow(
                address(authority), DIGEST, abi.encode(type(uint256).max, type(uint256).max)
            )
        );
    }

    function testContractMembersSeeAuthorityAsCallerAndCanFormQuorum() public {
        AwardMemberWallet firstWallet = new AwardMemberWallet(firstMember);
        AwardMemberWallet secondWallet = new AwardMemberWallet(secondMember);
        ArbitrationAwardAuthority contractAuthority = new ArbitrationAwardAuthority(
            address(firstWallet), address(secondWallet), thirdMember
        );
        firstWallet.configure(address(contractAuthority), true, false);
        secondWallet.configure(address(contractAuthority), true, false);
        bytes memory proof = abi.encode(
            _signed(address(firstWallet), FIRST_KEY, DIGEST),
            _signed(address(secondWallet), SECOND_KEY, DIGEST)
        );
        assertEq(
            contractAuthority.isValidSignature(DIGEST, proof), IERC1271.isValidSignature.selector
        );
    }

    function testContractOwnerCannotReplaceCommittedContractAddress() public {
        AwardMemberWallet wallet = new AwardMemberWallet(firstMember);
        ArbitrationAwardAuthority contractAuthority =
            new ArbitrationAwardAuthority(address(wallet), secondMember, thirdMember);
        wallet.configure(address(contractAuthority), true, false);
        bytes memory proof = _proof(FIRST_KEY, SECOND_KEY, DIGEST);
        assertEq(contractAuthority.isValidSignature(DIGEST, proof), bytes4(0xffffffff));
    }

    function testRevokedOrRevertingContractMemberFailsClosed() public {
        AwardMemberWallet wallet = new AwardMemberWallet(firstMember);
        ArbitrationAwardAuthority contractAuthority =
            new ArbitrationAwardAuthority(address(wallet), secondMember, thirdMember);
        bytes memory proof = abi.encode(
            _signed(address(wallet), FIRST_KEY, DIGEST), _signed(secondMember, SECOND_KEY, DIGEST)
        );
        wallet.configure(address(contractAuthority), true, false);
        assertEq(
            contractAuthority.isValidSignature(DIGEST, proof), IERC1271.isValidSignature.selector
        );
        wallet.configure(address(contractAuthority), false, false);
        assertEq(contractAuthority.isValidSignature(DIGEST, proof), bytes4(0xffffffff));
        wallet.configure(address(contractAuthority), true, true);
        assertEq(contractAuthority.isValidSignature(DIGEST, proof), bytes4(0xffffffff));
        // A faulty member cannot prevent the other two committed members from reaching quorum.
        assertEq(
            contractAuthority.isValidSignature(DIGEST, _proof(SECOND_KEY, THIRD_KEY, DIGEST)),
            IERC1271.isValidSignature.selector
        );
    }

    function testShortERC1271ReturnDoesNotCountAsApproval() public {
        AwardShortReturnWallet wallet = new AwardShortReturnWallet();
        ArbitrationAwardAuthority contractAuthority =
            new ArbitrationAwardAuthority(address(wallet), secondMember, thirdMember);
        bytes memory proof = abi.encode(
            IArbitrationCaseManager.SignerSignature({
                signer: address(wallet), signature: hex"01"
            }),
            _signed(secondMember, SECOND_KEY, DIGEST)
        );
        assertEq(contractAuthority.isValidSignature(DIGEST, proof), bytes4(0xffffffff));
    }

    function _assertValidPair(uint256 firstKey, uint256 secondKey) internal view {
        assertEq(
            authority.isValidSignature(DIGEST, _proof(firstKey, secondKey, DIGEST)),
            IERC1271.isValidSignature.selector
        );
        assertEq(
            authority.isValidSignature(DIGEST, _proof(secondKey, firstKey, DIGEST)),
            IERC1271.isValidSignature.selector
        );
    }

    function _proof(uint256 firstKey, uint256 secondKey, bytes32 digest)
        internal
        view
        returns (bytes memory)
    {
        return abi.encode(
            _signed(vm.addr(firstKey), firstKey, digest),
            _signed(vm.addr(secondKey), secondKey, digest)
        );
    }

    function _signed(address signer, uint256 key, bytes32 digest)
        internal
        view
        returns (IArbitrationCaseManager.SignerSignature memory)
    {
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(key, digest);
        return IArbitrationCaseManager.SignerSignature({
            signer: signer, signature: abi.encodePacked(r, s, v)
        });
    }
}
