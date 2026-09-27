// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { Test } from "forge-std/Test.sol";

import { ERC20 } from "openzeppelin-contracts/token/ERC20/ERC20.sol";

import { DeployATP } from "../../script/DeployATP.s.sol";
import { ProtocolConfigRegistry } from "../../src/config/ProtocolConfigRegistry.sol";
import { AtomCore } from "../../src/core/AtomCore.sol";
import { IntentValidator } from "../../src/core/IntentValidator.sol";
import { DelegationManager } from "../../src/delegation/DelegationManager.sol";
import { SessionExecutor } from "../../src/delegation/SessionExecutor.sol";
import { IAssetRegistry } from "../../src/interfaces/IAssetRegistry.sol";
import { IEscrowVault } from "../../src/interfaces/IEscrowVault.sol";
import { ISettlementFeePolicy } from "../../src/interfaces/ISettlementFeePolicy.sol";
import { AssetRegistry } from "../../src/asset/AssetRegistry.sol";
import { ArbitrationCaseManager } from "../../src/resolution/ArbitrationCaseManager.sol";
import { ArbitrationAwardAuthority } from "../../src/resolution/ArbitrationAwardAuthority.sol";
import { ATPHashing } from "../../src/libraries/ATPHashing.sol";
import { EscrowVault } from "../../src/settlement/EscrowVault.sol";
import { SettlementEngine } from "../../src/settlement/SettlementEngine.sol";
import { SettlementFeePolicy } from "../../src/settlement/SettlementFeePolicy.sol";
import { SIN } from "../../src/token/SIN.sol";
import { ATPTypes } from "../../src/types/ATPTypes.sol";

contract DeploymentMockStablecoin is ERC20 {
    constructor() ERC20("Deployment USD", "DUSD") { }
}

contract DeploymentAuthorityAdapter { }

contract DeployATPHarness is DeployATP {
    function deployForTest(DeployParams memory params)
        external
        returns (Deployment memory deployment)
    {
        return _deploy(params, address(this));
    }

    function validateExecutionContext(
        uint256 expectedChainId,
        address expectedDeployer,
        address deployer
    ) external view {
        _validateExecutionContext(expectedChainId, expectedDeployer, deployer);
    }
}

contract DeployATPTest is Test {
    DeployATPHarness private harness;

    address private admin;
    address private governance;
    address private pauser;
    address private issuer;
    address private emergency;
    address private sinHolder;
    address private companyTreasury;
    address private ecosystemTreasury;
    address private sineraApprovalAuthority;
    address private sineraExecutionAuthority;
    address private caseAuthority;

    function setUp() public {
        harness = new DeployATPHarness();
        admin = makeAddr("admin-safe");
        governance = makeAddr("governance-timelock");
        pauser = makeAddr("pauser-safe");
        issuer = makeAddr("issuer");
        emergency = makeAddr("emergency-safe");
        sinHolder = makeAddr("sin-holder");
        companyTreasury = makeAddr("company-treasury");
        ecosystemTreasury = makeAddr("ecosystem-treasury");
        sineraApprovalAuthority = address(new DeploymentAuthorityAdapter());
        sineraExecutionAuthority = address(new DeploymentAuthorityAdapter());
        caseAuthority = address(new DeploymentAuthorityAdapter());
    }

    function test_DeploysBindsActivatesAndHandsOffEveryRole() public {
        DeploymentMockStablecoin usdt = new DeploymentMockStablecoin();
        DeploymentMockStablecoin usdc = new DeploymentMockStablecoin();

        DeployATP.DeployParams memory params = _params(address(usdt), address(usdc));
        DeployATP.Deployment memory d = harness.deployForTest(params);

        assertEq(d.sin.name(), "Sinera");
        assertEq(d.sin.symbol(), "SIN");
        assertEq(d.sin.totalSupply(), 1_000_000_000 ether);
        assertEq(d.sin.balanceOf(sinHolder), 1_000_000_000 ether);
        assertEq(
            uint8(d.feePolicy.tokenStatus(address(usdt))),
            uint8(ISettlementFeePolicy.TokenStatus.ENABLED)
        );
        assertEq(
            uint8(d.feePolicy.tokenStatus(address(usdc))),
            uint8(ISettlementFeePolicy.TokenStatus.ENABLED)
        );
        assertEq(d.feePolicy.escrowVault(), address(d.escrowVault));

        assertEq(d.configRegistry.atomCore(), address(d.atomCore));
        assertEq(address(d.metadataRegistry.atomCore()), address(d.atomCore));
        assertEq(address(d.receipt.metadataRegistry()), address(d.metadataRegistry));
        assertEq(d.escrowVault.atomCore(), address(d.atomCore));
        assertEq(d.assetRegistry.atomCore(), address(d.atomCore));
        assertEq(d.delegationManager.atomCore(), address(d.atomCore));
        assertEq(d.arbitrationCaseManager.atomCore(), address(d.atomCore));
        assertEq(d.configRegistry.activeConfigId(), d.configId);
        assertEq(
            d.configRegistry.getConfig(d.configId).arbitrationCaseManager,
            address(d.arbitrationCaseManager)
        );
        assertEq(
            d.configRegistry.getConfig(d.configId).authorityProfileHash,
            d.arbitrationCaseManager.authorityProfileHash()
        );
        assertEq(d.arbitrationCaseManager.sineraApprovalAuthority(), sineraApprovalAuthority);
        assertEq(d.arbitrationCaseManager.sineraExecutionAuthority(), sineraExecutionAuthority);
        assertEq(d.arbitrationCaseManager.caseAuthority(), caseAuthority);
        assertEq(d.arbitrationCaseManager.awardAuthority(), address(d.awardAuthority));
        assertEq(d.awardAuthority.threshold(), 2);
        assertEq(d.awardAuthority.memberCount(), 3);
        assertEq(d.awardAuthority.memberAt(0), params.awardMember1);
        assertEq(d.awardAuthority.memberAt(1), params.awardMember2);
        assertEq(d.awardAuthority.memberAt(2), params.awardMember3);
        bytes32 committeeHash = keccak256(
            abi.encode(
                keccak256(
                    "ArbitrationAwardCommittee(address firstMember,address secondMember,address thirdMember,uint256 threshold)"
                ),
                params.awardMember1,
                params.awardMember2,
                params.awardMember3,
                uint256(2)
            )
        );
        assertEq(d.awardAuthority.committeeHash(), committeeHash);
        assertEq(d.arbitrationCaseManager.awardCommitteeHash(), committeeHash);
        assertEq(
            d.arbitrationCaseManager.authorityProfileHash(),
            ATPHashing.hashAuthorityProfile(
                ATPTypes.AuthorityProfile({
                    sineraApprovalAuthority: sineraApprovalAuthority,
                    sineraExecutionAuthority: sineraExecutionAuthority,
                    caseAuthority: caseAuthority,
                    awardAuthority: address(d.awardAuthority),
                    awardCommitteeHash: committeeHash
                })
            )
        );
        assertEq(
            uint256(d.configRegistry.getConfig(d.configId).status),
            uint256(ATPTypes.ConfigStatus.ACTIVE)
        );

        assertTrue(d.configRegistry.hasRole(d.configRegistry.PAUSER_ROLE(), pauser));
        assertTrue(d.configRegistry.hasRole(d.configRegistry.GOVERNANCE_ROLE(), governance));
        assertTrue(d.configRegistry.hasRole(d.configRegistry.DEFAULT_ADMIN_ROLE(), admin));
        assertEq(
            d.configRegistry.getRoleAdmin(d.configRegistry.PAUSER_ROLE()),
            d.configRegistry.GOVERNANCE_ROLE()
        );

        assertTrue(d.escrowVault.hasRole(d.escrowVault.DEPOSITOR_ROLE(), address(d.atomCore)));
        assertFalse(
            d.escrowVault.hasRole(d.escrowVault.SETTLER_ROLE(), address(d.settlementEngine))
        );
        assertTrue(d.assetRegistry.hasRole(d.assetRegistry.RESERVER_ROLE(), address(d.atomCore)));
        assertFalse(
            d.assetRegistry.hasRole(d.assetRegistry.SETTLER_ROLE(), address(d.settlementEngine))
        );
        assertTrue(
            d.delegationManager.hasRole(d.delegationManager.CONSUMER_ROLE(), address(d.atomCore))
        );
        assertFalse(
            d.settlementEngine.hasRole(d.settlementEngine.ATOM_CORE_ROLE(), address(d.atomCore))
        );
        assertTrue(d.assetRegistry.hasRole(d.assetRegistry.ISSUER_ROLE(), issuer));
        assertTrue(d.escrowVault.hasRole(d.escrowVault.EMERGENCY_ROLE(), emergency));
        assertTrue(d.feePolicy.hasRole(d.feePolicy.POLICY_ADMIN_ROLE(), governance));
        assertTrue(d.feePolicy.hasRole(d.feePolicy.TOKEN_GUARDIAN_ROLE(), pauser));
        assertEq(
            d.feePolicy.getRoleAdmin(d.feePolicy.TOKEN_GUARDIAN_ROLE()),
            d.feePolicy.DEFAULT_ADMIN_ROLE()
        );

        address temporaryDeployer = address(harness);
        assertFalse(
            d.configRegistry.hasRole(d.configRegistry.DEFAULT_ADMIN_ROLE(), temporaryDeployer)
        );
        assertFalse(d.configRegistry.hasRole(d.configRegistry.PAUSER_ROLE(), temporaryDeployer));
        assertFalse(d.feePolicy.hasRole(d.feePolicy.POLICY_ADMIN_ROLE(), temporaryDeployer));
        assertFalse(d.assetRegistry.hasRole(d.assetRegistry.ISSUER_ROLE(), temporaryDeployer));
        assertFalse(d.feePolicy.hasRole(d.feePolicy.TOKEN_GUARDIAN_ROLE(), temporaryDeployer));
        assertFalse(d.escrowVault.hasRole(d.escrowVault.DEPOSITOR_ROLE(), temporaryDeployer));
        assertFalse(d.escrowVault.hasRole(d.escrowVault.SETTLER_ROLE(), temporaryDeployer));
        assertFalse(d.escrowVault.hasRole(d.escrowVault.EMERGENCY_ROLE(), temporaryDeployer));
        assertFalse(d.assetRegistry.hasRole(d.assetRegistry.RESERVER_ROLE(), temporaryDeployer));
        assertFalse(d.assetRegistry.hasRole(d.assetRegistry.SETTLER_ROLE(), temporaryDeployer));
        assertFalse(
            d.delegationManager.hasRole(d.delegationManager.CONSUMER_ROLE(), temporaryDeployer)
        );
        assertFalse(
            d.settlementEngine.hasRole(d.settlementEngine.ATOM_CORE_ROLE(), temporaryDeployer)
        );

        assertTrue(d.atomCore.paused());
        vm.prank(pauser);
        vm.expectRevert(
            abi.encodeWithSelector(AtomCore.UnauthorizedPauseAuthority.selector, pauser)
        );
        d.atomCore.unpauseCreation();

        vm.prank(governance);
        d.atomCore.unpauseCreation();
        assertFalse(d.atomCore.paused());

        vm.prank(pauser);
        d.atomCore.pauseCreation();
        assertTrue(d.atomCore.paused());

        vm.expectRevert(
            abi.encodeWithSelector(AtomCore.UnauthorizedPauseAuthority.selector, address(this))
        );
        d.atomCore.unpauseCreation();

        assertEq(d.executorFactory.core(), address(d.atomCore));
        assertEq(address(d.executorFactory.delegationManager()), address(d.delegationManager));
        assertEq(d.executorFactory.implementation(), d.executorImplementation);
        assertGt(d.executorImplementation.code.length, 0);

        vm.expectRevert(SessionExecutor.AlreadyInitialized.selector);
        SessionExecutor(d.executorImplementation)
            .initialize(
                sinHolder, address(this), address(d.atomCore), address(d.sin), keccak256("session")
            );
    }

    function test_RejectsBroadcasterAsFinalAuthority() public {
        DeploymentMockStablecoin usdt = new DeploymentMockStablecoin();
        DeploymentMockStablecoin usdc = new DeploymentMockStablecoin();
        DeployATP.DeployParams memory params = _params(address(usdt), address(usdc));
        params.admin = address(harness);

        vm.expectRevert(
            abi.encodeWithSelector(
                DeployATP.DeployerCannotRetainAuthority.selector, address(harness)
            )
        );
        harness.deployForTest(params);
    }

    function test_MiswiredConfigCannotBeRegisteredOrActivated() public {
        ProtocolConfigRegistry registry = new ProtocolConfigRegistry(address(this), address(this));
        IntentValidator validator = new IntentValidator();
        AtomCore core = new AtomCore(address(registry), address(validator));
        registry.bindAtomCore(address(core));

        DeploymentMockStablecoin incompatibleModule = new DeploymentMockStablecoin();
        ProtocolConfigRegistry.ConfigInput memory modules = ProtocolConfigRegistry.ConfigInput({
            escrowVault: address(incompatibleModule),
            assetRegistry: address(incompatibleModule),
            feePolicy: address(incompatibleModule),
            settlementEngine: address(incompatibleModule),
            delegationManager: address(incompatibleModule),
            arbitrationCaseManager: address(incompatibleModule),
            authorityProfileHash: keccak256("incompatible-profile")
        });

        vm.expectRevert(
            abi.encodeWithSelector(
                ProtocolConfigRegistry.InvalidModule.selector, address(incompatibleModule)
            )
        );
        registry.registerConfig(modules);
        assertEq(registry.activeConfigId(), bytes32(0));
    }

    function test_ConfigWithMissingBacklinkRoleCannotActivate() public {
        ProtocolConfigRegistry registry = new ProtocolConfigRegistry(address(this), address(this));
        IntentValidator validator = new IntentValidator();
        AtomCore core = new AtomCore(address(registry), address(validator));
        registry.bindAtomCore(address(core));

        SIN sin = new SIN(address(this), 1 ether);
        EscrowVault vault = new EscrowVault(address(this), address(core));
        SettlementFeePolicy feePolicy = new SettlementFeePolicy(
            address(this),
            address(this),
            address(vault),
            address(sin),
            companyTreasury,
            ecosystemTreasury,
            address(0xFEE)
        );
        AssetRegistry assets = new AssetRegistry(address(this), address(core));
        DelegationManager delegation = new DelegationManager(address(this), address(core));
        ArbitrationCaseManager arbitration = new ArbitrationCaseManager(
            address(core),
            sineraApprovalAuthority,
            sineraExecutionAuthority,
            caseAuthority,
            address(
                new ArbitrationAwardAuthority(address(0xA101), address(0xA102), address(0xA103))
            )
        );
        SettlementEngine engine = new SettlementEngine(
            address(this),
            address(core),
            IEscrowVault(address(vault)),
            IAssetRegistry(address(assets)),
            ISettlementFeePolicy(address(feePolicy))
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
        bytes32 configId = registry.registerConfig(modules);

        vm.expectRevert(
            abi.encodeWithSelector(
                ProtocolConfigRegistry.RoleWiringMissing.selector,
                address(vault),
                vault.DEPOSITOR_ROLE(),
                address(core)
            )
        );
        registry.activateConfig(configId);
        assertEq(registry.activeConfigId(), bytes32(0));
        assertEq(
            uint256(registry.getConfig(configId).status), uint256(ATPTypes.ConfigStatus.SETTLE_ONLY)
        );
    }

    function test_ConfigWithFeePolicyBoundToAnotherVaultCannotActivate() public {
        ProtocolConfigRegistry registry = new ProtocolConfigRegistry(address(this), address(this));
        IntentValidator validator = new IntentValidator();
        AtomCore core = new AtomCore(address(registry), address(validator));
        registry.bindAtomCore(address(core));

        SIN sin = new SIN(address(this), 1 ether);
        EscrowVault configuredVault = new EscrowVault(address(this), address(core));
        EscrowVault otherVault = new EscrowVault(address(this), address(core));
        SettlementFeePolicy feePolicy = new SettlementFeePolicy(
            address(this),
            address(this),
            address(otherVault),
            address(sin),
            companyTreasury,
            ecosystemTreasury,
            address(0xFEE)
        );
        AssetRegistry assets = new AssetRegistry(address(this), address(core));
        DelegationManager delegation = new DelegationManager(address(this), address(core));
        ArbitrationCaseManager arbitration = new ArbitrationCaseManager(
            address(core),
            sineraApprovalAuthority,
            sineraExecutionAuthority,
            caseAuthority,
            address(
                new ArbitrationAwardAuthority(address(0xA101), address(0xA102), address(0xA103))
            )
        );
        SettlementEngine engine = new SettlementEngine(
            address(this),
            address(core),
            IEscrowVault(address(configuredVault)),
            IAssetRegistry(address(assets)),
            ISettlementFeePolicy(address(feePolicy))
        );

        ProtocolConfigRegistry.ConfigInput memory modules = ProtocolConfigRegistry.ConfigInput({
            escrowVault: address(configuredVault),
            assetRegistry: address(assets),
            feePolicy: address(feePolicy),
            settlementEngine: address(engine),
            delegationManager: address(delegation),
            arbitrationCaseManager: address(arbitration),
            authorityProfileHash: arbitration.authorityProfileHash()
        });
        bytes32 configId = registry.registerConfig(modules);

        vm.expectRevert(
            abi.encodeWithSelector(
                ProtocolConfigRegistry.ModuleBindingMismatch.selector, address(feePolicy)
            )
        );
        registry.activateConfig(configId);
        assertEq(registry.activeConfigId(), bytes32(0));
    }

    function test_TreasuryCannotEqualEscrowVault() public {
        ProtocolConfigRegistry registry = new ProtocolConfigRegistry(address(this), address(this));
        IntentValidator validator = new IntentValidator();
        AtomCore core = new AtomCore(address(registry), address(validator));
        EscrowVault vault = new EscrowVault(address(this), address(core));
        SIN sin = new SIN(address(this), 1 ether);

        vm.expectRevert(
            abi.encodeWithSelector(
                SettlementFeePolicy.TreasuryCannotBeEscrowVault.selector, address(vault)
            )
        );
        new SettlementFeePolicy(
            address(this),
            address(this),
            address(vault),
            address(sin),
            address(vault),
            ecosystemTreasury,
            address(0xFEE)
        );
    }

    function test_RejectsMissingDisputeFeeTreasury() public {
        DeploymentMockStablecoin usdt = new DeploymentMockStablecoin();
        DeploymentMockStablecoin usdc = new DeploymentMockStablecoin();
        DeployATP.DeployParams memory params = _params(address(usdt), address(usdc));
        params.disputeFeeTreasury = address(0);
        vm.expectRevert(
            abi.encodeWithSelector(DeployATP.ZeroInput.selector, bytes32("disputeFeeTreasury"))
        );
        harness.deployForTest(params);
    }

    function test_RejectsMissingCommitteeMemberInEachPosition() public {
        DeploymentMockStablecoin usdt = new DeploymentMockStablecoin();
        DeploymentMockStablecoin usdc = new DeploymentMockStablecoin();
        for (uint256 index; index < 3; ++index) {
            DeployATP.DeployParams memory params = _params(address(usdt), address(usdc));
            bytes32 field;
            if (index == 0) {
                params.awardMember1 = address(0);
                field = "awardMember1";
            } else if (index == 1) {
                params.awardMember2 = address(0);
                field = "awardMember2";
            } else {
                params.awardMember3 = address(0);
                field = "awardMember3";
            }
            vm.expectRevert(abi.encodeWithSelector(DeployATP.ZeroInput.selector, field));
            harness.deployForTest(params);
        }
    }

    function test_RejectsEveryDuplicateCommitteePair() public {
        DeploymentMockStablecoin usdt = new DeploymentMockStablecoin();
        DeploymentMockStablecoin usdc = new DeploymentMockStablecoin();
        for (uint256 pair; pair < 3; ++pair) {
            DeployATP.DeployParams memory params = _params(address(usdt), address(usdc));
            if (pair == 0) {
                params.awardMember2 = params.awardMember1;
            } else if (pair == 1) {
                params.awardMember3 = params.awardMember1;
            } else {
                params.awardMember3 = params.awardMember2;
            }
            vm.expectRevert(
                abi.encodeWithSelector(
                    DeployATP.ZeroInput.selector, bytes32("awardMemberCollision")
                )
            );
            harness.deployForTest(params);
        }
    }

    function test_RejectsBroadcasterAsAnyCommitteeMember() public {
        DeploymentMockStablecoin usdt = new DeploymentMockStablecoin();
        DeploymentMockStablecoin usdc = new DeploymentMockStablecoin();
        for (uint256 index; index < 3; ++index) {
            DeployATP.DeployParams memory params = _params(address(usdt), address(usdc));
            if (index == 0) {
                params.awardMember1 = address(harness);
            } else if (index == 1) {
                params.awardMember2 = address(harness);
            } else {
                params.awardMember3 = address(harness);
            }
            vm.expectRevert(
                abi.encodeWithSelector(
                    DeployATP.DeployerCannotRetainAuthority.selector, address(harness)
                )
            );
            harness.deployForTest(params);
        }
    }

    function test_RejectsUSDTUSDCCollision() public {
        DeploymentMockStablecoin stablecoin = new DeploymentMockStablecoin();
        DeployATP.DeployParams memory params = _params(address(stablecoin), address(stablecoin));

        vm.expectRevert(
            abi.encodeWithSelector(DeployATP.ZeroInput.selector, bytes32("stablecoinCollision"))
        );
        harness.deployForTest(params);
    }

    function test_DeploymentContextAcceptsExactChainAndDeployer() public view {
        harness.validateExecutionContext(block.chainid, address(harness), address(harness));
    }

    function test_DeploymentContextRejectsWrongChain() public {
        uint256 expectedChainId = block.chainid + 1;
        vm.expectRevert(
            abi.encodeWithSelector(
                DeployATP.UnexpectedChain.selector, expectedChainId, block.chainid
            )
        );
        harness.validateExecutionContext(expectedChainId, address(harness), address(harness));
    }

    function test_DeploymentContextRejectsWrongDeployer() public {
        address expectedDeployer = makeAddr("expected-deployer");
        vm.expectRevert(
            abi.encodeWithSelector(
                DeployATP.UnexpectedDeployer.selector, expectedDeployer, address(harness)
            )
        );
        harness.validateExecutionContext(block.chainid, expectedDeployer, address(harness));
    }

    function _params(address usdt, address usdc)
        private
        view
        returns (DeployATP.DeployParams memory params)
    {
        params = DeployATP.DeployParams({
            admin: admin,
            governance: governance,
            pauser: pauser,
            issuer: issuer,
            emergency: emergency,
            sinInitialHolder: sinHolder,
            sinInitialSupply: 1_000_000_000 ether,
            companyTreasury: companyTreasury,
            ecosystemTreasury: ecosystemTreasury,
            disputeFeeTreasury: address(0xFEE),
            usdt: usdt,
            usdc: usdc,
            sineraApprovalAuthority: sineraApprovalAuthority,
            sineraExecutionAuthority: sineraExecutionAuthority,
            caseAuthority: caseAuthority,
            awardMember1: address(0xA101),
            awardMember2: address(0xA102),
            awardMember3: address(0xA103)
        });
    }
}
