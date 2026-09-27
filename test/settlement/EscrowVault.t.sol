// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { Test } from "forge-std/Test.sol";

import { EscrowVault } from "../../src/settlement/EscrowVault.sol";
import { IEscrowVault } from "../../src/interfaces/IEscrowVault.sol";
import {
    CallbackToken,
    FeeOnTransferToken,
    MockERC20,
    MockRebasingToken,
    NoReturnToken,
    PausableBlacklistToken,
    ReceiverFeeToken,
    SenderFeeToken
} from "./mocks/MockTokens.sol";

contract EscrowVaultTest is Test {
    EscrowVault internal vault;
    MockERC20 internal token;
    FeeOnTransferToken internal feeToken;

    address internal constant BUYER = address(0xB0B);
    address internal constant PAYER = address(0xA11CE);
    address internal constant REFUND = address(0xBEEF);
    address internal constant SELLER = address(0x5E11);
    address internal constant COMPANY = address(0xC011);
    address internal constant ECOSYSTEM = address(0xEC05);
    address internal constant RESCUE = address(0xF00D);
    address internal constant EXTRA_ROLE_HOLDER = address(0xBAD);

    bytes32 internal constant ATOM = keccak256("atom");
    bytes32 internal constant SECOND_ATOM = keccak256("second-atom");
    bytes32 internal constant CONFIG = keccak256("config");

    function setUp() public {
        vault = new EscrowVault(address(this), address(this));
        token = new MockERC20("Token", "TOK");
        feeToken = new FeeOnTransferToken();

        vault.grantRole(vault.DEPOSITOR_ROLE(), address(this));
        vault.grantRole(vault.SETTLER_ROLE(), address(this));
        vault.grantRole(vault.EMERGENCY_ROLE(), address(this));

        token.mint(PAYER, 1_000 ether);
        feeToken.mint(PAYER, 1_000 ether);
        vm.prank(PAYER);
        token.approve(address(vault), type(uint256).max);
        vm.prank(PAYER);
        feeToken.approve(address(vault), type(uint256).max);
    }

    function test_DepositRecordsIdentityAndAccounting() public {
        _deposit(100 ether);

        IEscrowVault.EscrowView memory escrow = vault.escrowOf(ATOM);
        assertEq(escrow.configId, CONFIG);
        assertEq(escrow.settlementEngine, address(this));
        assertEq(escrow.token, address(token));
        assertEq(escrow.rootBuyer, BUYER);
        assertEq(escrow.payer, PAYER);
        assertEq(escrow.refundBeneficiary, REFUND);
        assertEq(escrow.amount, 100 ether);
        assertFalse(escrow.settled);
        assertEq(vault.totalAccounted(address(token)), 100 ether);
        assertEq(vault.activeEscrowsForConfig(CONFIG), 1);
        assertTrue(vault.isSolvent(address(token)));
    }

    function test_FeeOnTransferDepositRevertsWithoutAccounting() public {
        vm.expectRevert(
            abi.encodeWithSelector(EscrowVault.ExactDepositRequired.selector, 100 ether, 99 ether)
        );
        vault.deposit(
            ATOM, CONFIG, address(this), address(feeToken), BUYER, PAYER, REFUND, 100 ether
        );

        assertEq(feeToken.balanceOf(address(vault)), 0);
        assertEq(vault.totalAccounted(address(feeToken)), 0);
        assertEq(vault.activeEscrowsForConfig(CONFIG), 0);
    }

    function test_SettleConservesValueAndClosesEscrow() public {
        _deposit(10_000);

        vault.settle(
            ATOM, REFUND, 2_000, SELLER, 7_800, COMPANY, 100, ECOSYSTEM, 100, address(0), 0
        );

        assertEq(token.balanceOf(REFUND), 2_000);
        assertEq(token.balanceOf(SELLER), 7_800);
        assertEq(token.balanceOf(COMPANY) + token.balanceOf(ECOSYSTEM), 0);
        assertEq(vault.totalAccounted(address(token)), 200);
        assertEq(vault.totalFeeClaims(address(token)), 200);
        assertEq(vault.activeFeeClaimsForConfig(CONFIG), 2);
        assertEq(vault.activeEscrowsForConfig(CONFIG), 0);
        vault.claimFee(ATOM, IEscrowVault.FeeKind.COMPANY);
        vault.claimFee(ATOM, IEscrowVault.FeeKind.ECOSYSTEM);
        assertEq(token.balanceOf(COMPANY), 100);
        assertEq(token.balanceOf(ECOSYSTEM), 100);
        assertEq(token.balanceOf(address(vault)), 0);
        assertEq(vault.totalAccounted(address(token)), 0);
        assertEq(vault.activeEscrowsForConfig(CONFIG), 0);
        assertTrue(vault.escrowOf(ATOM).settled);
        assertTrue(vault.isSolvent(address(token)));
    }

    function test_SenderFeeOnDepositRevertsWhenPayerSpendsMoreThanEscrowed() public {
        SenderFeeToken hostile = new SenderFeeToken();
        hostile.mint(PAYER, 20_000);
        hostile.setChargedSender(PAYER);
        vm.prank(PAYER);
        hostile.approve(address(vault), type(uint256).max);

        vm.expectRevert(
            abi.encodeWithSelector(EscrowVault.ExactPayerDebitRequired.selector, 10_000, 10_100)
        );
        _depositToken(ATOM, address(hostile), 10_000);

        assertEq(hostile.balanceOf(PAYER), 20_000);
        assertEq(hostile.balanceOf(address(vault)), 0);
        assertEq(vault.totalAccounted(address(hostile)), 0);
    }

    function test_SenderFeeOnPayoutCannotConsumeAnotherEscrow() public {
        SenderFeeToken hostile = new SenderFeeToken();
        hostile.mint(PAYER, 20_000);
        vm.prank(PAYER);
        hostile.approve(address(vault), type(uint256).max);
        _depositToken(ATOM, address(hostile), 10_000);
        _depositToken(SECOND_ATOM, address(hostile), 10_000);
        hostile.setChargedSender(address(vault));

        vm.expectRevert(
            abi.encodeWithSelector(
                EscrowVault.ExactPayoutRequired.selector, REFUND, 10_000, 10_100, 10_000
            )
        );
        vault.settle(ATOM, REFUND, 10_000, SELLER, 0, COMPANY, 0, ECOSYSTEM, 0, address(0), 0);

        assertEq(hostile.balanceOf(address(vault)), 20_000);
        assertEq(hostile.balanceOf(REFUND), 0);
        assertEq(vault.totalAccounted(address(hostile)), 20_000);
        assertFalse(vault.escrowOf(ATOM).settled);
        assertFalse(vault.escrowOf(SECOND_ATOM).settled);
        assertTrue(vault.isSolvent(address(hostile)));
    }

    function test_ReceiverFeeOnPayoutCannotUnderpayRecipient() public {
        ReceiverFeeToken hostile = new ReceiverFeeToken();
        hostile.mint(PAYER, 10_000);
        vm.prank(PAYER);
        hostile.approve(address(vault), type(uint256).max);
        _depositToken(ATOM, address(hostile), 10_000);
        hostile.setChargedSender(address(vault));

        vm.expectRevert(
            abi.encodeWithSelector(
                EscrowVault.ExactPayoutRequired.selector, REFUND, 10_000, 10_000, 9_900
            )
        );
        vault.settle(ATOM, REFUND, 10_000, SELLER, 0, COMPANY, 0, ECOSYSTEM, 0, address(0), 0);

        assertEq(hostile.balanceOf(address(vault)), 10_000);
        assertEq(hostile.balanceOf(REFUND), 0);
        assertEq(vault.totalAccounted(address(hostile)), 10_000);
        assertFalse(vault.escrowOf(ATOM).settled);
    }

    function test_DoubleSettlementReverts() public {
        _deposit(100);
        vault.settle(ATOM, REFUND, 100, SELLER, 0, COMPANY, 0, ECOSYSTEM, 0, address(0), 0);

        vm.expectRevert(abi.encodeWithSelector(EscrowVault.EscrowAlreadySettled.selector, ATOM));
        vault.settle(ATOM, REFUND, 100, SELLER, 0, COMPANY, 0, ECOSYSTEM, 0, address(0), 0);
    }

    function test_EmergencyWithdrawalCanOnlyTakeExcess() public {
        _deposit(100 ether);
        token.mint(address(this), 20 ether);
        assertTrue(token.transfer(address(vault), 20 ether));

        vm.expectRevert(
            abi.encodeWithSelector(EscrowVault.InsufficientExcess.selector, 21 ether, 20 ether)
        );
        vault.emergencyWithdrawExcess(address(token), RESCUE, 21 ether);

        vault.emergencyWithdrawExcess(address(token), RESCUE, 20 ether);
        assertEq(token.balanceOf(RESCUE), 20 ether);
        assertEq(token.balanceOf(address(vault)), 100 ether);
        assertEq(vault.totalAccounted(address(token)), 100 ether);
    }

    function test_EmergencySenderFeeCannotConsumeAccountedEscrow() public {
        SenderFeeToken hostile = new SenderFeeToken();
        hostile.mint(PAYER, 10_000);
        vm.prank(PAYER);
        hostile.approve(address(vault), type(uint256).max);
        _depositToken(ATOM, address(hostile), 10_000);
        hostile.mint(address(vault), 1_000);
        hostile.setChargedSender(address(vault));

        vm.expectRevert(
            abi.encodeWithSelector(
                EscrowVault.ExactPayoutRequired.selector, RESCUE, 1_000, 1_010, 1_000
            )
        );
        vault.emergencyWithdrawExcess(address(hostile), RESCUE, 1_000);

        assertEq(hostile.balanceOf(address(vault)), 11_000);
        assertEq(hostile.balanceOf(RESCUE), 0);
        assertEq(vault.totalAccounted(address(hostile)), 10_000);
        assertEq(vault.excessBalance(address(hostile)), 1_000);
        assertTrue(vault.isSolvent(address(hostile)));
    }

    function test_NegativeRebaseFreezesSettlementBeforeAnyEscrowCanRun() public {
        MockRebasingToken hostile = new MockRebasingToken();
        hostile.mint(PAYER, 10_000);
        vm.prank(PAYER);
        hostile.approve(address(vault), type(uint256).max);
        _depositToken(ATOM, address(hostile), 10_000);
        hostile.rebaseDown(address(vault), 100);

        assertFalse(vault.isSolvent(address(hostile)));
        vm.expectRevert(
            abi.encodeWithSelector(
                EscrowVault.InsolventToken.selector, address(hostile), 9_900, 10_000
            )
        );
        vault.settle(ATOM, REFUND, 10_000, SELLER, 0, COMPANY, 0, ECOSYSTEM, 0, address(0), 0);

        assertEq(hostile.balanceOf(address(vault)), 9_900);
        assertEq(vault.totalAccounted(address(hostile)), 10_000);
        assertFalse(vault.escrowOf(ATOM).settled);
    }

    function test_DepositCannotMaskExistingNegativeRebaseShortfall() public {
        MockRebasingToken hostile = new MockRebasingToken();
        hostile.mint(PAYER, 11_000);
        vm.prank(PAYER);
        hostile.approve(address(vault), type(uint256).max);
        _depositToken(ATOM, address(hostile), 10_000);
        hostile.rebaseDown(address(vault), 100);

        vm.expectRevert(
            abi.encodeWithSelector(
                EscrowVault.InsolventToken.selector, address(hostile), 10_900, 11_000
            )
        );
        _depositToken(SECOND_ATOM, address(hostile), 1_000);

        assertEq(hostile.balanceOf(address(vault)), 9_900);
        assertEq(hostile.balanceOf(PAYER), 1_000);
        assertEq(vault.totalAccounted(address(hostile)), 10_000);
        assertEq(vault.escrowOf(SECOND_ATOM).token, address(0));
    }

    function test_PositiveRebaseIsOnlyExcessAndDoesNotChangeAccounting() public {
        MockRebasingToken hostile = new MockRebasingToken();
        hostile.mint(PAYER, 10_000);
        vm.prank(PAYER);
        hostile.approve(address(vault), type(uint256).max);
        _depositToken(ATOM, address(hostile), 10_000);
        hostile.rebaseUp(address(vault), 1_000);

        assertEq(vault.excessBalance(address(hostile)), 1_000);
        vault.emergencyWithdrawExcess(address(hostile), RESCUE, 1_000);
        assertEq(hostile.balanceOf(RESCUE), 1_000);
        assertEq(vault.totalAccounted(address(hostile)), 10_000);
        assertTrue(vault.isSolvent(address(hostile)));
    }

    function test_PauseAfterDepositRollsBackAndCanBeRetriedAfterUnpause() public {
        PausableBlacklistToken hostile = new PausableBlacklistToken();
        hostile.mint(PAYER, 10_000);
        vm.prank(PAYER);
        hostile.approve(address(vault), type(uint256).max);
        _depositToken(ATOM, address(hostile), 10_000);
        hostile.setPaused(true);

        vm.expectRevert(PausableBlacklistToken.TokenPaused.selector);
        vault.settle(ATOM, REFUND, 10_000, SELLER, 0, COMPANY, 0, ECOSYSTEM, 0, address(0), 0);
        assertFalse(vault.escrowOf(ATOM).settled);
        assertEq(vault.totalAccounted(address(hostile)), 10_000);

        hostile.setPaused(false);
        vault.settle(ATOM, REFUND, 10_000, SELLER, 0, COMPANY, 0, ECOSYSTEM, 0, address(0), 0);
        assertTrue(vault.escrowOf(ATOM).settled);
        assertEq(hostile.balanceOf(REFUND), 10_000);
    }

    function test_BlacklistedRecipientRollsBackUntilIssuerUnblocksIt() public {
        PausableBlacklistToken hostile = new PausableBlacklistToken();
        hostile.mint(PAYER, 10_000);
        vm.prank(PAYER);
        hostile.approve(address(vault), type(uint256).max);
        _depositToken(ATOM, address(hostile), 10_000);
        hostile.setBlacklisted(REFUND, true);

        vm.expectRevert(abi.encodeWithSelector(PausableBlacklistToken.Blacklisted.selector, REFUND));
        vault.settle(ATOM, REFUND, 10_000, SELLER, 0, COMPANY, 0, ECOSYSTEM, 0, address(0), 0);
        assertFalse(vault.escrowOf(ATOM).settled);
        assertEq(vault.totalAccounted(address(hostile)), 10_000);

        hostile.setBlacklisted(REFUND, false);
        vault.settle(ATOM, REFUND, 10_000, SELLER, 0, COMPANY, 0, ECOSYSTEM, 0, address(0), 0);
        assertEq(hostile.balanceOf(REFUND), 10_000);
    }

    function test_BlacklistedVaultFreezesTokenUntilIssuerUnblocksIt() public {
        PausableBlacklistToken hostile = new PausableBlacklistToken();
        hostile.mint(PAYER, 10_000);
        vm.prank(PAYER);
        hostile.approve(address(vault), type(uint256).max);
        _depositToken(ATOM, address(hostile), 10_000);
        hostile.setBlacklisted(address(vault), true);

        vm.expectRevert(
            abi.encodeWithSelector(PausableBlacklistToken.Blacklisted.selector, address(vault))
        );
        vault.settle(ATOM, REFUND, 10_000, SELLER, 0, COMPANY, 0, ECOSYSTEM, 0, address(0), 0);
        assertFalse(vault.escrowOf(ATOM).settled);
        assertEq(vault.totalAccounted(address(hostile)), 10_000);

        hostile.setBlacklisted(address(vault), false);
        vault.settle(ATOM, REFUND, 10_000, SELLER, 0, COMPANY, 0, ECOSYSTEM, 0, address(0), 0);
        assertEq(hostile.balanceOf(REFUND), 10_000);
    }

    function test_CallbackCannotReenterEmergencyWithdrawalDuringSettlement() public {
        CallbackToken hostile = new CallbackToken();
        hostile.mint(PAYER, 10_000);
        vm.prank(PAYER);
        hostile.approve(address(vault), type(uint256).max);
        _depositToken(ATOM, address(hostile), 10_000);
        vault.grantRole(vault.EMERGENCY_ROLE(), address(hostile));
        hostile.configureCallback(
            address(vault),
            abi.encodeCall(vault.emergencyWithdrawExcess, (address(hostile), RESCUE, 1)),
            false
        );

        // The first one-unit payout leaves 9,999 tokens as apparent excess because settlement
        // effects are already written. Without nonReentrant, the token has both the role and
        // available balance needed to steal one unit through the callback.
        vault.settle(ATOM, REFUND, 1, SELLER, 9_999, COMPANY, 0, ECOSYSTEM, 0, address(0), 0);

        assertFalse(hostile.lastCallbackSuccess());
        assertTrue(vault.escrowOf(ATOM).settled);
        assertEq(vault.totalAccounted(address(hostile)), 0);
        assertEq(hostile.balanceOf(REFUND), 1);
        assertEq(hostile.balanceOf(SELLER), 9_999);
        assertEq(hostile.balanceOf(RESCUE), 0);
    }

    function test_HeldFeeHasSeparateAttributionAndConservesDeposit() public {
        _deposit(100);
        vault.settle(ATOM, REFUND, 34, SELLER, 51, COMPANY, 0, ECOSYSTEM, 0, address(0xFEE), 15);
        assertEq(token.balanceOf(REFUND), 34);
        assertEq(token.balanceOf(SELLER), 51);
        assertEq(token.balanceOf(address(0xFEE)), 0);
        assertEq(vault.totalAccounted(address(token)), 15);
        assertEq(vault.totalFeeClaims(address(token)), 15);
        vm.expectEmit(true, true, true, true, address(vault));
        emit EscrowVault.DisputeFeeHeld(ATOM, address(token), address(0xFEE), 15);
        vault.claimFee(ATOM, IEscrowVault.FeeKind.DISPUTE);
        assertEq(token.balanceOf(address(0xFEE)), 15);
        assertEq(vault.totalAccounted(address(token)), 0);
        assertEq(vault.activeEscrowsForConfig(CONFIG), 0);
        assertTrue(vault.escrowOf(ATOM).settled);
    }

    function test_NoReturnTokenWorksThroughSafeERC20AndExactDeltas() public {
        NoReturnToken usdtLike = new NoReturnToken();
        usdtLike.mint(PAYER, 10_000_000);
        vm.prank(PAYER);
        usdtLike.approve(address(vault), type(uint256).max);

        _depositToken(ATOM, address(usdtLike), 10_000_000);
        vault.settle(ATOM, REFUND, 10_000_000, SELLER, 0, COMPANY, 0, ECOSYSTEM, 0, address(0), 0);

        assertEq(usdtLike.balanceOf(REFUND), 10_000_000);
        assertEq(usdtLike.balanceOf(address(vault)), 0);
        assertEq(vault.totalAccounted(address(usdtLike)), 0);
        assertTrue(vault.isSolvent(address(usdtLike)));
    }

    function test_ExtraDepositorRoleCannotDepositForAtomCore() public {
        vault.grantRole(vault.DEPOSITOR_ROLE(), EXTRA_ROLE_HOLDER);

        vm.expectRevert(
            abi.encodeWithSelector(EscrowVault.UnauthorizedAtomCore.selector, EXTRA_ROLE_HOLDER)
        );
        vm.prank(EXTRA_ROLE_HOLDER);
        vault.deposit(
            keccak256("unauthorized-deposit"),
            CONFIG,
            address(this),
            address(token),
            BUYER,
            PAYER,
            REFUND,
            1
        );
    }

    function test_ExtraSettlerRoleCannotSettleSnapshotOwnedByAnotherEngine() public {
        _deposit(100);
        vault.grantRole(vault.SETTLER_ROLE(), EXTRA_ROLE_HOLDER);

        vm.expectRevert(
            abi.encodeWithSelector(
                EscrowVault.UnauthorizedSettlementEngine.selector, address(this), EXTRA_ROLE_HOLDER
            )
        );
        vm.prank(EXTRA_ROLE_HOLDER);
        vault.settle(ATOM, REFUND, 100, SELLER, 0, COMPANY, 0, ECOSYSTEM, 0, address(0), 0);

        assertFalse(vault.escrowOf(ATOM).settled);
        assertEq(vault.totalAccounted(address(token)), 100);
    }

    function testFuzz_DistributionMustEqualDeposit(uint96 amount, uint96 buyerOut) public {
        amount = uint96(bound(amount, 1, 1_000 ether));
        buyerOut = uint96(bound(buyerOut, 0, amount));
        _deposit(amount);

        uint256 invalidSellerOut = uint256(amount) - buyerOut + 1;
        vm.expectRevert(
            abi.encodeWithSelector(
                EscrowVault.DistributionMismatch.selector,
                uint256(amount),
                uint256(buyerOut) + invalidSellerOut
            )
        );
        vault.settle(
            ATOM,
            REFUND,
            buyerOut,
            SELLER,
            invalidSellerOut,
            COMPANY,
            0,
            ECOSYSTEM,
            0,
            address(0),
            0
        );
    }

    function testFuzz_ExactTokenDepositAndSettlementRemainSolvent(uint96 amount, uint96 buyerOut)
        public
    {
        amount = uint96(bound(amount, 1, 1_000 ether));
        buyerOut = uint96(bound(buyerOut, 0, amount));
        _deposit(amount);
        assertTrue(vault.isSolvent(address(token)));

        vault.settle(
            ATOM,
            REFUND,
            buyerOut,
            SELLER,
            uint256(amount) - buyerOut,
            COMPANY,
            0,
            ECOSYSTEM,
            0,
            address(0),
            0
        );

        assertTrue(vault.isSolvent(address(token)));
        assertEq(token.balanceOf(address(vault)), 0);
        assertEq(vault.totalAccounted(address(token)), 0);
    }

    function _deposit(uint256 amount) private {
        vault.deposit(ATOM, CONFIG, address(this), address(token), BUYER, PAYER, REFUND, amount);
    }

    function _depositToken(bytes32 atomId, address settlementToken, uint256 amount) private {
        vault.deposit(atomId, CONFIG, address(this), settlementToken, BUYER, PAYER, REFUND, amount);
    }
}
