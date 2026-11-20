// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { Test } from "forge-std/Test.sol";
import { Math } from "openzeppelin-contracts/utils/math/Math.sol";

import { AssetRegistry } from "../../src/asset/AssetRegistry.sol";
import { IAtomCore } from "../../src/interfaces/IAtomCore.sol";
import { IEscrowVault } from "../../src/interfaces/IEscrowVault.sol";
import { EscrowVault } from "../../src/settlement/EscrowVault.sol";
import { SettlementEngine } from "../../src/settlement/SettlementEngine.sol";
import { SettlementFeePolicy } from "../../src/settlement/SettlementFeePolicy.sol";
import { ATPTypes } from "../../src/types/ATPTypes.sol";
import { MockERC20 } from "./mocks/MockTokens.sol";

/// @notice Pins the exact overflow bound of the SIN conversion in SettlementEngine._quoteSinFee.
contract SinFeeQuoteBoundaryTest is Test {
    uint64 internal constant NUMERATOR = 1_000;
    uint64 internal constant DENOMINATOR = 3;

    address internal constant BUYER = address(0xB0B);
    address internal constant PAYER = address(0xA11CE);
    address internal constant SELLER = address(0x5E11);
    bytes32 internal constant CONFIG = keccak256("config");

    MockERC20 internal sin;
    MockERC20 internal stablecoin;
    SettlementFeePolicy internal policy;
    EscrowVault internal vault;
    AssetRegistry internal registry;
    SettlementEngine internal engine;
    bytes32 internal asset;

    function setUp() public {
        sin = new MockERC20("Sinera", "SIN");
        stablecoin = new MockERC20("USD Stable", "USDS");
        vault = new EscrowVault(address(this), address(this));
        policy = new SettlementFeePolicy(
            address(this),
            address(this),
            address(vault),
            address(sin),
            address(0xC011),
            address(0xEC05),
            address(0xFEE)
        );
        policy.enableStablecoin(address(stablecoin));
        registry = new AssetRegistry(address(this), address(this));
        engine = new SettlementEngine(address(this), address(this), vault, registry, policy);
        vault.grantRole(vault.DEPOSITOR_ROLE(), address(this));
        registry.grantRole(registry.RESERVER_ROLE(), address(this));
        registry.grantRole(registry.SETTLER_ROLE(), address(engine));
        asset = registry.createAssetFor(SELLER, keccak256("asset"), 1_000, 1, 1);
        stablecoin.mint(PAYER, type(uint256).max);
        vm.prank(PAYER);
        stablecoin.approve(address(vault), type(uint256).max);
        policy.setSinRatePublisher(address(stablecoin), address(this));
        policy.publishSinRate(
            address(stablecoin), NUMERATOR, DENOMINATOR, uint64(block.timestamp + 1 days)
        );
    }

    /// @dev q = floor(MAX * d / n) is the largest representable basis. At q the SIN branch is
    ///      taken with the exact ceiling total; at q + 1 the release falls back without reverting.
    function test_ConversionGuardBoundaryIsExact() public {
        uint256 q = Math.mulDiv(type(uint256).max, DENOMINATOR, NUMERATOR);

        uint256 gross = _grossForBasis(q);
        uint256 total = Math.mulDiv(q, NUMERATOR, DENOMINATOR, Math.Rounding.Ceil);
        assertEq(total, type(uint256).max - 268, "boundary total");
        bytes32 atBoundary = _elected(keccak256("at-boundary"), gross, total);
        sin.mint(SELLER, total);
        vm.prank(SELLER);
        sin.approve(address(engine), total);
        vm.expectEmit(address(engine));
        emit SettlementEngine.SinSaleFeePaid(
            atBoundary, SELLER, address(sin), total / 2, total - total / 2
        );
        ATPTypes.SettlementResult memory paid = _settle(atBoundary);
        assertEq(paid.sellerOut, gross, "SIN branch pays the full escrow");
        assertEq(paid.companyFee + paid.ecosystemFee, 0);
        assertEq(sin.balanceOf(SELLER), 0);
        assertEq(vault.totalAccounted(address(sin)), total, "exact SIN debit");
        assertEq(vault.feeClaimOf(atBoundary, IEscrowVault.FeeKind.COMPANY).amount, total / 2);

        uint256 grossPast = _grossForBasis(q + 1);
        bytes32 pastBoundary = _elected(keccak256("past-boundary"), grossPast, type(uint256).max);
        vm.expectEmit(address(engine));
        emit SettlementEngine.SinSaleFeeFallback(pastBoundary);
        ATPTypes.SettlementResult memory fellBack = _settle(pastBoundary);
        uint256 stableFee = Math.mulDiv(grossPast, 250, ATPTypes.BPS_DENOMINATOR);
        assertEq(fellBack.sellerOut, grossPast - stableFee, "stablecoin fee on fallback");
        assertEq(fellBack.companyFee + fellBack.ecosystemFee, stableFee);
        assertEq(vault.totalAccounted(address(sin)), total, "no further SIN debit");
    }

    /// @dev The smallest gross whose floored 150 BPS basis is exactly `basis`.
    function _grossForBasis(uint256 basis) private pure returns (uint256 gross) {
        gross = Math.mulDiv(basis, ATPTypes.BPS_DENOMINATOR, 150, Math.Rounding.Ceil);
        assertEq(Math.mulDiv(gross, 150, ATPTypes.BPS_DENOMINATOR), basis);
    }

    function _elected(bytes32 atomId, uint256 gross, uint256 cap) private returns (bytes32) {
        vault.deposit(
            atomId, CONFIG, address(engine), address(stablecoin), BUYER, PAYER, BUYER, gross
        );
        registry.reserve(CONFIG, atomId, asset, address(engine), SELLER, 1);
        IAtomCore.ReceiptData memory atom;
        atom.rootSeller = SELLER;
        vm.mockCall(
            address(this), abi.encodeCall(IAtomCore.receiptData, (atomId)), abi.encode(atom)
        );
        vm.prank(SELLER);
        engine.setSinFeeElection(atomId, cap, uint64(block.timestamp + 1 days));
        return atomId;
    }

    function _settle(bytes32 atomId) private returns (ATPTypes.SettlementResult memory) {
        ATPTypes.SettlementDecision memory decision;
        decision.outcome = ATPTypes.TerminalOutcome.RELEASE;
        decision.sellerShareBps = ATPTypes.BPS_DENOMINATOR;
        decision.entitledToBuyer = 1;
        decision.resolutionId = keccak256("ATP_RELEASE");
        ATPTypes.FeeSnapshot memory fee = policy.snapshot(address(stablecoin));
        return engine.settle(
            CONFIG, atomId, BUYER, SELLER, fee, decision, IAtomCore.FinalizationRoute.ACTIVE_TIMEOUT
        );
    }
}
