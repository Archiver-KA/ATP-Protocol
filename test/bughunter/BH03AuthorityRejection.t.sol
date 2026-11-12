// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { Test } from "forge-std/Test.sol";

import { ProtocolConfigRegistry } from "../../src/config/ProtocolConfigRegistry.sol";
import { IntentValidator } from "../../src/core/IntentValidator.sol";
import { IProtocolConfigRegistry } from "../../src/interfaces/IProtocolConfigRegistry.sol";
import { ATPConstants } from "../../src/libraries/ATPConstants.sol";
import { ATPHashing } from "../../src/libraries/ATPHashing.sol";
import { ArbitrationAwardAuthority } from "../../src/resolution/ArbitrationAwardAuthority.sol";
import { ArbitrationCaseManager } from "../../src/resolution/ArbitrationCaseManager.sol";
import { ATPTypes } from "../../src/types/ATPTypes.sol";

/// @dev Minimal contract so an address has non-empty, non-designator code.
contract BH03Stub {
    function ping() external pure returns (uint256) {
        return 1;
    }
}

/// @dev Generic module mock: satisfies the registry's engine/vault/assets/fee/delegation readbacks
///      (including the fee module's SIN snapshot).
contract BH03Module {
    address public atomCore;
    address public escrowVault;
    address public assetRegistry;
    address public feePolicy;
    address public companyTreasury = address(0xC011);
    address public ecosystemTreasury = address(0xEC05);
    address public disputeFeeTreasury = address(0xD15FEE);
    address public sinToken = address(0x5111);

    constructor(address core_) {
        atomCore = core_;
    }

    /// @dev Canonical SIN/150 snapshot so the fee module passes the registry's activation check.
    function snapshot(address) external view returns (ATPTypes.FeeSnapshot memory) {
        return ATPTypes.FeeSnapshot(
            ATPTypes.FeeClass.SIN,
            150,
            companyTreasury,
            ecosystemTreasury,
            1500,
            500,
            disputeFeeTreasury
        );
    }

    function wire(address vault_, address assets_, address fee_) external {
        escrowVault = vault_;
        assetRegistry = assets_;
        feePolicy = fee_;
    }

    function protocolVersion() external pure returns (string memory) {
        return ATPConstants.PROTOCOL_VERSION;
    }

    function hasRole(bytes32, address) external pure returns (bool) {
        return true;
    }
}

/// @dev Case-manager mock that can expose authorities the real constructor would refuse.
contract BH03Manager {
    address public atomCore;
    address public sineraApprovalAuthority;
    address public sineraExecutionAuthority;
    address public caseAuthority;
    address public awardAuthority;
    bytes32 public awardCommitteeHash;
    bytes32 public authorityProfileHash;

    constructor(address core_, address[4] memory auth, bytes32 committeeHash_) {
        atomCore = core_;
        sineraApprovalAuthority = auth[0];
        sineraExecutionAuthority = auth[1];
        caseAuthority = auth[2];
        awardAuthority = auth[3];
        awardCommitteeHash = committeeHash_;
        authorityProfileHash = ATPHashing.hashAuthorityProfile(
            ATPTypes.AuthorityProfile({
                sineraApprovalAuthority: auth[0],
                sineraExecutionAuthority: auth[1],
                caseAuthority: auth[2],
                awardAuthority: auth[3],
                awardCommitteeHash: committeeHash_
            })
        );
    }

    function protocolVersion() external pure returns (string memory) {
        return ATPConstants.PROTOCOL_VERSION;
    }
}

/// @dev Registry mock returning one ACTIVE config for any id.
contract BH03ConfigRegistry {
    IProtocolConfigRegistry.ModuleConfig private cfg;

    constructor(address manager, bytes32 profileHash) {
        cfg.arbitrationCaseManager = manager;
        cfg.authorityProfileHash = profileHash;
        cfg.status = ATPTypes.ConfigStatus.ACTIVE;
    }

    function getConfig(bytes32)
        external
        view
        returns (IProtocolConfigRegistry.ModuleConfig memory)
    {
        return cfg;
    }
}

/// @notice BH-03 regression: every `_isValidAuthority` site rejects EIP-7702 designators
///         (0xef0100 || delegate, 23 bytes) and zero-code addresses, and accepts real contracts.
///         Role index: 0 sineraApproval, 1 sineraExecution, 2 case, 3 award.
contract BH03AuthorityRejectionTest is Test {
    uint256 private constant ROLES = 4;

    ArbitrationAwardAuthority private award;
    bytes32 private committee;
    IntentValidator private validator;
    address public configRegistry; // read by IntentValidator through msg.sender (this test)

    address private constant BUYER = address(0xB0B);
    address private constant SELLER = address(0x5E11);

    struct Call {
        ATPTypes.AtomIntent intent;
        ATPTypes.TimePolicy timePolicy;
        ATPTypes.AssetPolicy assetPolicy;
        ATPTypes.ResolutionPolicy resolution;
        ATPTypes.FeeSnapshot fee;
    }

    function setUp() public {
        award = new ArbitrationAwardAuthority(vm.addr(0xAA1), vm.addr(0xAA2), vm.addr(0xAA3));
        committee = award.committeeHash();
        validator = new IntentValidator();
    }

    // ------------------------------------------------------------------ helpers

    function _validSet() private returns (address[4] memory auth) {
        auth[0] = address(new BH03Stub());
        auth[1] = address(new BH03Stub());
        auth[2] = address(new BH03Stub());
        auth[3] = address(award);
    }

    /// @dev Fresh address carrying a 23-byte EIP-7702 delegation designator.
    function _delegated(string memory label) private returns (address a) {
        a = makeAddr(label);
        vm.etch(a, abi.encodePacked(hex"ef0100", address(new BH03Stub())));
        assertEq(a.code.length, 23);
    }

    function _eoa(string memory label) private returns (address a) {
        a = makeAddr(label);
        assertEq(a.code.length, 0);
    }

    function _acm(address[4] memory a) private returns (ArbitrationCaseManager) {
        return new ArbitrationCaseManager(address(this), a[0], a[1], a[2], a[3]);
    }

    // ------------------------------------------------- ArbitrationCaseManager ctor
    // Reverts ContractRequired(address actor) carrying the offending authority.

    function testAcmRejectsDelegatedAuthorityInEveryRole() public {
        address bad = _delegated("acm-7702");
        for (uint256 role; role < ROLES; ++role) {
            address[4] memory auth = _validSet();
            auth[role] = bad;
            vm.expectRevert(abi.encodeWithSignature("ContractRequired(address)", bad));
            _acm(auth);
        }
    }

    function testAcmRejectsZeroCodeAuthorityInEveryRole() public {
        address bad = _eoa("acm-eoa");
        for (uint256 role; role < ROLES; ++role) {
            address[4] memory auth = _validSet();
            auth[role] = bad;
            vm.expectRevert(abi.encodeWithSignature("ContractRequired(address)", bad));
            _acm(auth);
        }
    }

    function testAcmAcceptsRealContractAuthorities() public {
        address[4] memory auth = _validSet();
        ArbitrationCaseManager manager = _acm(auth);
        assertEq(manager.sineraApprovalAuthority(), auth[0]);
        assertEq(manager.sineraExecutionAuthority(), auth[1]);
        assertEq(manager.caseAuthority(), auth[2]);
        assertEq(manager.awardAuthority(), auth[3]);
    }

    // ------------------------------------------------------ ProtocolConfigRegistry
    // activateConfig reverts InvalidAuthorityProfile(config.authorityProfileHash).

    function _registered(address[4] memory auth)
        private
        returns (ProtocolConfigRegistry reg, bytes32 configId, bytes32 profileHash)
    {
        reg = new ProtocolConfigRegistry(address(this), address(this));
        reg.bindAtomCore(address(this));
        BH03Module vault = new BH03Module(address(this));
        BH03Module assets = new BH03Module(address(this));
        BH03Module fee = new BH03Module(address(this));
        BH03Module engine = new BH03Module(address(this));
        BH03Module delegation = new BH03Module(address(this));
        engine.wire(address(vault), address(assets), address(fee));
        fee.wire(address(vault), address(0), address(0));
        BH03Manager manager = new BH03Manager(address(this), auth, committee);
        profileHash = manager.authorityProfileHash();
        configId = reg.registerConfig(
            ProtocolConfigRegistry.ConfigInput({
                escrowVault: address(vault),
                assetRegistry: address(assets),
                feePolicy: address(fee),
                settlementEngine: address(engine),
                delegationManager: address(delegation),
                arbitrationCaseManager: address(manager),
                authorityProfileHash: profileHash
            })
        );
    }

    function _registryRejects(address bad) private {
        for (uint256 role; role < ROLES; ++role) {
            address[4] memory auth = _validSet();
            auth[role] = bad;
            (ProtocolConfigRegistry reg, bytes32 configId, bytes32 profileHash) = _registered(auth);
            vm.expectRevert(
                abi.encodeWithSignature("InvalidAuthorityProfile(bytes32)", profileHash)
            );
            reg.activateConfig(configId);
        }
    }

    function testRegistryRejectsDelegatedAuthorityInEveryRole() public {
        _registryRejects(_delegated("reg-7702"));
    }

    function testRegistryRejectsZeroCodeAuthorityInEveryRole() public {
        _registryRejects(_eoa("reg-eoa"));
    }

    function testRegistryActivatesRealContractAuthorities() public {
        (ProtocolConfigRegistry reg, bytes32 configId,) = _registered(_validSet());
        reg.activateConfig(configId);
        assertEq(reg.activeConfigId(), configId);
    }

    // ------------------------------------------------------------- IntentValidator
    // Rejection is the generic `InvalidIntent()`; the positive control (identical call, real
    // contracts) is what shows the authority check is the cause.

    function _intentCall(address[4] memory auth) private returns (Call memory c) {
        BH03Manager manager = new BH03Manager(address(this), auth, committee);
        bytes32 profileHash = manager.authorityProfileHash();
        configRegistry = address(new BH03ConfigRegistry(address(manager), profileHash));

        c.timePolicy = ATPTypes.TimePolicy(1 days, 12 hours, 1 days, 1 days);
        c.assetPolicy = ATPTypes.AssetPolicy(bytes32(0), ATPTypes.AssetDisposition.NONE);
        c.resolution = ATPTypes.ResolutionPolicy(
            ATPTypes.DisputeOpeningMode.EITHER_ROOT, profileHash, keccak256("agreement"), 1 days
        );
        c.fee = ATPTypes.FeeSnapshot(
            ATPTypes.FeeClass.SIN,
            150,
            address(0xC011),
            address(0xEC05),
            1500,
            500,
            address(0xD15FEE)
        );
        c.intent = ATPTypes.AtomIntent({
            profileId: keccak256("bh03"),
            rootBuyer: BUYER,
            rootSeller: SELLER,
            payer: BUYER,
            refundBeneficiary: BUYER,
            objectRef: keccak256("bh03-object"),
            quantity: 0,
            settlementToken: address(0x70C),
            grossValue: 10_000,
            acceptanceMode: ATPTypes.AcceptanceMode.SELLER,
            completionMode: ATPTypes.CompletionMode.ROOT_ONLY,
            timePolicyHash: validator.hashTimePolicy(c.timePolicy),
            assetPolicyHash: validator.hashAssetPolicy(c.assetPolicy),
            resolutionPolicyHash: validator.hashResolutionPolicy(c.resolution),
            expectedFeePolicyHash: validator.hashFeeSnapshot(c.fee),
            commercialPolicyHash: keccak256("bh03-terms"),
            configId: keccak256("bh03-config"),
            intentDeadline: uint64(block.timestamp + 1 days),
            intentSalt: 1
        });
    }

    function _validate(Call memory c) private view returns (bytes32) {
        return validator.validateDelegated(
            c.intent, c.timePolicy, c.assetPolicy, c.resolution, c.fee, BUYER, "", "", ""
        );
    }

    function _validatorRejects(address bad) private {
        for (uint256 role; role < ROLES; ++role) {
            address[4] memory auth = _validSet();
            auth[role] = bad;
            Call memory c = _intentCall(auth);
            vm.expectRevert(IntentValidator.InvalidIntent.selector);
            _validate(c);
        }
    }

    function testValidatorRejectsDelegatedAuthorityInEveryRole() public {
        _validatorRejects(_delegated("val-7702"));
    }

    function testValidatorRejectsZeroCodeAuthorityInEveryRole() public {
        _validatorRejects(_eoa("val-eoa"));
    }

    function testValidatorAcceptsRealContractAuthorities() public {
        Call memory c = _intentCall(_validSet());
        assertTrue(_validate(c) != bytes32(0));
    }
}
