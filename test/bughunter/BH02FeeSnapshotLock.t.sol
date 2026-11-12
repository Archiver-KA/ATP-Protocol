// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { Test } from "forge-std/Test.sol";

import { AssetRegistry } from "../../src/asset/AssetRegistry.sol";
import { ProtocolConfigRegistry } from "../../src/config/ProtocolConfigRegistry.sol";
import { AtomCore } from "../../src/core/AtomCore.sol";
import { IntentValidator } from "../../src/core/IntentValidator.sol";
import { DelegationManager } from "../../src/delegation/DelegationManager.sol";
import { ISettlementFeePolicy } from "../../src/interfaces/ISettlementFeePolicy.sol";
import { ATPConstants } from "../../src/libraries/ATPConstants.sol";
import { ATPHashing } from "../../src/libraries/ATPHashing.sol";
import { ArbitrationCaseManager } from "../../src/resolution/ArbitrationCaseManager.sol";
import { ArbitrationAwardAuthority } from "../../src/resolution/ArbitrationAwardAuthority.sol";
import { EscrowVault } from "../../src/settlement/EscrowVault.sol";
import { SettlementEngine } from "../../src/settlement/SettlementEngine.sol";
import { ATPTypes } from "../../src/types/ATPTypes.sol";
import { MockERC20 } from "../settlement/mocks/MockTokens.sol";

contract BH02FixtureAuthority {
    function isValidSignature(bytes32, bytes calldata) external pure returns (bytes4) {
        return 0xffffffff;
    }
}

/// @dev A version-matching fee module whose stablecoin snapshot passed admission but not
///      settlement before BH-02: 300 BPS is within IntentValidator's `totalFeeBps <= 10_000`
///      rule, but the Engine accepts only SIN/150 and SUPPORTED_STABLECOIN/250. Its SIN snapshot
///      is canonical (SIN/150) so the config still passes the registry's activation-time SIN fee
///      check and the PoC reaches admission.
contract BH02NonCanonicalFeePolicy is ISettlementFeePolicy {
    address public immutable override escrowVault;
    address public immutable override sinToken;
    address public immutable override companyTreasury;
    address public immutable override ecosystemTreasury;
    address public immutable override disputeFeeTreasury;

    constructor(address vault, address sin) {
        escrowVault = vault;
        sinToken = sin;
        companyTreasury = address(0xC011);
        ecosystemTreasury = address(0xEC05);
        disputeFeeTreasury = address(0xD15FEE);
    }

    function protocolVersion() external pure returns (string memory) {
        return ATPConstants.PROTOCOL_VERSION;
    }

    function tokenStatus(address) external pure override returns (TokenStatus) {
        return TokenStatus.ENABLED;
    }

    function snapshot(address token) public view override returns (ATPTypes.FeeSnapshot memory) {
        bool sin = token == sinToken;
        return ATPTypes.FeeSnapshot({
            feeClass: sin ? ATPTypes.FeeClass.SIN : ATPTypes.FeeClass.SUPPORTED_STABLECOIN,
            totalFeeBps: sin ? uint16(150) : uint16(300),
            companyTreasury: companyTreasury,
            ecosystemTreasury: ecosystemTreasury,
            disputeFeeBps: 1500,
            selfSettlementFeeBps: 500,
            disputeFeeTreasury: disputeFeeTreasury
        });
    }

    function snapshotHash(address token) external view override returns (bytes32) {
        return ATPHashing.hashFeeSnapshot(snapshot(token));
    }
}

    /// @notice BH-02 PoC (FIXED): admission and settlement now validate the fee snapshot identically.
    ///         A config whose fee module emits a non-canonical snapshot is rejected at admission.
    contract BH02FeeSnapshotLockTest is Test {
        uint256 private constant GROSS = 10_000;

        address private buyer = address(0xB0B);
        address private seller = address(0x5E11);
        MockERC20 private usdc;
        AtomCore private core;
        IntentValidator private validator;
        EscrowVault private vault;
        BH02NonCanonicalFeePolicy private fees;
        ArbitrationCaseManager private arbitration;
        bytes32 private configId;

        function setUp() public {
            vm.warp(1_000_000);
            usdc = new MockERC20("USD Coin", "USDC");
            MockERC20 sin = new MockERC20("Sinera", "SIN");
            ProtocolConfigRegistry registry = new ProtocolConfigRegistry(
                address(this), address(this)
            );
            validator = new IntentValidator();
            core = new AtomCore(address(registry), address(validator));
            registry.bindAtomCore(address(core));
            vault = new EscrowVault(address(this), address(core));
            AssetRegistry assets = new AssetRegistry(address(this), address(core));
            fees = new BH02NonCanonicalFeePolicy(address(vault), address(sin));
            SettlementEngine engine =
                new SettlementEngine(address(this), address(core), vault, assets, fees);
            DelegationManager manager = new DelegationManager(address(this), address(core));
            arbitration = new ArbitrationCaseManager(
                address(core),
                address(new BH02FixtureAuthority()),
                address(new BH02FixtureAuthority()),
                address(new BH02FixtureAuthority()),
                address(
                    new ArbitrationAwardAuthority(vm.addr(0xAA1), vm.addr(0xAA2), vm.addr(0xAA3))
                )
            );
            vault.grantRole(vault.DEPOSITOR_ROLE(), address(core));
            assets.grantRole(assets.RESERVER_ROLE(), address(core));
            manager.grantRole(manager.CONSUMER_ROLE(), address(core));
            configId = registry.registerConfig(
                ProtocolConfigRegistry.ConfigInput({
                    escrowVault: address(vault),
                    assetRegistry: address(assets),
                    feePolicy: address(fees),
                    settlementEngine: address(engine),
                    delegationManager: address(manager),
                    arbitrationCaseManager: address(arbitration),
                    authorityProfileHash: arbitration.authorityProfileHash()
                })
            );
            // Activation succeeds: the registry checks bindings, roles and the SIN snapshot (canonical
            // here); the non-canonical USDC snapshot is only caught at admission.
            registry.activateConfig(configId);
            usdc.mint(buyer, GROSS);
            vm.prank(buyer);
            usdc.approve(address(vault), type(uint256).max);
        }

        function testNonCanonicalSnapshotRejectedAtAdmission() public {
            ATPTypes.TimePolicy memory timePolicy =
                ATPTypes.TimePolicy(1 days, 12 hours, 1 days, 1 days);
            ATPTypes.AssetPolicy memory assetPolicy =
                ATPTypes.AssetPolicy(bytes32(0), ATPTypes.AssetDisposition.NONE);
            ATPTypes.ResolutionPolicy memory resolution = ATPTypes.ResolutionPolicy(
                ATPTypes.DisputeOpeningMode.DISABLED, bytes32(0), bytes32(0), 0
            );
            ATPTypes.AtomIntent memory intent = ATPTypes.AtomIntent({
                profileId: keccak256("bh02"),
                rootBuyer: buyer,
                rootSeller: seller,
                payer: buyer,
                refundBeneficiary: buyer,
                objectRef: keccak256("bh02-object"),
                quantity: 0,
                settlementToken: address(usdc),
                grossValue: GROSS,
                acceptanceMode: ATPTypes.AcceptanceMode.SELLER,
                completionMode: ATPTypes.CompletionMode.ROOT_ONLY,
                timePolicyHash: validator.hashTimePolicy(timePolicy),
                assetPolicyHash: validator.hashAssetPolicy(assetPolicy),
                resolutionPolicyHash: validator.hashResolutionPolicy(resolution),
                expectedFeePolicyHash: fees.snapshotHash(address(usdc)),
                commercialPolicyHash: keccak256("bh02-terms"),
                configId: configId,
                intentDeadline: uint64(block.timestamp + 1 days),
                intentSalt: 1
            });
            vm.expectRevert(IntentValidator.InvalidFeeSnapshot.selector);
            vm.prank(buyer);
            core.createAndEscrow(intent, timePolicy, assetPolicy, resolution, "", "", "", "");
        }

        function _create() private returns (bytes32) {
            ATPTypes.TimePolicy memory timePolicy =
                ATPTypes.TimePolicy(1 days, 12 hours, 1 days, 1 days);
            ATPTypes.AssetPolicy memory assetPolicy =
                ATPTypes.AssetPolicy(bytes32(0), ATPTypes.AssetDisposition.NONE);
            ATPTypes.ResolutionPolicy memory resolution = ATPTypes.ResolutionPolicy(
                ATPTypes.DisputeOpeningMode.DISABLED, bytes32(0), bytes32(0), 0
            );
            ATPTypes.AtomIntent memory intent = ATPTypes.AtomIntent({
                profileId: keccak256("bh02"),
                rootBuyer: buyer,
                rootSeller: seller,
                payer: buyer,
                refundBeneficiary: buyer,
                objectRef: keccak256("bh02-object"),
                quantity: 0,
                settlementToken: address(usdc),
                grossValue: GROSS,
                acceptanceMode: ATPTypes.AcceptanceMode.SELLER,
                completionMode: ATPTypes.CompletionMode.ROOT_ONLY,
                timePolicyHash: validator.hashTimePolicy(timePolicy),
                assetPolicyHash: validator.hashAssetPolicy(assetPolicy),
                resolutionPolicyHash: validator.hashResolutionPolicy(resolution),
                expectedFeePolicyHash: fees.snapshotHash(address(usdc)),
                commercialPolicyHash: keccak256("bh02-terms"),
                configId: configId,
                intentDeadline: uint64(block.timestamp + 1 days),
                intentSalt: 1
            });
            vm.prank(buyer);
            return core.createAndEscrow(intent, timePolicy, assetPolicy, resolution, "", "", "", "");
        }
    }

