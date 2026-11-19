// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { ISinSaleFeeRates } from "../../src/interfaces/ISettlementFeePolicy.sol";
import { IAtomCore } from "../../src/interfaces/IAtomCore.sol";
import { IEscrowVault } from "../../src/interfaces/IEscrowVault.sol";
import { Test } from "forge-std/Test.sol";

import { AssetRegistry } from "../../src/asset/AssetRegistry.sol";
import { EscrowVault } from "../../src/settlement/EscrowVault.sol";
import { SettlementEngine } from "../../src/settlement/SettlementEngine.sol";
import { SettlementFeePolicy } from "../../src/settlement/SettlementFeePolicy.sol";
import { ATPTypes } from "../../src/types/ATPTypes.sol";
import { MockERC20 } from "./mocks/MockTokens.sol";

contract SettlementEngineTest is Test {
    MockERC20 internal sin;
    MockERC20 internal stablecoin;
    SettlementFeePolicy internal policy;
    EscrowVault internal vault;
    AssetRegistry internal registry;
    SettlementEngine internal engine;

    address internal constant BUYER = address(0xB0B);
    address internal constant PAYER = address(0xA11CE);
    address internal constant REFUND = address(0xBEEF);
    address internal constant SELLER = address(0x5E11);
    address internal constant COMPANY = address(0xC011);
    address internal constant ECOSYSTEM = address(0xEC05);
    address internal constant EXTRA_ROLE_HOLDER = address(0xBAD);

    bytes32 internal constant CONFIG = keccak256("config");
    bytes32 internal constant OTHER_CONFIG = keccak256("other-config");
    bytes32 internal constant OBJECT_REF = keccak256("asset");
    bytes32 internal ASSET;

    function setUp() public {
        sin = new MockERC20("Sinera", "SIN");
        stablecoin = new MockERC20("USD Stable", "USDS");
        vault = new EscrowVault(address(this), address(this));
        policy = new SettlementFeePolicy(
            address(this),
            address(this),
            address(vault),
            address(sin),
            COMPANY,
            ECOSYSTEM,
            address(0xFEE)
        );
        policy.enableStablecoin(address(stablecoin));

        registry = new AssetRegistry(address(this), address(this));
        engine = new SettlementEngine(address(this), address(this), vault, registry, policy);

        vault.grantRole(vault.DEPOSITOR_ROLE(), address(this));
        vault.grantRole(vault.SETTLER_ROLE(), address(engine));
        registry.grantRole(registry.RESERVER_ROLE(), address(this));
        registry.grantRole(registry.SETTLER_ROLE(), address(engine));

        ASSET = registry.createAssetFor(SELLER, OBJECT_REF, type(uint128).max, 1, 1);
        sin.mint(PAYER, type(uint128).max);
        stablecoin.mint(PAYER, type(uint128).max);
        vm.startPrank(PAYER);
        sin.approve(address(vault), type(uint256).max);
        stablecoin.approve(address(vault), type(uint256).max);
        vm.stopPrank();
    }

    function test_FullSINReleaseCharges150BpsOnlyOnSellerGross() public {
        bytes32 atomId = keccak256("release");
        _prepare(atomId, sin, 100_000, 100);
        ATPTypes.SettlementDecision memory decision =
            _decision(ATPTypes.TerminalOutcome.RELEASE, 10_000, 100, 0, 0, 0);

        ATPTypes.SettlementResult memory result = engine.settle(
            CONFIG,
            atomId,
            BUYER,
            SELLER,
            policy.snapshot(address(sin)),
            decision,
            _route(decision.outcome)
        );

        assertEq(result.buyerOut, 0);
        assertEq(result.companyFee + result.ecosystemFee, 1_500);
        assertEq(result.companyFee, 750);
        assertEq(result.ecosystemFee, 750);
        assertEq(result.sellerOut, 98_500);
        assertEq(sin.balanceOf(SELLER), 98_500);
        assertEq(sin.balanceOf(COMPANY) + sin.balanceOf(ECOSYSTEM), 0);
        assertEq(vault.totalAccounted(address(sin)), 1_500);
        assertEq(vault.totalFeeClaims(address(sin)), 1_500);
        vault.claimFee(atomId, IEscrowVault.FeeKind.COMPANY);
        vault.claimFee(atomId, IEscrowVault.FeeKind.ECOSYSTEM);
        assertEq(sin.balanceOf(COMPANY), 750);
        assertEq(sin.balanceOf(ECOSYSTEM), 750);
        assertEq(registry.entitlementOf(ASSET, BUYER), 100);
        assertEq(vault.totalAccounted(address(sin)), 0);
        assertTrue(engine.settled(atomId));
    }

    function test_DisputedSplitChargesBothAllocationsAndConservesValue() public {
        bytes32 atomId = keccak256("split");
        _prepare(atomId, stablecoin, 100_000, 100);
        ATPTypes.SettlementDecision memory decision =
            _decision(ATPTypes.TerminalOutcome.SPLIT, 4_000, 70, 0, 30, 0);

        ATPTypes.SettlementResult memory result = engine.settle(
            CONFIG,
            atomId,
            BUYER,
            SELLER,
            policy.snapshot(address(stablecoin)),
            decision,
            _route(decision.outcome)
        );

        uint256 expectedFee = 15_000;
        assertEq(result.buyerOut, 51_000);
        assertEq(result.companyFee + result.ecosystemFee, 0);
        assertEq(result.heldDisputeFee, expectedFee);
        assertEq(result.sellerOut, 34_000);
        assertEq(result.buyerOut + result.sellerOut + result.heldDisputeFee, 100_000);
        assertEq(stablecoin.balanceOf(REFUND), 51_000);
        assertEq(stablecoin.balanceOf(address(0xFEE)), 0);
        assertEq(vault.totalFeeClaims(address(stablecoin)), expectedFee);
        vault.claimFee(atomId, IEscrowVault.FeeKind.DISPUTE);
        assertEq(stablecoin.balanceOf(address(0xFEE)), 15_000);
        assertEq(registry.entitlementOf(ASSET, BUYER), 70);
        assertTrue(registry.conservationHolds(ASSET));
    }

    function test_DisputedFullRefundChargesFee() public {
        bytes32 atomId = keccak256("refund");
        _prepare(atomId, sin, 100_000, 100);
        ATPTypes.SettlementDecision memory decision =
            _decision(ATPTypes.TerminalOutcome.REFUND, 0, 0, 0, 100, 0);

        ATPTypes.SettlementResult memory result = engine.settle(
            CONFIG,
            atomId,
            BUYER,
            SELLER,
            policy.snapshot(address(sin)),
            decision,
            _route(decision.outcome)
        );

        assertEq(result.buyerOut, 85_000);
        assertEq(result.sellerOut, 0);
        assertEq(result.heldDisputeFee, 15_000);
        assertEq(result.companyFee, 0);
        assertEq(result.ecosystemFee, 0);
        assertEq(sin.balanceOf(REFUND), 85_000);
    }

    function test_DisabledStablecoinRejectsNewSnapshotButOldSnapshotStillSettles() public {
        bytes32 atomId = keccak256("disabled-token-old-atom");
        ATPTypes.FeeSnapshot memory oldSnapshot = policy.snapshot(address(stablecoin));
        _prepare(atomId, stablecoin, 100_000, 100);
        policy.disableStablecoin(address(stablecoin));

        vm.expectRevert(
            abi.encodeWithSelector(
                SettlementFeePolicy.UnsupportedSettlementToken.selector, address(stablecoin)
            )
        );
        policy.snapshot(address(stablecoin));

        ATPTypes.SettlementDecision memory decision =
            _decision(ATPTypes.TerminalOutcome.RELEASE, 10_000, 100, 0, 0, 0);
        ATPTypes.SettlementResult memory result = engine.settle(
            CONFIG, atomId, BUYER, SELLER, oldSnapshot, decision, _route(decision.outcome)
        );

        assertEq(result.sellerOut, 97_500);
        assertEq(result.companyFee + result.ecosystemFee, 2_500);
        assertTrue(engine.settled(atomId));
        assertTrue(vault.escrowOf(atomId).settled);
        assertEq(vault.totalAccounted(address(stablecoin)), 2_500);
        vault.claimFee(atomId, IEscrowVault.FeeKind.COMPANY);
        vault.claimFee(atomId, IEscrowVault.FeeKind.ECOSYSTEM);
        assertEq(vault.totalAccounted(address(stablecoin)), 0);
    }

    function test_CancelledAtomRefundsValueAndUnlocksAsset() public {
        bytes32 atomId = keccak256("cancelled");
        _prepare(atomId, sin, 100_000, 100);
        ATPTypes.SettlementDecision memory decision =
            _decision(ATPTypes.TerminalOutcome.CANCELLED, 0, 0, 0, 100, 0);

        ATPTypes.SettlementResult memory result = engine.settle(
            CONFIG,
            atomId,
            BUYER,
            SELLER,
            policy.snapshot(address(sin)),
            decision,
            _route(decision.outcome)
        );

        assertEq(result.buyerOut, 100_000);
        assertEq(result.sellerOut + result.companyFee + result.ecosystemFee, 0);
        assertEq(registry.assetOf(ASSET).available, type(uint128).max);
        assertEq(registry.lockedQuantity(atomId), 0);
    }

    function test_ExpiredAtomRefundsValueAndUnlocksAsset() public {
        bytes32 atomId = keccak256("expired");
        _prepare(atomId, stablecoin, 100_000, 100);
        ATPTypes.SettlementDecision memory decision =
            _decision(ATPTypes.TerminalOutcome.EXPIRED, 0, 0, 0, 100, 0);

        ATPTypes.SettlementResult memory result = engine.settle(
            CONFIG,
            atomId,
            BUYER,
            SELLER,
            policy.snapshot(address(stablecoin)),
            decision,
            _route(decision.outcome)
        );

        assertEq(result.buyerOut, 100_000);
        assertEq(result.sellerOut + result.companyFee + result.ecosystemFee, 0);
        assertEq(registry.assetOf(ASSET).available, type(uint128).max);
        assertEq(registry.lockedQuantity(atomId), 0);
    }

    function test_AssetFailureRollsBackEscrowSettlement() public {
        bytes32 atomId = keccak256("atomicity");
        _prepare(atomId, sin, 100_000, 100);
        ATPTypes.SettlementDecision memory invalidDecision =
            _decision(ATPTypes.TerminalOutcome.RELEASE, 10_000, 99, 0, 0, 0);
        ATPTypes.FeeSnapshot memory fee = policy.snapshot(address(sin));

        vm.expectRevert(
            abi.encodeWithSelector(SettlementEngine.AssetConservationViolation.selector, 100, 99)
        );
        engine.settle(
            CONFIG, atomId, BUYER, SELLER, fee, invalidDecision, _route(invalidDecision.outcome)
        );

        assertEq(sin.balanceOf(address(vault)), 100_000);
        assertEq(vault.totalAccounted(address(sin)), 100_000);
        assertFalse(vault.escrowOf(atomId).settled);
        assertEq(registry.lockedQuantity(atomId), 100);
        assertFalse(engine.settled(atomId));
    }

    function test_AssetRegistryRevertAfterVaultCallRollsBackAllValueTransfers() public {
        bytes32 atomId = keccak256("asset-revert-after-vault");
        vault.deposit(atomId, CONFIG, address(engine), address(sin), BUYER, PAYER, REFUND, 100_000);
        registry.reserve(OTHER_CONFIG, atomId, ASSET, address(engine), SELLER, 100);

        ATPTypes.SettlementDecision memory decision =
            _decision(ATPTypes.TerminalOutcome.RELEASE, 10_000, 100, 0, 0, 0);
        ATPTypes.FeeSnapshot memory fee = policy.snapshot(address(sin));

        vm.expectRevert(
            abi.encodeWithSelector(AssetRegistry.ConfigMismatch.selector, OTHER_CONFIG, CONFIG)
        );
        engine.settle(CONFIG, atomId, BUYER, SELLER, fee, decision, _route(decision.outcome));

        assertEq(sin.balanceOf(address(vault)), 100_000);
        assertEq(sin.balanceOf(SELLER), 0);
        assertEq(sin.balanceOf(COMPANY), 0);
        assertEq(sin.balanceOf(ECOSYSTEM), 0);
        assertEq(vault.totalAccounted(address(sin)), 100_000);
        assertFalse(vault.escrowOf(atomId).settled);
        assertEq(registry.lockedQuantity(atomId), 100);
        assertFalse(engine.settled(atomId));
    }

    function test_RevokedVaultSettlerRoleDoesNotBlockSnapshottedEngine() public {
        bytes32 atomId = keccak256("vault-revert");
        _prepare(atomId, sin, 100_000, 100);
        vault.revokeRole(vault.SETTLER_ROLE(), address(engine));

        ATPTypes.SettlementDecision memory decision =
            _decision(ATPTypes.TerminalOutcome.RELEASE, 10_000, 100, 0, 0, 0);
        ATPTypes.FeeSnapshot memory fee = policy.snapshot(address(sin));

        engine.settle(CONFIG, atomId, BUYER, SELLER, fee, decision, _route(decision.outcome));

        assertEq(vault.totalAccounted(address(sin)), 1_500);
        assertTrue(vault.escrowOf(atomId).settled);
        assertEq(registry.lockedQuantity(atomId), 0);
        assertTrue(engine.settled(atomId));
        assertEq(sin.balanceOf(SELLER), 98_500);
    }

    function test_DoubleSettlementReverts() public {
        bytes32 atomId = keccak256("double");
        _prepare(atomId, sin, 100_000, 100);
        ATPTypes.SettlementDecision memory decision =
            _decision(ATPTypes.TerminalOutcome.RELEASE, 10_000, 100, 0, 0, 0);
        ATPTypes.FeeSnapshot memory fee = policy.snapshot(address(sin));
        engine.settle(CONFIG, atomId, BUYER, SELLER, fee, decision, _route(decision.outcome));

        vm.expectRevert(abi.encodeWithSelector(SettlementEngine.AlreadySettled.selector, atomId));
        engine.settle(CONFIG, atomId, BUYER, SELLER, fee, decision, _route(decision.outcome));
    }

    function test_NonAdmittedFeePairRevertsAtSettlement() public {
        bytes32 atomId = keccak256("non-admitted-fee-pair");
        _prepare(atomId, sin, 100_000, 100);
        ATPTypes.SettlementDecision memory decision =
            _decision(ATPTypes.TerminalOutcome.RELEASE, 10_000, 100, 0, 0, 0);
        _expectFeePairRejected(atomId, decision, ATPTypes.FeeClass.SIN, 250);
        _expectFeePairRejected(atomId, decision, ATPTypes.FeeClass.SIN, 100);
        _expectFeePairRejected(atomId, decision, ATPTypes.FeeClass.SUPPORTED_STABLECOIN, 150);
        _expectFeePairRejected(atomId, decision, ATPTypes.FeeClass.SUPPORTED_STABLECOIN, 300);
        _expectFeePairRejected(atomId, decision, ATPTypes.FeeClass.NONE, 0);
        assertFalse(engine.settled(atomId));

        ATPTypes.FeeSnapshot memory fee = policy.snapshot(address(sin));
        engine.settle(CONFIG, atomId, BUYER, SELLER, fee, decision, _route(decision.outcome));
        assertTrue(engine.settled(atomId));
    }

    function _expectFeePairRejected(
        bytes32 atomId,
        ATPTypes.SettlementDecision memory decision,
        ATPTypes.FeeClass feeClass,
        uint16 totalFeeBps
    ) private {
        ATPTypes.FeeSnapshot memory fee = policy.snapshot(address(sin));
        fee.feeClass = feeClass;
        fee.totalFeeBps = totalFeeBps;
        vm.expectRevert(
            abi.encodeWithSelector(
                SettlementEngine.InvalidFeeSnapshot.selector, feeClass, totalFeeBps
            )
        );
        engine.settle(CONFIG, atomId, BUYER, SELLER, fee, decision, _route(decision.outcome));
    }

    function test_OnlyImmutableAtomCoreCanSettle() public {
        bytes32 atomId = keccak256("auth");
        _prepare(atomId, sin, 100_000, 100);
        ATPTypes.SettlementDecision memory decision =
            _decision(ATPTypes.TerminalOutcome.RELEASE, 10_000, 100, 0, 0, 0);
        ATPTypes.FeeSnapshot memory fee = policy.snapshot(address(sin));

        vm.prank(address(0xBAD));
        vm.expectRevert();
        engine.settle(CONFIG, atomId, BUYER, SELLER, fee, decision, _route(decision.outcome));
    }

    function test_ExtraGrantedAtomCoreRoleCannotSettleForBoundCore() public {
        bytes32 atomId = keccak256("extra-atom-core-role");
        _prepare(atomId, sin, 100_000, 100);
        ATPTypes.SettlementDecision memory decision =
            _decision(ATPTypes.TerminalOutcome.RELEASE, 10_000, 100, 0, 0, 0);
        ATPTypes.FeeSnapshot memory fee = policy.snapshot(address(sin));
        engine.grantRole(engine.ATOM_CORE_ROLE(), EXTRA_ROLE_HOLDER);

        vm.expectRevert(
            abi.encodeWithSelector(
                SettlementEngine.UnauthorizedAtomCore.selector, EXTRA_ROLE_HOLDER
            )
        );
        vm.prank(EXTRA_ROLE_HOLDER);
        engine.settle(CONFIG, atomId, BUYER, SELLER, fee, decision, _route(decision.outcome));

        assertFalse(engine.settled(atomId));
        assertFalse(vault.escrowOf(atomId).settled);
        assertEq(registry.lockedQuantity(atomId), 100);
    }

    function testFuzz_FeeRoundingAndValueConservation(
        uint96 grossSeed,
        uint16 sellerShareSeed,
        bool useSin,
        bool useAward
    ) public {
        uint256 gross = bound(grossSeed, 1, type(uint96).max);
        uint16 sellerShareBps = uint16(bound(sellerShareSeed, 1, 9_999));
        bytes32 atomId = keccak256(abi.encode(gross, sellerShareBps, useSin));
        MockERC20 token = useSin ? sin : stablecoin;
        _prepare(atomId, token, gross, 100);

        ATPTypes.SettlementDecision memory decision =
            _decision(ATPTypes.TerminalOutcome.SPLIT, sellerShareBps, 100, 0, 0, 0);
        ATPTypes.FeeSnapshot memory fee = policy.snapshot(address(token));
        IAtomCore.FinalizationRoute route = useAward
            ? IAtomCore.FinalizationRoute.DISPUTE_ARBITRATION_AWARD
            : _route(decision.outcome);
        ATPTypes.SettlementResult memory result =
            engine.settle(CONFIG, atomId, BUYER, SELLER, fee, decision, route);

        uint256 sellerGross = gross * sellerShareBps / 10_000;
        uint256 expectedFee = gross * fee.disputeFeeBps / 10_000;
        uint256 sellerFee = sellerGross * fee.disputeFeeBps / 10_000;
        assertEq(result.companyFee + result.ecosystemFee, 0);
        assertEq(result.heldDisputeFee, expectedFee);
        assertEq(result.sellerOut, sellerGross - sellerFee);
        assertEq(result.buyerOut, gross - sellerGross - (expectedFee - sellerFee));
        assertEq(result.buyerOut + result.sellerOut + result.heldDisputeFee, gross);
    }

    function test_TinyAllocationsAssignRemainderToBuyer() public {
        bytes32 atomId = keccak256("rounding-remainder");
        _prepare(atomId, sin, 7, 100);
        ATPTypes.SettlementDecision memory decision =
            _decision(ATPTypes.TerminalOutcome.SPLIT, 6_000, 100, 0, 0, 0);
        ATPTypes.SettlementResult memory result = engine.settle(
            CONFIG,
            atomId,
            BUYER,
            SELLER,
            policy.snapshot(address(sin)),
            decision,
            IAtomCore.FinalizationRoute.DISPUTE_SINERA_SELLER
        );
        // Gross = 4/3, total fee = 1, seller fee = 0, buyer fee = 1.
        assertEq(result.sellerOut, 4);
        assertEq(result.buyerOut, 2);
        assertEq(result.heldDisputeFee, 1);
        assertEq(result.companyFee + result.ecosystemFee, 0);
    }

    function test_DisputeFeeHandlesMaximumUint256WithoutOverflow() public {
        MockERC20 token = new MockERC20("Maximum", "MAX");
        policy.enableStablecoin(address(token));
        token.mint(PAYER, type(uint256).max);
        vm.prank(PAYER);
        token.approve(address(vault), type(uint256).max);
        bytes32 atomId = keccak256("maximum-dispute");
        _prepare(atomId, token, type(uint256).max, 100);
        ATPTypes.SettlementDecision memory decision =
            _decision(ATPTypes.TerminalOutcome.RELEASE, 10_000, 100, 0, 0, 0);
        ATPTypes.SettlementResult memory result = engine.settle(
            CONFIG,
            atomId,
            BUYER,
            SELLER,
            policy.snapshot(address(token)),
            decision,
            IAtomCore.FinalizationRoute.DISPUTE_SINERA_BUYER
        );
        uint256 expectedFee = (type(uint256).max / 20) * 3 + (type(uint256).max % 20) * 3 / 20;
        assertEq(result.heldDisputeFee, expectedFee);
        assertEq(result.sellerOut, type(uint256).max - expectedFee);
        assertEq(result.buyerOut, 0);
    }

    function test_InvalidRouteCannotSelectOrdinaryFeeForSplit() public {
        bytes32 atomId = keccak256("invalid-route");
        _prepare(atomId, sin, 100, 100);
        ATPTypes.SettlementDecision memory decision =
            _decision(ATPTypes.TerminalOutcome.SPLIT, 6_000, 100, 0, 0, 0);
        ATPTypes.FeeSnapshot memory fee = policy.snapshot(address(sin));
        vm.expectRevert(
            abi.encodeWithSelector(
                SettlementEngine.InvalidFinalizationRoute.selector,
                IAtomCore.FinalizationRoute.BUYER_COMPLETION_ROOT,
                ATPTypes.TerminalOutcome.SPLIT
            )
        );
        engine.settle(
            CONFIG,
            atomId,
            BUYER,
            SELLER,
            fee,
            decision,
            IAtomCore.FinalizationRoute.BUYER_COMPLETION_ROOT
        );
        assertFalse(engine.settled(atomId));
        assertFalse(vault.escrowOf(atomId).settled);
    }

    function testFuzz_SelfSettlementConservesBothAllocations(uint96 amountSeed, uint16 shareSeed)
        public
    {
        uint256 amount = bound(amountSeed, 1, type(uint96).max);
        uint16 share = uint16(bound(shareSeed, 0, 10_000));
        bytes32 atomId = keccak256("self-settlement-fuzz");
        _prepare(atomId, sin, amount, 100);
        ATPTypes.TerminalOutcome outcome = share == 0
            ? ATPTypes.TerminalOutcome.REFUND
            : share == 10_000 ? ATPTypes.TerminalOutcome.RELEASE : ATPTypes.TerminalOutcome.SPLIT;
        ATPTypes.SettlementDecision memory decision = _decision(outcome, share, 100, 0, 0, 0);
        ATPTypes.SettlementResult memory result = engine.settle(
            CONFIG,
            atomId,
            BUYER,
            SELLER,
            policy.snapshot(address(sin)),
            decision,
            IAtomCore.FinalizationRoute.DISPUTE_BUYER_SELLER
        );
        uint256 sellerGross = amount * share / 10_000;
        uint256 fee = amount / 20;
        assertEq(result.heldDisputeFee, fee);
        assertEq(result.sellerOut, sellerGross - sellerGross / 20);
        assertEq(result.buyerOut, amount - sellerGross - (fee - sellerGross / 20));
        assertEq(result.buyerOut + result.sellerOut + result.heldDisputeFee, amount);
        assertEq(result.companyFee + result.ecosystemFee, 0);
        assertEq(sin.balanceOf(address(0xFEE)), 0);
        assertEq(vault.totalFeeClaims(address(sin)), fee);
        assertEq(vault.totalAccounted(address(sin)), fee);
        if (fee != 0) vault.claimFee(atomId, IEscrowVault.FeeKind.DISPUTE);
        assertEq(sin.balanceOf(address(0xFEE)), fee);
        assertEq(vault.totalAccounted(address(sin)), 0);
    }

    function _allowElection(bytes32 atomId) private {
        IAtomCore.ReceiptData memory atom;
        atom.rootSeller = SELLER;
        vm.mockCall(
            address(this), abi.encodeCall(IAtomCore.receiptData, (atomId)), abi.encode(atom)
        );
    }

    function _settleStable(bytes32 atomId, IAtomCore.FinalizationRoute route)
        private
        returns (ATPTypes.SettlementResult memory)
    {
        return engine.settle(
            CONFIG,
            atomId,
            BUYER,
            SELLER,
            policy.snapshot(address(stablecoin)),
            _decision(ATPTypes.TerminalOutcome.RELEASE, 10_000, 100, 0, 0, 0),
            route
        );
    }

    function _publish(uint64 numerator, uint64 denominator, uint64 expiresAt) private {
        policy.setSinRatePublisher(address(stablecoin), address(this));
        policy.publishSinRate(address(stablecoin), numerator, denominator, expiresAt);
    }

    function test_OptionalFeeFallbacksAlwaysReleaseOnTimeout() public {
        uint64 deadline = uint64(block.timestamp + 1 days);
        sin.mint(SELLER, 1_500);
        for (uint8 scenario = 0; scenario < 7; ++scenario) {
            bytes32 atomId = keccak256(abi.encode("fallback", scenario));
            _prepare(atomId, stablecoin, 100_000, 100);
            _allowElection(atomId);
            uint64 nowTime = uint64(vm.getBlockTimestamp());
            _publish(1, 1, scenario == 1 ? nowTime + 1 : deadline);
            if (scenario == 0) policy.setSinRatePublisher(address(stablecoin), address(0));
            vm.startPrank(SELLER);
            engine.setSinFeeElection(
                atomId, scenario == 2 ? 1_499 : 1_500, scenario == 3 ? nowTime + 1 : deadline
            );
            sin.approve(address(engine), scenario == 4 ? 1_499 : 1_500);
            if (scenario == 5) sin.transfer(address(0xCAFE), 1);
            if (scenario == 6) engine.setSinFeeElection(atomId, 0, 0);
            vm.stopPrank();
            vm.warp(nowTime + 2);
            ATPTypes.SettlementResult memory result =
                _settleStable(atomId, IAtomCore.FinalizationRoute.ACTIVE_TIMEOUT);
            assertEq(result.sellerOut, 97_500);
            assertEq(result.companyFee + result.ecosystemFee, 2_500);
            assertEq(
                vault.feeClaimOf(atomId, IEscrowVault.FeeKind.COMPANY).token, address(stablecoin)
            );
            assertEq(vault.totalAccounted(address(sin)), 0);
            if (scenario == 5) sin.mint(SELLER, 1);
        }
    }

    function test_UnavailableOrMalformedRateGetterFallsBackOnTimeout() public {
        uint64 deadline = uint64(block.timestamp + 1 days);
        bytes memory query = abi.encodeCall(ISinSaleFeeRates.sinRates, (address(stablecoin)));
        bytes[4] memory invalidRates = [
            bytes(""),
            hex"01",
            abi.encode(uint256(type(uint64).max) + 1, uint256(1), deadline),
            bytes("unsupported")
        ];
        sin.mint(SELLER, 1_500);
        vm.prank(SELLER);
        sin.approve(address(engine), 1_500);
        for (uint256 i; i < invalidRates.length; ++i) {
            bytes32 atomId = keccak256(abi.encode("missing-rate", i));
            _prepare(atomId, stablecoin, 100_000, 100);
            _allowElection(atomId);
            vm.prank(SELLER);
            engine.setSinFeeElection(atomId, 1_500, deadline);
            if (i == 3) {
                vm.mockCallRevert(address(policy), query, invalidRates[i]);
            } else {
                vm.mockCall(address(policy), query, invalidRates[i]);
            }
            ATPTypes.SettlementResult memory result =
                _settleStable(atomId, IAtomCore.FinalizationRoute.ACTIVE_TIMEOUT);
            assertEq(result.sellerOut, 97_500);
            assertEq(
                vault.feeClaimOf(atomId, IEscrowVault.FeeKind.COMPANY).token, address(stablecoin)
            );
            assertEq(sin.balanceOf(SELLER), 1_500);
            assertEq(sin.allowance(SELLER, address(engine)), 1_500);
        }
    }

    function test_AssetFailureRollsBackSellerSinDebitAndClaims() public {
        bytes32 atomId = keccak256("sin-asset-rollback");
        vault.deposit(
            atomId, CONFIG, address(engine), address(stablecoin), BUYER, PAYER, REFUND, 100_000
        );
        registry.reserve(OTHER_CONFIG, atomId, ASSET, address(engine), SELLER, 100);
        _allowElection(atomId);
        uint64 deadline = uint64(block.timestamp + 1 days);
        _publish(1, 1, deadline);
        sin.mint(SELLER, 1_500);
        vm.startPrank(SELLER);
        engine.setSinFeeElection(atomId, 1_500, deadline);
        sin.approve(address(engine), 1_500);
        vm.stopPrank();
        ATPTypes.FeeSnapshot memory fee = policy.snapshot(address(stablecoin));
        vm.expectRevert(
            abi.encodeWithSelector(AssetRegistry.ConfigMismatch.selector, OTHER_CONFIG, CONFIG)
        );
        engine.settle(
            CONFIG,
            atomId,
            BUYER,
            SELLER,
            fee,
            _decision(ATPTypes.TerminalOutcome.RELEASE, 10_000, 100, 0, 0, 0),
            IAtomCore.FinalizationRoute.ACTIVE_TIMEOUT
        );
        assertEq(sin.balanceOf(SELLER), 1_500);
        assertEq(sin.allowance(SELLER, address(engine)), 1_500);
        assertEq(vault.totalAccounted(address(sin)), 0);
        assertEq(vault.activeFeeClaimsForConfig(CONFIG), 0);
        assertEq(vault.totalAccounted(address(stablecoin)), 100_000);
        assertFalse(engine.settled(atomId));
    }

    function test_DisputeFeeRemainsStableForEveryRouteDespiteElection() public {
        uint64 deadline = uint64(block.timestamp + 1 days);
        _publish(1, 1, deadline);
        sin.mint(SELLER, 10_000);
        vm.prank(SELLER);
        sin.approve(address(engine), 10_000);
        for (
            uint8 route = uint8(IAtomCore.FinalizationRoute.DISPUTE_BUYER_SELLER);
            route <= uint8(IAtomCore.FinalizationRoute.DISPUTE_ARBITRATION_AWARD);
            ++route
        ) {
            bytes32 atomId = keccak256(abi.encode("dispute", route));
            _prepare(atomId, stablecoin, 100_000, 100);
            _allowElection(atomId);
            vm.prank(SELLER);
            engine.setSinFeeElection(atomId, 2_000, deadline);
            ATPTypes.SettlementResult memory result =
                _settleStable(atomId, IAtomCore.FinalizationRoute(route));
            assertEq(
                result.heldDisputeFee,
                route == uint8(IAtomCore.FinalizationRoute.DISPUTE_BUYER_SELLER) ? 5_000 : 15_000
            );
            assertEq(
                vault.feeClaimOf(atomId, IEscrowVault.FeeKind.DISPUTE).token, address(stablecoin)
            );
            assertEq(sin.balanceOf(SELLER), 10_000);
            assertEq(sin.allowance(SELLER, address(engine)), 10_000);
        }
    }

    function test_FeeRoundsToZeroWithValidElectionAndQuote() public {
        bytes32 atomId = keccak256("micro-sale");
        _prepare(atomId, stablecoin, 50, 100);
        _allowElection(atomId);
        uint64 deadline = uint64(block.timestamp + 1 days);
        _publish(7, 2, deadline);
        vm.prank(SELLER);
        engine.setSinFeeElection(atomId, 0, deadline);
        ATPTypes.SettlementResult memory result =
            _settleStable(atomId, IAtomCore.FinalizationRoute.BUYER_COMPLETION_DELEGATE);
        assertEq(result.sellerOut, 50);
        assertEq(vault.activeFeeClaimsForConfig(CONFIG), 0);
    }

    function test_ElectionAndPublisherAuthorization() public {
        bytes32 atomId = keccak256("seller-only");
        _prepare(atomId, stablecoin, 100_000, 100);
        _allowElection(atomId);
        uint64 deadline = uint64(block.timestamp + 1 days);
        vm.prank(BUYER);
        vm.expectRevert(abi.encodeWithSelector(SettlementEngine.UnauthorizedSeller.selector, BUYER));
        engine.setSinFeeElection(atomId, type(uint256).max, deadline);

        policy.setSinRatePublisher(address(stablecoin), SELLER);
        vm.expectRevert(
            abi.encodeWithSelector(
                SettlementFeePolicy.UnauthorizedRatePublisher.selector,
                address(stablecoin),
                address(this)
            )
        );
        policy.publishSinRate(address(stablecoin), 1, 1, deadline);
        vm.startPrank(SELLER);
        vm.expectRevert(SettlementFeePolicy.InvalidSinRate.selector);
        policy.publishSinRate(address(stablecoin), 1, 0, deadline);
        vm.expectRevert(SettlementFeePolicy.InvalidSinRate.selector);
        policy.publishSinRate(address(stablecoin), 1, 1, uint64(block.timestamp));
        vm.expectRevert(SettlementEngine.InvalidElectionDeadline.selector);
        engine.setSinFeeElection(atomId, 1, 0);
        vm.expectRevert(abi.encodeWithSelector(SettlementEngine.UnauthorizedVault.selector, SELLER));
        engine.transferSinSaleFee(BUYER, 1);
        vm.stopPrank();
    }

    function _route(ATPTypes.TerminalOutcome outcome)
        private
        pure
        returns (IAtomCore.FinalizationRoute)
    {
        if (outcome == ATPTypes.TerminalOutcome.RELEASE) {
            return IAtomCore.FinalizationRoute.BUYER_COMPLETION_ROOT;
        }
        if (outcome == ATPTypes.TerminalOutcome.CANCELLED) {
            return IAtomCore.FinalizationRoute.CANCELLED;
        }
        if (outcome == ATPTypes.TerminalOutcome.EXPIRED) {
            return IAtomCore.FinalizationRoute.EXPIRED;
        }
        return IAtomCore.FinalizationRoute.DISPUTE_SINERA_BUYER;
    }

    function _prepare(bytes32 atomId, MockERC20 token, uint256 value, uint256 quantity) private {
        vault.deposit(atomId, CONFIG, address(engine), address(token), BUYER, PAYER, REFUND, value);
        registry.reserve(CONFIG, atomId, ASSET, address(engine), SELLER, quantity);
    }

    function _decision(
        ATPTypes.TerminalOutcome outcome,
        uint16 sellerShareBps,
        uint256 entitled,
        uint256 consumed,
        uint256 unlocked,
        uint256 burned
    ) private pure returns (ATPTypes.SettlementDecision memory) {
        return ATPTypes.SettlementDecision({
            outcome: outcome,
            sellerShareBps: sellerShareBps,
            entitledToBuyer: entitled,
            consumedForBuyer: consumed,
            unlockedToSeller: unlocked,
            burned: burned,
            resolutionId: bytes32(0)
        });
    }
}
