// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { Test } from "forge-std/Test.sol";

import { ProtocolConfigRegistry } from "../../src/config/ProtocolConfigRegistry.sol";
import { IntentValidator } from "../../src/core/IntentValidator.sol";
import { IIntentValidator } from "../../src/interfaces/IIntentValidator.sol";
import { IProtocolConfigRegistry } from "../../src/interfaces/IProtocolConfigRegistry.sol";
import { ATPHashing } from "../../src/libraries/ATPHashing.sol";
import { ATPTypes } from "../../src/types/ATPTypes.sol";
import { ATPConstants } from "../../src/libraries/ATPConstants.sol";
import { ArbitrationAwardAuthority } from "../../src/resolution/ArbitrationAwardAuthority.sol";

contract AuthorityEndpointMock { }

contract AuthorityManagerV21Mock {
    address public immutable atomCore;
    address public immutable sineraApprovalAuthority;
    address public immutable sineraExecutionAuthority;
    address public immutable caseAuthority;
    address public immutable awardAuthority;
    bytes32 public immutable awardCommitteeHash;
    bytes32 public immutable authorityProfileHash;

    constructor(
        address atomCore_,
        address approval_,
        address execution_,
        address caseAuthority_,
        address awardAuthority_,
        bytes32 committeeHash_
    ) {
        atomCore = atomCore_;
        sineraApprovalAuthority = approval_;
        sineraExecutionAuthority = execution_;
        caseAuthority = caseAuthority_;
        awardAuthority = awardAuthority_;
        awardCommitteeHash = committeeHash_;
        authorityProfileHash = ATPHashing.hashAuthorityProfile(
            ATPTypes.AuthorityProfile({
                sineraApprovalAuthority: approval_,
                sineraExecutionAuthority: execution_,
                caseAuthority: caseAuthority_,
                awardAuthority: awardAuthority_,
                awardCommitteeHash: committeeHash_
            })
        );
    }

    function protocolVersion() external pure returns (string memory) {
        return ATPConstants.PROTOCOL_VERSION;
    }
}

contract ConfigModuleV21Mock {
    address public atomCore;
    address public escrowVault;
    address public assetRegistry;
    address public feePolicy;
    address public companyTreasury = address(0xC001);
    address public ecosystemTreasury = address(0xEC01);
    address public disputeFeeTreasury = address(0xFEE);
    address public sinToken = address(0x5111);
    ATPTypes.FeeClass private _sinFeeClass = ATPTypes.FeeClass.SIN;
    uint16 private _sinTotalFeeBps = 150;

    mapping(bytes32 role => mapping(address account => bool enabled)) private _roles;

    constructor(address atomCore_) {
        atomCore = atomCore_;
    }

    function protocolVersion() external pure returns (string memory) {
        return ATPConstants.PROTOCOL_VERSION;
    }

    function setEngineBindings(address vault, address assets, address fees) external {
        escrowVault = vault;
        assetRegistry = assets;
        feePolicy = fees;
    }

    function setEscrowVault(address vault) external {
        escrowVault = vault;
    }

    function setSinToken(address token) external {
        sinToken = token;
    }

    function setSinSnapshot(ATPTypes.FeeClass feeClass, uint16 totalFeeBps) external {
        _sinFeeClass = feeClass;
        _sinTotalFeeBps = totalFeeBps;
    }

    /// @dev Fee-policy readback used by registry activation; only the SIN token is priced.
    function snapshot(address token) external view returns (ATPTypes.FeeSnapshot memory) {
        require(token == sinToken, "unsupported-token");
        return ATPTypes.FeeSnapshot({
            feeClass: _sinFeeClass,
            totalFeeBps: _sinTotalFeeBps,
            companyTreasury: companyTreasury,
            ecosystemTreasury: ecosystemTreasury,
            disputeFeeBps: 1500,
            selfSettlementFeeBps: 500,
            disputeFeeTreasury: disputeFeeTreasury
        });
    }

    function setRole(bytes32 role, address account) external {
        _roles[role][account] = true;
    }

    function hasRole(bytes32 role, address account) external view returns (bool) {
        return _roles[role][account];
    }

    function activeEscrowsForConfig(bytes32) external pure returns (uint256) {
        return 0;
    }

    function activeLocksForConfig(bytes32) external pure returns (uint256) {
        return 0;
    }

    function activeFeeClaimsForConfig(bytes32) external pure returns (uint256) {
        return 0;
    }
}

contract ConfigCoreV21Mock {
    function activeAtomsForConfig(bytes32) external pure returns (uint256) {
        return 0;
    }
}

contract IntentConfigRegistryV21Mock is IProtocolConfigRegistry {
    bytes32 public immutable override activeConfigId;
    ModuleConfig private _config;

    constructor(bytes32 configId_, ModuleConfig memory config_) {
        activeConfigId = configId_;
        _config = config_;
    }

    function getConfig(bytes32 configId) external view override returns (ModuleConfig memory) {
        require(configId == activeConfigId, "unknown-config");
        return _config;
    }
}

    contract ValidatorCoreV21Harness {
        address public immutable configRegistry;
        IIntentValidator public immutable validator;

        constructor(address configRegistry_, IIntentValidator validator_) {
            configRegistry = configRegistry_;
            validator = validator_;
        }

        function validateDelegated(
            ATPTypes.AtomIntent calldata intent,
            ATPTypes.TimePolicy calldata timePolicy,
            ATPTypes.AssetPolicy calldata assetPolicy,
            ATPTypes.ResolutionPolicy calldata resolutionPolicy,
            ATPTypes.FeeSnapshot calldata fee,
            address actor
        ) external view returns (bytes32) {
            return validator.validateDelegated(
                intent,
                timePolicy,
                assetPolicy,
                resolutionPolicy,
                fee,
                actor,
                bytes(""),
                bytes(""),
                bytes("")
            );
        }
    }

    contract PolicyConfigV21Test is Test {
        bytes32 private constant CONFIG_ID = keccak256("validator-config");
        address private constant ROOT_BUYER = address(0xB001);
        address private constant ROOT_SELLER = address(0x5E11);

        ProtocolConfigRegistry private registry;
        ConfigCoreV21Mock private core;
        ConfigModuleV21Mock private vault;
        ConfigModuleV21Mock private assets;
        ConfigModuleV21Mock private feePolicy;
        ConfigModuleV21Mock private engine;
        ConfigModuleV21Mock private delegation;
        AuthorityEndpointMock private approval;
        AuthorityEndpointMock private execution;
        AuthorityEndpointMock private caseAuthority;
        ArbitrationAwardAuthority private awardAuthority;
        AuthorityManagerV21Mock private manager;
        ProtocolConfigRegistry.ConfigInput private validConfig;

        IntentValidator private validator;
        ValidatorCoreV21Harness private validatorCore;

        function setUp() external {
            core = new ConfigCoreV21Mock();
            registry = new ProtocolConfigRegistry(address(this), address(this));
            registry.bindAtomCore(address(core));

            vault = new ConfigModuleV21Mock(address(core));
            assets = new ConfigModuleV21Mock(address(core));
            feePolicy = new ConfigModuleV21Mock(address(core));
            engine = new ConfigModuleV21Mock(address(core));
            delegation = new ConfigModuleV21Mock(address(core));
            approval = new AuthorityEndpointMock();
            execution = new AuthorityEndpointMock();
            caseAuthority = new AuthorityEndpointMock();
            awardAuthority =
                new ArbitrationAwardAuthority(address(0xA101), address(0xA102), address(0xA103));
            manager = new AuthorityManagerV21Mock(
                address(core),
                address(approval),
                address(execution),
                address(caseAuthority),
                address(awardAuthority),
                awardAuthority.committeeHash()
            );

            engine.setEngineBindings(address(vault), address(assets), address(feePolicy));
            feePolicy.setEscrowVault(address(vault));
            vault.setRole(keccak256("DEPOSITOR_ROLE"), address(core));
            assets.setRole(keccak256("RESERVER_ROLE"), address(core));
            delegation.setRole(keccak256("CONSUMER_ROLE"), address(core));

            validConfig = ProtocolConfigRegistry.ConfigInput({
                escrowVault: address(vault),
                assetRegistry: address(assets),
                feePolicy: address(feePolicy),
                settlementEngine: address(engine),
                delegationManager: address(delegation),
                arbitrationCaseManager: address(manager),
                authorityProfileHash: manager.authorityProfileHash()
            });

            validator = new IntentValidator();
            IProtocolConfigRegistry.ModuleConfig memory validatorConfig =
                IProtocolConfigRegistry.ModuleConfig({
                    escrowVault: address(0),
                    assetRegistry: address(0),
                    feePolicy: address(0),
                    settlementEngine: address(0),
                    delegationManager: address(0),
                    arbitrationCaseManager: address(manager),
                    authorityProfileHash: manager.authorityProfileHash(),
                    status: ATPTypes.ConfigStatus.ACTIVE
                });
            IntentConfigRegistryV21Mock intentRegistry =
                new IntentConfigRegistryV21Mock(CONFIG_ID, validatorConfig);
            validatorCore = new ValidatorCoreV21Harness(address(intentRegistry), validator);
        }

        function testVersionAndEip712DomainAreExactlyV24() external view {
            assertEq(validator.protocolVersion(), "2.4.0");
            bytes32 expected = keccak256(
                abi.encode(
                    keccak256(
                        "EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"
                    ),
                    keccak256(bytes("ATP")),
                    keccak256(bytes("2.4.0")),
                    block.chainid,
                    address(validatorCore)
                )
            );
            assertEq(validator.domainSeparator(address(validatorCore)), expected);
        }

        function testExactV24PolicyAndAuthorityHashes() external view {
            ATPTypes.AssetPolicy memory assetPolicy = ATPTypes.AssetPolicy({
                assetId: keccak256("asset"),
                releaseDisposition: ATPTypes.AssetDisposition.ENTITLE_BUYER
            });
            bytes32 expectedAssetHash = keccak256(
                abi.encode(
                    keccak256("AssetPolicy(bytes32 assetId,uint8 releaseDisposition)"),
                    assetPolicy.assetId,
                    uint8(assetPolicy.releaseDisposition)
                )
            );
            assertEq(validator.hashAssetPolicy(assetPolicy), expectedAssetHash);

            ATPTypes.AuthorityProfile memory profile = _authorityProfile();
            bytes32 expectedProfileHash = keccak256(
                abi.encode(
                    keccak256(
                        "AuthorityProfile(address sineraApprovalAuthority,address sineraExecutionAuthority,address caseAuthority,address awardAuthority,bytes32 awardCommitteeHash)"
                    ),
                    profile.sineraApprovalAuthority,
                    profile.sineraExecutionAuthority,
                    profile.caseAuthority,
                    profile.awardAuthority,
                    profile.awardCommitteeHash
                )
            );
            assertEq(validator.hashAuthorityProfile(profile), expectedProfileHash);

            ATPTypes.AuthoritySet memory authoritySet = ATPTypes.AuthoritySet({
                rootBuyer: ROOT_BUYER,
                rootSeller: ROOT_SELLER,
                sineraApprovalAuthority: profile.sineraApprovalAuthority,
                sineraExecutionAuthority: profile.sineraExecutionAuthority,
                caseAuthority: profile.caseAuthority,
                awardAuthority: profile.awardAuthority,
                awardCommitteeHash: profile.awardCommitteeHash
            });
            bytes32 expectedAuthoritySetHash = keccak256(
                abi.encode(
                    keccak256(
                        "AuthoritySet(address rootBuyer,address rootSeller,address sineraApprovalAuthority,address sineraExecutionAuthority,address caseAuthority,address awardAuthority,bytes32 awardCommitteeHash)"
                    ),
                    authoritySet.rootBuyer,
                    authoritySet.rootSeller,
                    authoritySet.sineraApprovalAuthority,
                    authoritySet.sineraExecutionAuthority,
                    authoritySet.caseAuthority,
                    authoritySet.awardAuthority,
                    authoritySet.awardCommitteeHash
                )
            );
            assertEq(validator.hashAuthoritySet(authoritySet), expectedAuthoritySetHash);

            ATPTypes.ResolutionPolicy memory resolutionPolicy = _eitherPolicy();
            bytes32 expectedResolutionHash = keccak256(
                abi.encode(
                    keccak256(
                        "ResolutionPolicy(uint8 openingMode,bytes32 authorityProfileHash,bytes32 arbitrationAgreementHash,uint64 negotiationWindow)"
                    ),
                    uint8(resolutionPolicy.openingMode),
                    resolutionPolicy.authorityProfileHash,
                    resolutionPolicy.arbitrationAgreementHash,
                    resolutionPolicy.negotiationWindow
                )
            );
            assertEq(validator.hashResolutionPolicy(resolutionPolicy), expectedResolutionHash);
        }

        function testSettlementDecisionHashUsesExactV21Type() external view {
            ATPTypes.SettlementDecision memory decision = ATPTypes.SettlementDecision({
                outcome: ATPTypes.TerminalOutcome.SPLIT,
                sellerShareBps: 4321,
                entitledToBuyer: 1,
                consumedForBuyer: 2,
                unlockedToSeller: 3,
                burned: 4,
                resolutionId: keccak256("resolution")
            });
            bytes32 expected = keccak256(
                abi.encode(
                    keccak256(
                        "SettlementDecision(uint8 outcome,uint16 sellerShareBps,uint256 entitledToBuyer,uint256 consumedForBuyer,uint256 unlockedToSeller,uint256 burned,bytes32 resolutionId)"
                    ),
                    uint8(decision.outcome),
                    decision.sellerShareBps,
                    decision.entitledToBuyer,
                    decision.consumedForBuyer,
                    decision.unlockedToSeller,
                    decision.burned,
                    decision.resolutionId
                )
            );
            assertEq(validator.hashSettlementDecision(decision), expected);
        }

        function testConfigIdUsesV24DomainManagerAndProfileHash() external view {
            bytes32 expected = keccak256(
                abi.encode(
                    keccak256("ATP_CONFIG_ID_V2_4"),
                    block.chainid,
                    address(core),
                    validConfig.escrowVault,
                    validConfig.assetRegistry,
                    validConfig.feePolicy,
                    validConfig.settlementEngine,
                    validConfig.delegationManager,
                    validConfig.arbitrationCaseManager,
                    validConfig.authorityProfileHash
                )
            );
            assertEq(registry.CONFIG_ID_DOMAIN(), keccak256("ATP_CONFIG_ID_V2_4"));
            assertEq(registry.computeConfigId(validConfig), expected);
        }

        function testConfigActivationBindsExactManagerProfileWithoutCoreRole() external {
            bytes32 configId = registry.registerConfig(validConfig);
            registry.activateConfig(configId);

            IProtocolConfigRegistry.ModuleConfig memory stored = registry.getConfig(configId);
            assertEq(stored.arbitrationCaseManager, address(manager));
            assertEq(stored.authorityProfileHash, manager.authorityProfileHash());
            assertEq(uint8(stored.status), uint8(ATPTypes.ConfigStatus.ACTIVE));
        }

        function testConfigActivationRejectsProfileHashMismatch() external {
            ProtocolConfigRegistry.ConfigInput memory input = validConfig;
            input.authorityProfileHash = keccak256("wrong-profile");
            bytes32 configId = registry.registerConfig(input);

            vm.expectRevert(
                abi.encodeWithSelector(
                    ProtocolConfigRegistry.ModuleBindingMismatch.selector, address(manager)
                )
            );
            registry.activateConfig(configId);
        }

        function testConfigActivationRejectsAliasedProfileActors() external {
            AuthorityManagerV21Mock aliasedManager = new AuthorityManagerV21Mock(
                address(core),
                address(approval),
                address(approval),
                address(caseAuthority),
                address(awardAuthority),
                awardAuthority.committeeHash()
            );
            ProtocolConfigRegistry.ConfigInput memory input = validConfig;
            input.arbitrationCaseManager = address(aliasedManager);
            input.authorityProfileHash = aliasedManager.authorityProfileHash();
            bytes32 configId = registry.registerConfig(input);

            vm.expectRevert(
                abi.encodeWithSelector(
                    ProtocolConfigRegistry.InvalidAuthorityProfile.selector,
                    aliasedManager.authorityProfileHash()
                )
            );
            registry.activateConfig(configId);
        }

        function testConfigActivationRejectsNonContractProfileActor() external {
            AuthorityManagerV21Mock eoaProfileManager = new AuthorityManagerV21Mock(
                address(core),
                address(0xA11CE),
                address(execution),
                address(caseAuthority),
                address(awardAuthority),
                awardAuthority.committeeHash()
            );
            ProtocolConfigRegistry.ConfigInput memory input = validConfig;
            input.arbitrationCaseManager = address(eoaProfileManager);
            input.authorityProfileHash = eoaProfileManager.authorityProfileHash();
            bytes32 configId = registry.registerConfig(input);

            vm.expectRevert(
                abi.encodeWithSelector(
                    ProtocolConfigRegistry.InvalidAuthorityProfile.selector,
                    eoaProfileManager.authorityProfileHash()
                )
            );
            registry.activateConfig(configId);
        }

        function testConfigActivationRejectsWrongAwardThreshold() external {
            vm.mockCall(
                address(awardAuthority),
                abi.encodeWithSignature("threshold()"),
                abi.encode(uint256(1))
            );
            _expectInvalidAwardCommittee();
        }

        function testConfigActivationRejectsWrongAwardMemberCount() external {
            vm.mockCall(
                address(awardAuthority),
                abi.encodeWithSignature("memberCount()"),
                abi.encode(uint256(4))
            );
            _expectInvalidAwardCommittee();
        }

        function testConfigActivationRejectsZeroOrDuplicateCommitteeMember() external {
            vm.mockCall(
                address(awardAuthority),
                abi.encodeWithSignature("memberAt(uint256)", uint256(1)),
                abi.encode(address(0))
            );
            _expectInvalidAwardCommittee();
            vm.clearMockedCalls();
            vm.mockCall(
                address(awardAuthority),
                abi.encodeWithSignature("memberAt(uint256)", uint256(1)),
                abi.encode(address(0xA101))
            );
            bytes32 configId = registry.computeConfigId(validConfig);
            vm.expectRevert(
                abi.encodeWithSelector(
                    ProtocolConfigRegistry.InvalidAuthorityProfile.selector,
                    manager.authorityProfileHash()
                )
            );
            registry.activateConfig(configId);
        }

        function testConfigActivationRejectsCommitteeContainingAuthorityItself() external {
            vm.mockCall(
                address(awardAuthority),
                abi.encodeWithSignature("memberAt(uint256)", uint256(0)),
                abi.encode(address(awardAuthority))
            );
            _expectInvalidAwardCommittee();
        }

        function testConfigActivationRejectsSubstitutedCommitteeMember() external {
            // The signature authority address is unchanged, but the accepted committee commitment is not.
            vm.mockCall(
                address(awardAuthority),
                abi.encodeWithSignature("memberAt(uint256)", uint256(0)),
                abi.encode(address(0xBADD))
            );
            _expectInvalidAwardCommittee();
        }

        function testConfigActivationRejectsFalseCommitteeCommitment() external {
            vm.mockCall(
                address(awardAuthority),
                abi.encodeWithSignature("committeeHash()"),
                abi.encode(keccak256("false-committee"))
            );
            _expectInvalidAwardCommittee();
        }

        function testConfigActivationRejectsManagerCommitteeCommitmentMismatch() external {
            vm.mockCall(
                address(manager),
                abi.encodeWithSignature("awardCommitteeHash()"),
                abi.encode(keccak256("different-committee"))
            );
            _expectInvalidAwardCommittee();
        }

        function testConfigActivationRejectsLegacyAwardModuleVersion() external {
            vm.mockCall(
                address(awardAuthority),
                abi.encodeWithSignature("protocolVersion()"),
                abi.encode("2.3.0")
            );
            bytes32 configId = registry.registerConfig(validConfig);
            vm.expectRevert(
                abi.encodeWithSelector(
                    ProtocolConfigRegistry.ModuleVersionMismatch.selector, address(awardAuthority)
                )
            );
            registry.activateConfig(configId);
        }

        function testConfigActivationRejectsAwardEndpointAliasingExistingAuthority() external {
            AuthorityManagerV21Mock aliasedManager = new AuthorityManagerV21Mock(
                address(core),
                address(approval),
                address(execution),
                address(caseAuthority),
                address(approval),
                awardAuthority.committeeHash()
            );
            ProtocolConfigRegistry.ConfigInput memory input = validConfig;
            input.arbitrationCaseManager = address(aliasedManager);
            input.authorityProfileHash = aliasedManager.authorityProfileHash();
            bytes32 configId = registry.registerConfig(input);
            vm.expectRevert(
                abi.encodeWithSelector(
                    ProtocolConfigRegistry.InvalidAuthorityProfile.selector,
                    input.authorityProfileHash
                )
            );
            registry.activateConfig(configId);
        }

        function _expectInvalidAwardCommittee() private {
            bytes32 configId = registry.registerConfig(validConfig);
            vm.expectRevert(
                abi.encodeWithSelector(
                    ProtocolConfigRegistry.InvalidAuthorityProfile.selector,
                    manager.authorityProfileHash()
                )
            );
            registry.activateConfig(configId);
            assertEq(registry.activeConfigId(), bytes32(0));
            assertEq(
                uint8(registry.getConfig(configId).status), uint8(ATPTypes.ConfigStatus.SETTLE_ONLY)
            );
        }

        // ------------------------------------------- activation-time SIN fee snapshot

        function testConfigActivationRejectsNonCanonicalSinFeeSnapshot() external {
            bytes32 configId = registry.registerConfig(validConfig);
            _expectSinSnapshotRejected(configId, ATPTypes.FeeClass.SIN, 250); // wrong bps
            _expectSinSnapshotRejected(configId, ATPTypes.FeeClass.SIN, 100); // legacy bps
            _expectSinSnapshotRejected(configId, ATPTypes.FeeClass.SIN, 0);
            // Wrong class, including the admitted stablecoin pair: the SIN token must price as SIN.
            _expectSinSnapshotRejected(configId, ATPTypes.FeeClass.SUPPORTED_STABLECOIN, 150);
            _expectSinSnapshotRejected(configId, ATPTypes.FeeClass.SUPPORTED_STABLECOIN, 250);
            _expectSinSnapshotRejected(configId, ATPTypes.FeeClass.NONE, 150);
            _expectSinSnapshotRejected(configId, ATPTypes.FeeClass.NONE, 0);

            // The same SETTLE_ONLY config activates once its fee module is canonical again.
            feePolicy.setSinSnapshot(ATPTypes.FeeClass.SIN, 150);
            registry.activateConfig(configId);
            assertEq(registry.activeConfigId(), configId);
            assertEq(
                uint8(registry.getConfig(configId).status), uint8(ATPTypes.ConfigStatus.ACTIVE)
            );
        }

        function testConfigActivationAcceptsCanonicalSinFeeSnapshot() external {
            ATPTypes.FeeSnapshot memory sinFee = feePolicy.snapshot(feePolicy.sinToken());
            assertEq(uint8(sinFee.feeClass), uint8(ATPTypes.FeeClass.SIN));
            assertEq(uint256(sinFee.totalFeeBps), 150);
            bytes32 configId = registry.registerConfig(validConfig);
            registry.activateConfig(configId);
            assertEq(registry.activeConfigId(), configId);
        }

        function testConfigActivationRejectsZeroOrUnreadableSinToken() external {
            bytes32 configId = registry.registerConfig(validConfig);
            feePolicy.setSinToken(address(0));
            _expectFeePolicyMismatch(configId);

            feePolicy.setSinToken(address(0x5111));
            vm.mockCallRevert(
                address(feePolicy),
                abi.encodeWithSignature("snapshot(address)", address(0x5111)),
                bytes("snapshot-reverts")
            );
            _expectFeePolicyMismatch(configId);
            vm.clearMockedCalls();

            vm.mockCallRevert(
                address(feePolicy), abi.encodeWithSignature("sinToken()"), bytes("no-sin")
            );
            _expectFeePolicyMismatch(configId);
            vm.clearMockedCalls();

            registry.activateConfig(configId);
            assertEq(registry.activeConfigId(), configId);
        }

        function testRejectedSinSnapshotActivationLeavesPreviousActiveConfigUntouched() external {
            bytes32 previousId = registry.registerConfig(validConfig);
            registry.activateConfig(previousId);

            ConfigModuleV21Mock badFees = new ConfigModuleV21Mock(address(core));
            ConfigModuleV21Mock badEngine = new ConfigModuleV21Mock(address(core));
            badFees.setEscrowVault(address(vault));
            badFees.setSinSnapshot(ATPTypes.FeeClass.SUPPORTED_STABLECOIN, 250);
            badEngine.setEngineBindings(address(vault), address(assets), address(badFees));
            ProtocolConfigRegistry.ConfigInput memory input = validConfig;
            input.feePolicy = address(badFees);
            input.settlementEngine = address(badEngine);
            bytes32 nextId = registry.registerConfig(input);

            vm.expectRevert(
                abi.encodeWithSelector(
                    ProtocolConfigRegistry.ModuleBindingMismatch.selector, address(badFees)
                )
            );
            registry.activateConfig(nextId);

            assertEq(registry.activeConfigId(), previousId);
            assertEq(
                uint8(registry.getConfig(previousId).status), uint8(ATPTypes.ConfigStatus.ACTIVE)
            );
            assertEq(
                uint8(registry.getConfig(nextId).status), uint8(ATPTypes.ConfigStatus.SETTLE_ONLY)
            );
        }

        function _expectSinSnapshotRejected(
            bytes32 configId,
            ATPTypes.FeeClass feeClass,
            uint16 totalFeeBps
        ) private {
            feePolicy.setSinSnapshot(feeClass, totalFeeBps);
            _expectFeePolicyMismatch(configId);
        }

        function _expectFeePolicyMismatch(bytes32 configId) private {
            vm.expectRevert(
                abi.encodeWithSelector(
                    ProtocolConfigRegistry.ModuleBindingMismatch.selector, address(feePolicy)
                )
            );
            registry.activateConfig(configId);
            assertEq(registry.activeConfigId(), bytes32(0));
            assertEq(
                uint8(registry.getConfig(configId).status), uint8(ATPTypes.ConfigStatus.SETTLE_ONLY)
            );
        }

        // ------------------------------------------------ admission fee pair (library)

        function testValidatorAdmitsOnlyCanonicalFeeClassBpsPairs() external {
            _expectFeePair(ATPTypes.FeeClass.SIN, 150, true);
            _expectFeePair(ATPTypes.FeeClass.SUPPORTED_STABLECOIN, 250, true);
            _expectFeePair(ATPTypes.FeeClass.SIN, 250, false);
            _expectFeePair(ATPTypes.FeeClass.SUPPORTED_STABLECOIN, 150, false);
            _expectFeePair(ATPTypes.FeeClass.SIN, 0, false);
            _expectFeePair(ATPTypes.FeeClass.SUPPORTED_STABLECOIN, 10_000, false);
            _expectFeePair(ATPTypes.FeeClass.NONE, 150, false);
        }

        function _expectFeePair(ATPTypes.FeeClass feeClass, uint16 totalFeeBps, bool admitted)
            private
        {
            ATPTypes.TimePolicy memory timePolicy = _timePolicy(0, 1);
            ATPTypes.ResolutionPolicy memory policy = _disabledPolicy();
            ATPTypes.AtomIntent memory intent = _intent(timePolicy, policy);
            ATPTypes.AssetPolicy memory assetPolicy = _zeroAssetPolicy();
            ATPTypes.FeeSnapshot memory fee = _fee();
            fee.feeClass = feeClass;
            fee.totalFeeBps = totalFeeBps;
            intent.expectedFeePolicyHash = ATPHashing.hashFeeSnapshot(fee);
            if (!admitted) vm.expectRevert(IntentValidator.InvalidFeeSnapshot.selector);
            validatorCore.validateDelegated(
                intent, timePolicy, assetPolicy, policy, fee, address(this)
            );
        }

        function testDisabledRequiresCanonicalZeroFields() external {
            ATPTypes.TimePolicy memory timePolicy = _timePolicy(0, 1);
            ATPTypes.ResolutionPolicy memory policy = _disabledPolicy();
            ATPTypes.AtomIntent memory intent = _intent(timePolicy, policy);
            ATPTypes.AssetPolicy memory assetPolicy = _zeroAssetPolicy();
            ATPTypes.FeeSnapshot memory fee = _fee();

            validatorCore.validateDelegated(
                intent, timePolicy, assetPolicy, policy, fee, address(this)
            );

            policy.authorityProfileHash = manager.authorityProfileHash();
            intent.resolutionPolicyHash = ATPHashing.hashResolutionPolicy(policy);
            vm.expectRevert(IntentValidator.InvalidIntent.selector);
            validatorCore.validateDelegated(
                intent, timePolicy, assetPolicy, policy, fee, address(this)
            );
        }

        function testDisputeFeeConsentAndMalformedTermsFailClosed() external {
            ATPTypes.TimePolicy memory timePolicy = _timePolicy(0, 1);
            ATPTypes.ResolutionPolicy memory policy = _eitherPolicy();
            ATPTypes.AtomIntent memory intent = _intent(timePolicy, policy);
            ATPTypes.AssetPolicy memory assetPolicy = _zeroAssetPolicy();
            ATPTypes.FeeSnapshot memory fee = _fee();
            fee.disputeFeeTreasury = address(0xBADD);
            vm.expectRevert(IntentValidator.InvalidFeeSnapshot.selector);
            validatorCore.validateDelegated(
                intent, timePolicy, assetPolicy, policy, fee, address(this)
            );

            // Even matching consent cannot admit rates outside this version's policy.
            fee = _fee();
            fee.disputeFeeBps = 1499;
            intent.expectedFeePolicyHash = ATPHashing.hashFeeSnapshot(fee);
            vm.expectRevert(IntentValidator.InvalidFeeSnapshot.selector);
            validatorCore.validateDelegated(
                intent, timePolicy, assetPolicy, policy, fee, address(this)
            );

            fee = _fee();
            fee.selfSettlementFeeBps = 499;
            intent.expectedFeePolicyHash = ATPHashing.hashFeeSnapshot(fee);
            vm.expectRevert(IntentValidator.InvalidFeeSnapshot.selector);
            validatorCore.validateDelegated(
                intent, timePolicy, assetPolicy, policy, fee, address(this)
            );

            fee = _fee();
            fee.disputeFeeTreasury = address(0);
            intent.expectedFeePolicyHash = ATPHashing.hashFeeSnapshot(fee);
            vm.expectRevert(IntentValidator.InvalidFeeSnapshot.selector);
            validatorCore.validateDelegated(
                intent, timePolicy, assetPolicy, policy, fee, address(this)
            );
        }

        function testEitherRootRequiresExactConfigProfileAndDistinctActors() external {
            ATPTypes.TimePolicy memory timePolicy = _timePolicy(0, 1);
            ATPTypes.ResolutionPolicy memory policy = _eitherPolicy();
            ATPTypes.AtomIntent memory intent = _intent(timePolicy, policy);
            ATPTypes.AssetPolicy memory assetPolicy = _zeroAssetPolicy();
            ATPTypes.FeeSnapshot memory fee = _fee();

            validatorCore.validateDelegated(
                intent, timePolicy, assetPolicy, policy, fee, address(this)
            );

            policy.authorityProfileHash = keccak256("wrong-profile");
            intent.resolutionPolicyHash = ATPHashing.hashResolutionPolicy(policy);
            vm.expectRevert(IntentValidator.InvalidIntent.selector);
            validatorCore.validateDelegated(
                intent, timePolicy, assetPolicy, policy, fee, address(this)
            );

            policy = _eitherPolicy();
            intent = _intent(timePolicy, policy);
            intent.rootBuyer = address(approval);
            intent.refundBeneficiary = address(approval);
            vm.expectRevert(IntentValidator.InvalidIntent.selector);
            validatorCore.validateDelegated(
                intent, timePolicy, assetPolicy, policy, fee, address(this)
            );
        }

        function testEitherRootRequiresAgreementAndNegotiationWindow() external {
            ATPTypes.TimePolicy memory timePolicy = _timePolicy(0, 1);
            ATPTypes.ResolutionPolicy memory policy = _eitherPolicy();
            ATPTypes.AssetPolicy memory assetPolicy = _zeroAssetPolicy();
            ATPTypes.FeeSnapshot memory fee = _fee();

            policy.arbitrationAgreementHash = bytes32(0);
            ATPTypes.AtomIntent memory intent = _intent(timePolicy, policy);
            vm.expectRevert(IntentValidator.InvalidIntent.selector);
            validatorCore.validateDelegated(
                intent, timePolicy, assetPolicy, policy, fee, address(this)
            );

            policy = _eitherPolicy();
            policy.negotiationWindow = 0;
            intent = _intent(timePolicy, policy);
            vm.expectRevert(IntentValidator.InvalidIntent.selector);
            validatorCore.validateDelegated(
                intent, timePolicy, assetPolicy, policy, fee, address(this)
            );
        }

        function testEitherRootRejectsRootEqualToAwardAuthority() external {
            ATPTypes.TimePolicy memory timePolicy = _timePolicy(0, 1);
            ATPTypes.ResolutionPolicy memory policy = _eitherPolicy();
            ATPTypes.AtomIntent memory intent = _intent(timePolicy, policy);
            ATPTypes.AssetPolicy memory assetPolicy = _zeroAssetPolicy();
            ATPTypes.FeeSnapshot memory fee = _fee();
            intent.rootBuyer = address(awardAuthority);
            intent.refundBeneficiary = address(awardAuthority);
            vm.expectRevert(IntentValidator.InvalidIntent.selector);
            validatorCore.validateDelegated(
                intent, timePolicy, assetPolicy, policy, fee, address(this)
            );

            intent = _intent(timePolicy, policy);
            intent.rootSeller = address(awardAuthority);
            vm.expectRevert(IntentValidator.InvalidIntent.selector);
            validatorCore.validateDelegated(
                intent, timePolicy, assetPolicy, policy, fee, address(this)
            );
        }

        function testZeroExecutionAcceptedAndZeroChallengeRejected() external {
            ATPTypes.ResolutionPolicy memory policy = _disabledPolicy();
            ATPTypes.TimePolicy memory timePolicy = _timePolicy(0, 1);
            ATPTypes.AtomIntent memory intent = _intent(timePolicy, policy);
            ATPTypes.AssetPolicy memory assetPolicy = _zeroAssetPolicy();
            ATPTypes.FeeSnapshot memory fee = _fee();

            validatorCore.validateDelegated(
                intent, timePolicy, assetPolicy, policy, fee, address(this)
            );

            timePolicy.challengeWindow = 0;
            intent.timePolicyHash = ATPHashing.hashTimePolicy(timePolicy);
            vm.expectRevert(IntentValidator.InvalidIntent.selector);
            validatorCore.validateDelegated(
                intent, timePolicy, assetPolicy, policy, fee, address(this)
            );
        }

        function testLifecycleDeadlineOverflowRejected() external {
            vm.warp(uint256(type(uint64).max) - 10);
            ATPTypes.ResolutionPolicy memory policy = _disabledPolicy();
            ATPTypes.TimePolicy memory timePolicy = _timePolicy(0, 20);
            ATPTypes.AtomIntent memory intent = _intent(timePolicy, policy);
            intent.intentDeadline = type(uint64).max;

            vm.expectRevert(IntentValidator.InvalidIntent.selector);
            validatorCore.validateDelegated(
                intent, timePolicy, _zeroAssetPolicy(), policy, _fee(), address(this)
            );
        }

        function testEitherRootLifecycleHorizonIncludesFourteenDayFilingWindow() external {
            ATPTypes.ResolutionPolicy memory policy = _eitherPolicy();
            ATPTypes.TimePolicy memory timePolicy = _timePolicy(0, 1);
            uint256 latestSafeStart = uint256(type(uint64).max) - policy.negotiationWindow - 14 days
                - 3;
            vm.warp(latestSafeStart);
            ATPTypes.AtomIntent memory intent = _intent(timePolicy, policy);
            intent.intentDeadline = type(uint64).max;
            validatorCore.validateDelegated(
                intent, timePolicy, _zeroAssetPolicy(), policy, _fee(), address(this)
            );

            vm.warp(latestSafeStart + 1);
            vm.expectRevert(IntentValidator.InvalidIntent.selector);
            validatorCore.validateDelegated(
                intent, timePolicy, _zeroAssetPolicy(), policy, _fee(), address(this)
            );
        }

        function _authorityProfile() private view returns (ATPTypes.AuthorityProfile memory) {
            return ATPTypes.AuthorityProfile({
                sineraApprovalAuthority: address(approval),
                sineraExecutionAuthority: address(execution),
                caseAuthority: address(caseAuthority),
                awardAuthority: address(awardAuthority),
                awardCommitteeHash: awardAuthority.committeeHash()
            });
        }

        function _disabledPolicy() private pure returns (ATPTypes.ResolutionPolicy memory) {
            return ATPTypes.ResolutionPolicy({
                openingMode: ATPTypes.DisputeOpeningMode.DISABLED,
                authorityProfileHash: bytes32(0),
                arbitrationAgreementHash: bytes32(0),
                negotiationWindow: 0
            });
        }

        function _eitherPolicy() private view returns (ATPTypes.ResolutionPolicy memory) {
            return ATPTypes.ResolutionPolicy({
                openingMode: ATPTypes.DisputeOpeningMode.EITHER_ROOT,
                authorityProfileHash: manager.authorityProfileHash(),
                arbitrationAgreementHash: keccak256("arbitration-agreement"),
                negotiationWindow: 30 days
            });
        }

        function _timePolicy(uint64 executionDuration, uint64 challengeWindow)
            private
            pure
            returns (ATPTypes.TimePolicy memory)
        {
            return ATPTypes.TimePolicy({
                acceptanceWindow: 1,
                reacceptanceWindow: 1,
                executionDuration: executionDuration,
                challengeWindow: challengeWindow
            });
        }

        function _zeroAssetPolicy() private pure returns (ATPTypes.AssetPolicy memory) {
            return ATPTypes.AssetPolicy({
                assetId: bytes32(0), releaseDisposition: ATPTypes.AssetDisposition.NONE
            });
        }

        function _fee() private pure returns (ATPTypes.FeeSnapshot memory) {
            return ATPTypes.FeeSnapshot({
                feeClass: ATPTypes.FeeClass.SIN,
                totalFeeBps: 150,
                companyTreasury: address(0xC001),
                ecosystemTreasury: address(0xEC01),
                disputeFeeBps: 1500,
                selfSettlementFeeBps: 500,
                disputeFeeTreasury: address(0xFEE)
            });
        }

        function _intent(
            ATPTypes.TimePolicy memory timePolicy,
            ATPTypes.ResolutionPolicy memory resolutionPolicy
        ) private view returns (ATPTypes.AtomIntent memory intent) {
            ATPTypes.AssetPolicy memory assetPolicy = _zeroAssetPolicy();
            ATPTypes.FeeSnapshot memory fee = _fee();
            intent = ATPTypes.AtomIntent({
                profileId: keccak256("profile"),
                rootBuyer: ROOT_BUYER,
                rootSeller: ROOT_SELLER,
                payer: address(this),
                refundBeneficiary: ROOT_BUYER,
                objectRef: keccak256("object"),
                quantity: 0,
                settlementToken: address(0x55),
                grossValue: 1 ether,
                acceptanceMode: ATPTypes.AcceptanceMode.SELLER,
                completionMode: ATPTypes.CompletionMode.ROOT_ONLY,
                timePolicyHash: ATPHashing.hashTimePolicy(timePolicy),
                assetPolicyHash: ATPHashing.hashAssetPolicy(assetPolicy),
                resolutionPolicyHash: ATPHashing.hashResolutionPolicy(resolutionPolicy),
                expectedFeePolicyHash: ATPHashing.hashFeeSnapshot(fee),
                commercialPolicyHash: keccak256("commercial"),
                configId: CONFIG_ID,
                intentDeadline: uint64(block.timestamp + 1 days),
                intentSalt: 1
            });
        }
    }
