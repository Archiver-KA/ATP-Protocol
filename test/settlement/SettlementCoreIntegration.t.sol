// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { Test } from "forge-std/Test.sol";

import { AssetRegistry } from "../../src/asset/AssetRegistry.sol";
import { ProtocolConfigRegistry } from "../../src/config/ProtocolConfigRegistry.sol";
import { AtomCore } from "../../src/core/AtomCore.sol";
import { IntentValidator } from "../../src/core/IntentValidator.sol";
import { DelegationManager } from "../../src/delegation/DelegationManager.sol";
import { ATPReceipt } from "../../src/receipt/ATPReceipt.sol";
import { ArbitrationCaseManager } from "../../src/resolution/ArbitrationCaseManager.sol";
import { ArbitrationAwardAuthority } from "../../src/resolution/ArbitrationAwardAuthority.sol";
import { EscrowVault } from "../../src/settlement/EscrowVault.sol";
import { SettlementEngine } from "../../src/settlement/SettlementEngine.sol";
import { SettlementFeePolicy } from "../../src/settlement/SettlementFeePolicy.sol";
import { ATPTypes } from "../../src/types/ATPTypes.sol";
import { IEscrowVault } from "../../src/interfaces/IEscrowVault.sol";
import { MockERC20 } from "./mocks/MockTokens.sol";

contract IntegrationAuthorityActor { }

contract SettlementCoreIntegrationTest is Test {
    MockERC20 internal sin;
    ProtocolConfigRegistry internal configRegistry;
    AtomCore internal core;
    IntentValidator internal intentValidator;
    DelegationManager internal delegation;
    ArbitrationCaseManager internal arbitration;
    IntegrationAuthorityActor internal approvalAuthority;
    IntegrationAuthorityActor internal executionAuthority;
    IntegrationAuthorityActor internal caseAuthority;
    SettlementFeePolicy internal feePolicy;
    EscrowVault internal vault;
    AssetRegistry internal assets;
    SettlementEngine internal engine;

    address internal constant BUYER = address(0xB0B);
    address internal constant SELLER = address(0x5E11);
    address internal constant COMPANY = address(0xC011);
    address internal constant ECOSYSTEM = address(0xEC05);

    bytes32 internal constant OBJECT_REF = keccak256("integration-asset");
    bytes32 internal ASSET;
    bytes32 internal configId;

    function setUp() public {
        sin = new MockERC20("Sinera", "SIN");
        configRegistry = new ProtocolConfigRegistry(address(this), address(this));
        intentValidator = new IntentValidator();
        core = new AtomCore(address(configRegistry), address(intentValidator));
        configRegistry.bindAtomCore(address(core));

        vault = new EscrowVault(address(this), address(core));
        feePolicy = new SettlementFeePolicy(
            address(this),
            address(this),
            address(vault),
            address(sin),
            COMPANY,
            ECOSYSTEM,
            address(0xFEE)
        );
        assets = new AssetRegistry(address(this), address(core));
        engine = new SettlementEngine(address(this), address(core), vault, assets, feePolicy);
        delegation = new DelegationManager(address(this), address(core));
        approvalAuthority = new IntegrationAuthorityActor();
        executionAuthority = new IntegrationAuthorityActor();
        caseAuthority = new IntegrationAuthorityActor();
        arbitration = new ArbitrationCaseManager(
            address(core),
            address(approvalAuthority),
            address(executionAuthority),
            address(caseAuthority),
            address(
                new ArbitrationAwardAuthority(address(0xA1101), address(0xA1102), address(0xA1103))
            )
        );

        ProtocolConfigRegistry.ConfigInput memory modules = ProtocolConfigRegistry.ConfigInput({
            escrowVault: address(vault),
            assetRegistry: address(assets),
            feePolicy: address(feePolicy),
            settlementEngine: address(engine),
            delegationManager: address(delegation),
            arbitrationCaseManager: address(arbitration),
            authorityProfileHash: arbitration.authorityProfileHash()
        });
        configId = configRegistry.registerConfig(modules);

        vault.grantRole(vault.DEPOSITOR_ROLE(), address(core));
        vault.grantRole(vault.SETTLER_ROLE(), address(engine));
        assets.grantRole(assets.RESERVER_ROLE(), address(core));
        assets.grantRole(assets.SETTLER_ROLE(), address(engine));
        delegation.grantRole(delegation.CONSUMER_ROLE(), address(core));
        configRegistry.activateConfig(configId);

        ASSET = assets.createAssetFor(SELLER, OBJECT_REF, 1_000, 1, 1);
        sin.mint(BUYER, 100_000);
        vm.prank(BUYER);
        sin.approve(address(vault), type(uint256).max);
    }

    function test_CreateAndCompleteUsesCanonicalFeeSnapshotAndDrainsResources() public {
        ATPTypes.TimePolicy memory timePolicy = ATPTypes.TimePolicy({
            acceptanceWindow: 1 days,
            reacceptanceWindow: 1 days,
            executionDuration: 1 days,
            challengeWindow: 1 days
        });
        ATPTypes.AssetPolicy memory assetPolicy = ATPTypes.AssetPolicy({
            assetId: ASSET, releaseDisposition: ATPTypes.AssetDisposition.ENTITLE_BUYER
        });
        ATPTypes.ResolutionPolicy memory resolutionPolicy;
        resolutionPolicy.openingMode = ATPTypes.DisputeOpeningMode.DISABLED;

        ATPTypes.AtomIntent memory intent = ATPTypes.AtomIntent({
            profileId: keccak256("DIRECT_COMMERCE"),
            rootBuyer: BUYER,
            rootSeller: SELLER,
            payer: BUYER,
            refundBeneficiary: BUYER,
            objectRef: keccak256("object"),
            quantity: 100,
            settlementToken: address(sin),
            grossValue: 100_000,
            acceptanceMode: ATPTypes.AcceptanceMode.SELLER,
            completionMode: ATPTypes.CompletionMode.ROOT_ONLY,
            timePolicyHash: intentValidator.hashTimePolicy(timePolicy),
            assetPolicyHash: intentValidator.hashAssetPolicy(assetPolicy),
            resolutionPolicyHash: intentValidator.hashResolutionPolicy(resolutionPolicy),
            expectedFeePolicyHash: feePolicy.snapshotHash(address(sin)),
            commercialPolicyHash: keccak256("terms"),
            configId: configId,
            intentDeadline: uint64(block.timestamp + 1 days),
            intentSalt: 1
        });

        vm.prank(BUYER);
        bytes32 atomId = core.createAndEscrow(
            intent,
            timePolicy,
            assetPolicy,
            resolutionPolicy,
            bytes(""),
            bytes(""),
            bytes(""),
            bytes("")
        );

        vm.prank(SELLER);
        core.acceptOriginal(atomId);

        assertEq(vault.totalAccounted(address(sin)), 100_000);
        assertEq(vault.activeEscrowsForConfig(configId), 1);
        assertEq(assets.lockedQuantity(atomId), 100);
        assertEq(assets.activeLocksForConfig(configId), 1);

        vm.prank(BUYER);
        core.confirmCompletion(atomId);

        (ATPTypes.AtomState state, ATPTypes.TerminalOutcome outcome,,) = core.atomStatus(atomId);
        assertEq(uint8(state), uint8(ATPTypes.AtomState.FINALIZED));
        assertEq(uint8(outcome), uint8(ATPTypes.TerminalOutcome.RELEASE));
        assertEq(vault.totalAccounted(address(sin)), 1_500);
        assertEq(vault.totalFeeClaims(address(sin)), 1_500);
        assertEq(vault.activeFeeClaimsForConfig(configId), 2);
        assertEq(sin.balanceOf(COMPANY) + sin.balanceOf(ECOSYSTEM), 0);
        vm.prank(address(0xB07));
        vault.claimFee(atomId, IEscrowVault.FeeKind.COMPANY);
        vm.prank(address(0xB07));
        vault.claimFee(atomId, IEscrowVault.FeeKind.ECOSYSTEM);
        assertEq(vault.totalAccounted(address(sin)), 0);
        assertEq(vault.activeEscrowsForConfig(configId), 0);
        assertEq(assets.lockedQuantity(atomId), 0);
        assertEq(assets.activeLocksForConfig(configId), 0);
        assertEq(assets.entitlementOf(ASSET, BUYER), 100);
        assertEq(sin.balanceOf(SELLER), 98_500);
        assertEq(sin.balanceOf(COMPANY), 750);
        assertEq(sin.balanceOf(ECOSYSTEM), 750);

        ATPReceipt receipt = new ATPReceipt(address(core), address(0));
        vm.prank(address(0xB07));
        uint256 tokenId = receipt.claim(atomId);
        assertEq(receipt.ownerOf(tokenId), BUYER);
        assertTrue(receipt.locked(tokenId));
        ATPReceipt.ReceiptRecord memory record = receipt.receiptOf(tokenId);
        assertEq(record.atomId, atomId);
        assertEq(record.configId, configId);
        assertEq(record.rootBuyer, BUYER);
        assertEq(record.rootSeller, SELLER);
        assertEq(record.objectRef, intent.objectRef);
        assertEq(record.assetId, ASSET);
        assertEq(record.quantity, 100);
        assertEq(uint8(record.outcome), uint8(ATPTypes.TerminalOutcome.RELEASE));
    }
}
