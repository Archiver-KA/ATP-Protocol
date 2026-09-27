// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { Test } from "forge-std/Test.sol";
import { Vm } from "forge-std/Vm.sol";

import { IEscrowVault } from "../../src/interfaces/IEscrowVault.sol";
import { EscrowVault } from "../../src/settlement/EscrowVault.sol";
import {
    CallbackToken,
    MockERC20,
    PausableBlacklistToken,
    ReceiverFeeToken,
    SenderFeeToken
} from "./mocks/MockTokens.sol";

contract FeeClaimsTest is Test {
    EscrowVault private vault;
    MockERC20 private token;
    bytes32 private constant ATOM = keccak256("fee-claim-atom");
    bytes32 private constant SECOND = keccak256("fee-claim-second");
    bytes32 private constant CONFIG = keccak256("fee-claim-config");
    address private constant BUYER = address(0xB0B);
    address private constant SELLER = address(0x5E11);
    address private constant COMPANY = address(0xC011);
    address private constant ECOSYSTEM = address(0xEC05);
    address private constant DISPUTE = address(0xFEE);
    address private constant KEEPER = address(0xB07);

    function setUp() public {
        vault = new EscrowVault(address(this), address(this));
        vault.grantRole(vault.DEPOSITOR_ROLE(), address(this));
        vault.grantRole(vault.EMERGENCY_ROLE(), address(this));
        // No SETTLER_ROLE grant: only the immutable per-escrow Engine is authoritative.
        token = new MockERC20("Claim Token", "CLM");
        token.mint(BUYER, 20_000);
        vm.prank(BUYER);
        token.approve(address(vault), type(uint256).max);
    }

    function test_PermissionlessClaimPaysOnlySnapshottedRecipientAndCannotReplay() public {
        _deposit(ATOM, address(token), 10_000);
        _ordinary(ATOM);
        IEscrowVault.FeeClaimView memory claim =
            vault.feeClaimOf(ATOM, IEscrowVault.FeeKind.COMPANY);
        assertEq(claim.configId, CONFIG);
        assertEq(claim.token, address(token));
        assertEq(claim.recipient, COMPANY);
        assertEq(claim.amount, 100);
        assertFalse(claim.claimed);
        assertEq(token.balanceOf(SELLER), 9_800);
        assertEq(token.balanceOf(COMPANY) + token.balanceOf(ECOSYSTEM), 0);
        assertEq(vault.totalAccounted(address(token)), 200);
        assertEq(vault.totalFeeClaims(address(token)), 200);
        assertEq(vault.activeEscrowsForConfig(CONFIG), 0);
        assertEq(vault.activeFeeClaimsForConfig(CONFIG), 2);

        vm.expectEmit(true, true, true, true, address(vault));
        emit EscrowVault.FeeClaimPaid(
            ATOM, CONFIG, address(token), IEscrowVault.FeeKind.COMPANY, COMPANY, 100
        );
        vm.prank(KEEPER);
        vault.claimFee(ATOM, IEscrowVault.FeeKind.COMPANY);
        assertEq(token.balanceOf(COMPANY), 100);
        assertEq(token.balanceOf(KEEPER), 0);
        assertTrue(vault.feeClaimOf(ATOM, IEscrowVault.FeeKind.COMPANY).claimed);
        assertEq(vault.feeClaimsForRecipient(CONFIG, address(token), COMPANY), 0);
        assertEq(vault.totalFeeClaims(address(token)), 100);
        assertEq(vault.activeFeeClaimsForConfig(CONFIG), 1);
        vm.expectRevert(
            abi.encodeWithSelector(
                EscrowVault.FeeClaimAlreadyPaid.selector, ATOM, IEscrowVault.FeeKind.COMPANY
            )
        );
        vault.claimFee(ATOM, IEscrowVault.FeeKind.COMPANY);
    }

    function test_UnpaidFeeClaimsAreNeverWithdrawableExcess() public {
        _deposit(ATOM, address(token), 10_000);
        _ordinary(ATOM);
        assertEq(vault.excessBalance(address(token)), 0);
        vm.expectRevert(abi.encodeWithSelector(EscrowVault.InsufficientExcess.selector, 1, 0));
        vault.emergencyWithdrawExcess(address(token), KEEPER, 1);
        token.mint(address(vault), 7);
        vault.emergencyWithdrawExcess(address(token), KEEPER, 7);
        assertEq(token.balanceOf(KEEPER), 7);
        assertEq(token.balanceOf(address(vault)), 200);
        assertEq(vault.totalAccounted(address(token)), 200);
        assertEq(vault.totalFeeClaims(address(token)), 200);
        vault.claimFee(ATOM, IEscrowVault.FeeKind.COMPANY);
        vault.claimFee(ATOM, IEscrowVault.FeeKind.ECOSYSTEM);
        assertEq(vault.totalAccounted(address(token)), 0);
    }

    function test_NoFeeMeansNoClaimAndUnknownAtomCannotBeClaimed() public {
        _deposit(ATOM, address(token), 10_000);
        vault.settle(ATOM, BUYER, 10_000, SELLER, 0, COMPANY, 0, ECOSYSTEM, 0, DISPUTE, 0);
        assertEq(vault.activeFeeClaimsForConfig(CONFIG), 0);
        assertEq(vault.totalAccounted(address(token)), 0);
        vm.expectRevert(
            abi.encodeWithSelector(
                EscrowVault.FeeClaimNotFound.selector, ATOM, IEscrowVault.FeeKind.COMPANY
            )
        );
        vault.claimFee(ATOM, IEscrowVault.FeeKind.COMPANY);
        vm.expectRevert(
            abi.encodeWithSelector(
                EscrowVault.FeeClaimNotFound.selector, SECOND, IEscrowVault.FeeKind.DISPUTE
            )
        );
        vault.claimFee(SECOND, IEscrowVault.FeeKind.DISPUTE);
    }

    function test_DisputeReceiptEventOccursOnlyAfterActualFeeWalletPayment() public {
        _deposit(ATOM, address(token), 10_000);
        vm.recordLogs();
        vault.settle(ATOM, BUYER, 3_400, SELLER, 5_100, COMPANY, 0, ECOSYSTEM, 0, DISPUTE, 1_500);
        Vm.Log[] memory logs = vm.getRecordedLogs();
        bytes32 paidTopic = keccak256("DisputeFeeHeld(bytes32,address,address,uint256)");
        for (uint256 i; i < logs.length; ++i) {
            assertNotEq(logs[i].topics[0], paidTopic);
        }
        assertEq(token.balanceOf(DISPUTE), 0);
        assertEq(vault.totalFeeClaims(address(token)), 1_500);
        assertEq(vault.feeClaimsForRecipient(CONFIG, address(token), DISPUTE), 1_500);
        vm.expectEmit(true, true, true, true, address(vault));
        emit EscrowVault.DisputeFeeHeld(ATOM, address(token), DISPUTE, 1_500);
        vm.prank(KEEPER);
        vault.claimFee(ATOM, IEscrowVault.FeeKind.DISPUTE);
        assertEq(token.balanceOf(DISPUTE), 1_500);
        assertEq(vault.totalAccounted(address(token)), 0);
        assertEq(vault.activeFeeClaimsForConfig(CONFIG), 0);
    }

    function test_RecipientBlacklistCannotBlockSettlementOrOtherFeeLeg() public {
        PausableBlacklistToken hostile = new PausableBlacklistToken();
        hostile.mint(BUYER, 10_000);
        vm.prank(BUYER);
        hostile.approve(address(vault), type(uint256).max);
        _deposit(ATOM, address(hostile), 10_000);
        hostile.setBlacklisted(COMPANY, true);
        _ordinary(ATOM);
        assertTrue(vault.escrowOf(ATOM).settled);
        assertEq(hostile.balanceOf(SELLER), 9_800);

        vm.expectRevert(
            abi.encodeWithSelector(PausableBlacklistToken.Blacklisted.selector, COMPANY)
        );
        vault.claimFee(ATOM, IEscrowVault.FeeKind.COMPANY);
        assertFalse(vault.feeClaimOf(ATOM, IEscrowVault.FeeKind.COMPANY).claimed);
        assertEq(vault.totalAccounted(address(hostile)), 200);
        assertEq(vault.activeFeeClaimsForConfig(CONFIG), 2);
        vault.claimFee(ATOM, IEscrowVault.FeeKind.ECOSYSTEM);
        assertEq(hostile.balanceOf(ECOSYSTEM), 100);
        assertEq(vault.totalAccounted(address(hostile)), 100);
        hostile.setBlacklisted(COMPANY, false);
        vault.claimFee(ATOM, IEscrowVault.FeeKind.COMPANY);
        assertEq(hostile.balanceOf(COMPANY), 100);
        assertEq(vault.totalAccounted(address(hostile)), 0);
    }

    function test_ReceiverTaxDuringClaimRollsBackLiabilityAndTokenMovement() public {
        ReceiverFeeToken hostile = new ReceiverFeeToken();
        hostile.mint(BUYER, 10_000);
        vm.prank(BUYER);
        hostile.approve(address(vault), type(uint256).max);
        _deposit(ATOM, address(hostile), 10_000);
        _ordinary(ATOM);
        hostile.setChargedSender(address(vault));
        vm.expectRevert(
            abi.encodeWithSelector(EscrowVault.ExactPayoutRequired.selector, COMPANY, 100, 100, 99)
        );
        vault.claimFee(ATOM, IEscrowVault.FeeKind.COMPANY);
        assertEq(hostile.balanceOf(COMPANY), 0);
        assertEq(hostile.balanceOf(address(vault)), 200);
        assertEq(vault.totalAccounted(address(hostile)), 200);
        assertEq(vault.totalFeeClaims(address(hostile)), 200);
        assertFalse(vault.feeClaimOf(ATOM, IEscrowVault.FeeKind.COMPANY).claimed);
    }

    function test_SenderTaxCannotConsumeAnotherFeeClaim() public {
        SenderFeeToken hostile = new SenderFeeToken();
        hostile.mint(BUYER, 10_000);
        vm.prank(BUYER);
        hostile.approve(address(vault), type(uint256).max);
        _deposit(ATOM, address(hostile), 10_000);
        _ordinary(ATOM);
        hostile.setChargedSender(address(vault));
        vm.expectRevert(
            abi.encodeWithSelector(EscrowVault.ExactPayoutRequired.selector, COMPANY, 100, 101, 100)
        );
        vault.claimFee(ATOM, IEscrowVault.FeeKind.COMPANY);
        assertEq(hostile.balanceOf(COMPANY), 0);
        assertEq(hostile.balanceOf(address(vault)), 200);
        assertEq(vault.feeClaimsForRecipient(CONFIG, address(hostile), ECOSYSTEM), 100);
        assertEq(vault.totalAccounted(address(hostile)), 200);
        assertFalse(vault.feeClaimOf(ATOM, IEscrowVault.FeeKind.COMPANY).claimed);
    }

    function test_ClaimCallbackCannotReenterAnotherFeeLeg() public {
        CallbackToken hostile = new CallbackToken();
        hostile.mint(BUYER, 10_000);
        vm.prank(BUYER);
        hostile.approve(address(vault), type(uint256).max);
        _deposit(ATOM, address(hostile), 10_000);
        _ordinary(ATOM);
        hostile.configureCallback(
            address(vault),
            abi.encodeCall(vault.claimFee, (ATOM, IEscrowVault.FeeKind.ECOSYSTEM)),
            false
        );
        vault.claimFee(ATOM, IEscrowVault.FeeKind.COMPANY);
        assertFalse(hostile.lastCallbackSuccess());
        assertEq(hostile.balanceOf(COMPANY), 100);
        assertEq(hostile.balanceOf(ECOSYSTEM), 0);
        assertFalse(vault.feeClaimOf(ATOM, IEscrowVault.FeeKind.ECOSYSTEM).claimed);
        assertEq(vault.totalAccounted(address(hostile)), 100);
        assertEq(vault.activeFeeClaimsForConfig(CONFIG), 1);
        vault.claimFee(ATOM, IEscrowVault.FeeKind.ECOSYSTEM);
        assertEq(vault.totalAccounted(address(hostile)), 0);
    }

    function test_AliasedRecipientsAndMultipleAtomsKeepIndependentClaimsAndExactTotals() public {
        _deposit(ATOM, address(token), 10_000);
        _deposit(SECOND, address(token), 10_000);
        vault.settle(ATOM, BUYER, 0, SELLER, 9_800, COMPANY, 100, COMPANY, 100, DISPUTE, 0);
        vault.settle(SECOND, BUYER, 0, SELLER, 8_500, COMPANY, 0, ECOSYSTEM, 0, COMPANY, 1_500);
        assertEq(vault.feeClaimsForRecipient(CONFIG, address(token), COMPANY), 1_700);
        assertEq(vault.activeFeeClaimsForConfig(CONFIG), 3);
        vault.claimFee(SECOND, IEscrowVault.FeeKind.DISPUTE);
        assertEq(vault.feeClaimsForRecipient(CONFIG, address(token), COMPANY), 200);
        assertEq(vault.activeFeeClaimsForConfig(CONFIG), 2);
        vault.claimFee(ATOM, IEscrowVault.FeeKind.ECOSYSTEM);
        vault.claimFee(ATOM, IEscrowVault.FeeKind.COMPANY);
        assertEq(token.balanceOf(COMPANY), 1_700);
        assertEq(token.balanceOf(SELLER), 18_300);
        assertEq(vault.totalFeeClaims(address(token)), 0);
        assertEq(vault.totalAccounted(address(token)), 0);
        assertEq(vault.activeFeeClaimsForConfig(CONFIG), 0);
    }

    function test_UnpaidFeesDoNotBlockAnotherAtomsPrincipalSettlement() public {
        _deposit(ATOM, address(token), 10_000);
        _deposit(SECOND, address(token), 10_000);
        _ordinary(ATOM);
        assertEq(vault.totalAccounted(address(token)), 10_200);
        vault.settle(SECOND, BUYER, 10_000, SELLER, 0, COMPANY, 0, ECOSYSTEM, 0, DISPUTE, 0);
        assertEq(token.balanceOf(BUYER), 10_000);
        assertEq(token.balanceOf(SELLER), 9_800);
        assertEq(vault.totalAccounted(address(token)), 200);
        assertEq(vault.totalFeeClaims(address(token)), 200);
        assertEq(vault.activeEscrowsForConfig(CONFIG), 0);
    }

    function testFuzz_PrincipalPlusPendingAndPaidFeesAlwaysEqualsDeposit(
        uint64 amountSeed,
        uint64 companySeed,
        uint64 ecosystemSeed,
        bool reverseOrder
    ) public {
        uint256 amount = bound(amountSeed, 3, 20_000);
        uint256 companyFee = bound(companySeed, 1, amount - 2);
        uint256 ecosystemFee = bound(ecosystemSeed, 1, amount - companyFee - 1);
        uint256 principal = amount - companyFee - ecosystemFee;
        _deposit(ATOM, address(token), amount);
        vault.settle(
            ATOM,
            BUYER,
            0,
            SELLER,
            principal,
            COMPANY,
            companyFee,
            ECOSYSTEM,
            ecosystemFee,
            DISPUTE,
            0
        );
        assertEq(token.balanceOf(SELLER) + vault.totalFeeClaims(address(token)), amount);
        IEscrowVault.FeeKind first =
            reverseOrder ? IEscrowVault.FeeKind.ECOSYSTEM : IEscrowVault.FeeKind.COMPANY;
        IEscrowVault.FeeKind second =
            reverseOrder ? IEscrowVault.FeeKind.COMPANY : IEscrowVault.FeeKind.ECOSYSTEM;
        vault.claimFee(ATOM, first);
        assertEq(
            token.balanceOf(SELLER) + token.balanceOf(COMPANY) + token.balanceOf(ECOSYSTEM)
                + vault.totalFeeClaims(address(token)),
            amount
        );
        assertEq(vault.totalAccounted(address(token)), vault.totalFeeClaims(address(token)));
        vault.claimFee(ATOM, second);
        assertEq(
            token.balanceOf(SELLER) + token.balanceOf(COMPANY) + token.balanceOf(ECOSYSTEM), amount
        );
        assertEq(vault.totalAccounted(address(token)), 0);
    }

    function _deposit(bytes32 atomId, address settlementToken, uint256 amount) private {
        vault.deposit(atomId, CONFIG, address(this), settlementToken, BUYER, BUYER, BUYER, amount);
    }

    function _ordinary(bytes32 atomId) private {
        vault.settle(atomId, BUYER, 0, SELLER, 9_800, COMPANY, 100, ECOSYSTEM, 100, DISPUTE, 0);
    }
}
