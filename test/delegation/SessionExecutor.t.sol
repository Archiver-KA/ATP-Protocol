// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { Test } from "forge-std/Test.sol";
import { ERC20 } from "openzeppelin-contracts/token/ERC20/ERC20.sol";
import { IERC20 } from "openzeppelin-contracts/token/ERC20/IERC20.sol";
import { SafeERC20 } from "openzeppelin-contracts/token/ERC20/utils/SafeERC20.sol";

import { DelegationManager } from "../../src/delegation/DelegationManager.sol";
import { IDelegatedAtomCore, SessionExecutor } from "../../src/delegation/SessionExecutor.sol";
import { SessionExecutorFactory } from "../../src/delegation/SessionExecutorFactory.sol";
import { IProtocolConfigRegistry } from "../../src/interfaces/IProtocolConfigRegistry.sol";
import { ATPConstants } from "../../src/libraries/ATPConstants.sol";
import { ATPTypes } from "../../src/types/ATPTypes.sol";

contract ExecutorTestToken is ERC20 {
    constructor() ERC20("Executor Test", "EXEC") { }

    function mint(address recipient, uint256 amount) external {
        _mint(recipient, amount);
    }
}

contract ExecutorEscrowHarness {
    using SafeERC20 for IERC20;

    function deposit(address token, address payer, uint256 amount) external {
        IERC20(token).safeTransferFrom(payer, address(this), amount);
    }
}

contract ExecutorConfigRegistryHarness is IProtocolConfigRegistry {
    bytes32 private immutable _configId;
    ModuleConfig private _config;

    constructor(bytes32 configId_, address escrowVault, address delegationManager) {
        _configId = configId_;
        _config = ModuleConfig({
            escrowVault: escrowVault,
            assetRegistry: address(1),
            feePolicy: address(2),
            settlementEngine: address(3),
            delegationManager: delegationManager,
            arbitrationCaseManager: address(4),
            authorityProfileHash: keccak256("executor-profile"),
            status: ATPTypes.ConfigStatus.ACTIVE
        });
    }

    function activeConfigId() external view returns (bytes32) {
        return _configId;
    }

    function getConfig(bytes32 configId) external view returns (ModuleConfig memory) {
        if (configId != _configId) {
            return ModuleConfig({
                escrowVault: address(0),
                assetRegistry: address(0),
                feePolicy: address(0),
                settlementEngine: address(0),
                delegationManager: address(0),
                arbitrationCaseManager: address(0),
                authorityProfileHash: bytes32(0),
                status: ATPTypes.ConfigStatus.NONE
            });
        }
        return _config;
    }
}

contract DelegatedCoreHarness is IDelegatedAtomCore {
    DelegationManager internal _manager;
    IProtocolConfigRegistry public configRegistry;
    bool public revertAfterConsume;
    bytes32 public lastSellerSignatureHash;

    error SimulatedCoreFailure();

    function initialize(DelegationManager manager_, IProtocolConfigRegistry configRegistry_)
        external
    {
        require(address(_manager) == address(0), "already initialized");
        _manager = manager_;
        configRegistry = configRegistry_;
    }

    function setRevertAfterConsume(bool enabled) external {
        revertAfterConsume = enabled;
    }

    function createAndEscrowWithSession(
        bytes32 sessionId,
        ATPTypes.AtomIntent calldata intent,
        ATPTypes.TimePolicy calldata timePolicy,
        ATPTypes.AssetPolicy calldata assetPolicy,
        ATPTypes.ResolutionPolicy calldata,
        bytes calldata sellerSignature,
        bytes calldata,
        bytes calldata
    ) external returns (bytes32 atomId) {
        ATPTypes.DelegatedAction memory action = ATPTypes.DelegatedAction({
            configId: intent.configId,
            profileId: intent.profileId,
            settlementToken: intent.settlementToken,
            counterparty: intent.rootSeller,
            objectRef: intent.objectRef,
            assetId: assetPolicy.assetId,
            commercialPolicyHash: intent.commercialPolicyHash,
            assetPolicyHash: intent.assetPolicyHash,
            resolutionPolicyHash: intent.resolutionPolicyHash,
            completionMode: intent.completionMode,
            acceptanceWindow: timePolicy.acceptanceWindow,
            reacceptanceWindow: timePolicy.reacceptanceWindow,
            executionDuration: timePolicy.executionDuration,
            challengeWindow: timePolicy.challengeWindow,
            action: ATPConstants.BUY_CREATE_AND_ESCROW,
            value: intent.grossValue,
            spendValue: intent.grossValue,
            quantity: intent.quantity
        });
        _manager.validateAndConsume(sessionId, intent.rootBuyer, msg.sender, action);
        if (revertAfterConsume) revert SimulatedCoreFailure();

        address escrowVault = configRegistry.getConfig(intent.configId).escrowVault;
        ExecutorEscrowHarness(escrowVault)
            .deposit(intent.settlementToken, msg.sender, intent.grossValue);
        lastSellerSignatureHash = keccak256(sellerSignature);
        atomId = keccak256(abi.encode(sessionId, intent.intentSalt));
    }
}

contract SessionExecutorTest is Test {
    address internal constant ROOT = address(0xA11CE);
    address internal constant OPERATOR = address(0x0B0B);
    address internal constant ROOT_SELLER = address(0x5E11);
    address internal constant OTHER = address(0xBAD);

    bytes32 internal constant CONFIG_ID = keccak256("config");
    bytes32 internal constant PROFILE_ID = keccak256("profile");
    bytes32 internal constant OBJECT_REF = keccak256("object");
    bytes32 internal constant RESOLUTION_POLICY = keccak256("disabled-resolution-policy");
    bytes32 internal constant USER_SALT = keccak256("executor-1");

    DelegationManager internal manager;
    DelegatedCoreHarness internal core;
    ExecutorEscrowHarness internal escrow;
    ExecutorConfigRegistryHarness internal registry;
    SessionExecutorFactory internal factory;
    ExecutorTestToken internal token;
    SessionExecutor internal executor;
    bytes32 internal sessionId;

    function setUp() public {
        vm.warp(2_000_000);
        core = new DelegatedCoreHarness();
        manager = new DelegationManager(address(this), address(core));
        escrow = new ExecutorEscrowHarness();
        registry = new ExecutorConfigRegistryHarness(CONFIG_ID, address(escrow), address(manager));
        core.initialize(manager, registry);
        factory = new SessionExecutorFactory(address(core), address(manager));
        token = new ExecutorTestToken();
        manager.grantRole(manager.CONSUMER_ROLE(), address(core));

        address predicted = factory.predictExecutor(ROOT, OPERATOR, address(token), USER_SALT);
        ATPTypes.DelegationTerms memory terms = _terms(predicted);
        vm.prank(ROOT);
        sessionId = manager.createSession(terms);

        vm.prank(ROOT);
        address deployed = factory.createExecutor(sessionId, OPERATOR, address(token), USER_SALT);
        assertEq(deployed, predicted);
        executor = SessionExecutor(deployed);
    }

    function test_CloneBindsRootOperatorCoreTokenAndSession() public view {
        assertEq(executor.root(), ROOT);
        assertEq(executor.operator(), OPERATOR);
        assertEq(executor.core(), address(core));
        assertEq(address(executor.settlementToken()), address(token));
        assertEq(executor.sessionId(), sessionId);
        assertEq(manager.sessionDelegate(sessionId), address(executor));
        assertEq(factory.executorForSession(sessionId), address(executor));
        assertEq(
            executor.CREATE_AND_ESCROW_WITH_SESSION_SELECTOR(),
            IDelegatedAtomCore.createAndEscrowWithSession.selector
        );
    }

    function test_ExecuteCreateUsesExactTransientApprovalAndRootFirstIntent() public {
        uint256 grossValue = 100 ether;
        token.mint(address(executor), grossValue);
        bytes memory sellerSignature = hex"aabbccdd";
        bytes memory coreCall = _coreCallWithSellerSignature(_intent(grossValue), sellerSignature);

        vm.prank(OPERATOR);
        bytes memory result = executor.executeCreate(coreCall, grossValue);

        bytes32 atomId = abi.decode(result, (bytes32));
        assertEq(atomId, keccak256(abi.encode(sessionId, uint256(42))));
        assertEq(token.balanceOf(address(escrow)), grossValue);
        assertEq(token.balanceOf(address(executor)), 0);
        assertEq(token.allowance(address(executor), address(escrow)), 0);
        assertEq(token.allowance(address(executor), address(core)), 0);
        assertEq(manager.lifetimeSpent(sessionId), grossValue);
        assertEq(core.lastSellerSignatureHash(), keccak256(sellerSignature));
    }

    function test_OnlyOperatorCanExecuteCreate() public {
        uint256 amount = 10 ether;
        token.mint(address(executor), amount);

        vm.prank(OTHER);
        vm.expectRevert(
            abi.encodeWithSelector(SessionExecutor.UnauthorizedOperator.selector, OTHER)
        );
        executor.executeCreate(_coreCall(_intent(amount)), amount);
    }

    function test_RejectsAnyOtherCoreSelector() public {
        bytes memory arbitraryCall = abi.encodeCall(IERC20.transfer, (OTHER, 1));

        vm.prank(OPERATOR);
        vm.expectRevert(
            abi.encodeWithSelector(
                SessionExecutor.InvalidCoreSelector.selector, IERC20.transfer.selector
            )
        );
        executor.executeCreate(arbitraryCall, 1);
    }

    function test_RejectsDifferentSessionId() public {
        bytes32 wrongSession = keccak256("wrong-session");
        bytes memory coreCall = _coreCallWithSession(wrongSession, _intent(1));

        vm.prank(OPERATOR);
        vm.expectRevert(
            abi.encodeWithSelector(
                SessionExecutor.SessionIdMismatch.selector, sessionId, wrongSession
            )
        );
        executor.executeCreate(coreCall, 1);
    }

    function test_RejectsNonRootRefundBeneficiary() public {
        ATPTypes.AtomIntent memory intent = _intent(1);
        intent.refundBeneficiary = OPERATOR;

        vm.prank(OPERATOR);
        vm.expectRevert(
            abi.encodeWithSelector(
                SessionExecutor.RefundBeneficiaryMismatch.selector, ROOT, OPERATOR
            )
        );
        executor.executeCreate(_coreCall(intent), 1);
    }

    function test_RejectsDifferentCommercialRoot() public {
        ATPTypes.AtomIntent memory intent = _intent(1);
        intent.rootBuyer = OTHER;

        vm.prank(OPERATOR);
        vm.expectRevert(
            abi.encodeWithSelector(SessionExecutor.IntentRootMismatch.selector, ROOT, OTHER)
        );
        executor.executeCreate(_coreCall(intent), 1);
    }

    function test_RejectsConfigWithoutEscrowVaultBeforeApproving() public {
        ATPTypes.AtomIntent memory intent = _intent(1);
        intent.configId = keccak256("missing-config");

        vm.prank(OPERATOR);
        vm.expectRevert(
            abi.encodeWithSelector(SessionExecutor.EscrowVaultUnavailable.selector, intent.configId)
        );
        executor.executeCreate(_coreCall(intent), 1);
        assertEq(token.allowance(address(executor), address(escrow)), 0);
    }

    function test_RejectsDifferentPayerOrSettlementToken() public {
        ATPTypes.AtomIntent memory intent = _intent(1);
        intent.payer = OPERATOR;
        vm.prank(OPERATOR);
        vm.expectRevert(
            abi.encodeWithSelector(
                SessionExecutor.IntentPayerMismatch.selector, address(executor), OPERATOR
            )
        );
        executor.executeCreate(_coreCall(intent), 1);

        intent = _intent(1);
        intent.settlementToken = OTHER;
        vm.prank(OPERATOR);
        vm.expectRevert(
            abi.encodeWithSelector(
                SessionExecutor.SettlementTokenMismatch.selector, address(token), OTHER
            )
        );
        executor.executeCreate(_coreCall(intent), 1);
    }

    function test_ApprovalMustEqualGrossValue() public {
        ATPTypes.AtomIntent memory intent = _intent(10);

        vm.prank(OPERATOR);
        vm.expectRevert(
            abi.encodeWithSelector(SessionExecutor.ApprovalAmountMismatch.selector, 9, 10)
        );
        executor.executeCreate(_coreCall(intent), 9);
    }

    function test_CoreRevertRollsBackBudgetAndAllowance() public {
        uint256 amount = 20 ether;
        token.mint(address(executor), amount);
        core.setRevertAfterConsume(true);

        vm.prank(OPERATOR);
        vm.expectRevert(DelegatedCoreHarness.SimulatedCoreFailure.selector);
        executor.executeCreate(_coreCall(_intent(amount)), amount);

        assertEq(manager.lifetimeSpent(sessionId), 0);
        assertEq(token.allowance(address(executor), address(escrow)), 0);
        assertEq(token.balanceOf(address(executor)), amount);
    }

    function test_RootCanSweepAtAnyTimeWithoutRevokingSession() public {
        uint256 amount = 55 ether;
        token.mint(address(executor), amount);
        assertTrue(manager.isSessionActive(sessionId));

        vm.prank(ROOT);
        uint256 swept = executor.sweepToRoot();

        assertEq(swept, amount);
        assertEq(token.balanceOf(ROOT), amount);
        assertEq(token.balanceOf(address(executor)), 0);
        assertTrue(manager.isSessionActive(sessionId));
    }

    function test_DelegateCannotChooseSweepRecipient() public {
        token.mint(address(executor), 5 ether);
        bytes memory maliciousSweep = abi.encodeWithSignature("sweepToRoot(address)", OPERATOR);

        vm.prank(OPERATOR);
        (bool success,) = address(executor).call(maliciousSweep);

        assertFalse(success);
        assertEq(token.balanceOf(address(executor)), 5 ether);
        assertEq(token.balanceOf(OPERATOR), 0);
    }

    function test_OnlyRootCanSweep() public {
        vm.prank(OPERATOR);
        vm.expectRevert(abi.encodeWithSelector(SessionExecutor.UnauthorizedRoot.selector, OPERATOR));
        executor.sweepToRoot();
    }

    function test_FactoryRequiresSessionToBindPredictedExecutor() public {
        bytes32 salt = keccak256("mismatch");
        ATPTypes.DelegationTerms memory terms = _terms(OTHER);
        vm.prank(ROOT);
        bytes32 mismatchedSession = manager.createSession(terms);
        address predicted = factory.predictExecutor(ROOT, OPERATOR, address(token), salt);

        vm.prank(ROOT);
        vm.expectRevert(
            abi.encodeWithSelector(
                SessionExecutorFactory.ExecutorBindingMismatch.selector, predicted, OTHER
            )
        );
        factory.createExecutor(mismatchedSession, OPERATOR, address(token), salt);
    }

    function test_ImplementationCannotBeInitialized() public {
        SessionExecutor implementation = SessionExecutor(factory.implementation());
        vm.expectRevert(SessionExecutor.AlreadyInitialized.selector);
        implementation.initialize(ROOT, OPERATOR, address(core), address(token), sessionId);
    }

    function _terms(address delegate)
        internal
        view
        returns (ATPTypes.DelegationTerms memory terms)
    {
        terms.root = ROOT;
        terms.delegate = delegate;
        terms.configId = CONFIG_ID;
        terms.profileScope = PROFILE_ID;
        terms.settlementToken = address(token);
        terms.counterpartyScope = ROOT_SELLER;
        terms.objectScope = OBJECT_REF;
        terms.resolutionPolicyScope = RESOLUTION_POLICY;
        terms.completionModeMask = uint8(1) << uint8(ATPTypes.CompletionMode.ROOT_ONLY);
        terms.minAcceptanceWindow = 1 hours;
        terms.maxAcceptanceWindow = 7 days;
        terms.minReacceptanceWindow = 1 hours;
        terms.maxReacceptanceWindow = 7 days;
        terms.minExecutionDuration = 1 hours;
        terms.maxExecutionDuration = 30 days;
        terms.minChallengeWindow = 1 hours;
        terms.maxChallengeWindow = 7 days;
        terms.actionMask = ATPConstants.BUY_CREATE_AND_ESCROW;
        terms.lifetime = ATPTypes.DelegationLifetime.NO_EXPIRY;
        terms.periodSeconds = 1 days;
        terms.maxPerAtom = 1_000 ether;
        terms.maxPerPeriod = 5_000 ether;
        terms.lifetimeCap = 100_000 ether;
        terms.maxQuantity = 100;
        terms.maxUnitPrice = 1_000 ether;
    }

    function _intent(uint256 grossValue) internal view returns (ATPTypes.AtomIntent memory intent) {
        intent.profileId = PROFILE_ID;
        intent.rootBuyer = ROOT;
        intent.rootSeller = ROOT_SELLER;
        intent.payer = address(executor);
        intent.refundBeneficiary = ROOT;
        intent.objectRef = OBJECT_REF;
        intent.quantity = 1;
        intent.settlementToken = address(token);
        intent.grossValue = grossValue;
        intent.acceptanceMode = ATPTypes.AcceptanceMode.SELLER;
        intent.completionMode = ATPTypes.CompletionMode.ROOT_ONLY;
        intent.resolutionPolicyHash = RESOLUTION_POLICY;
        intent.configId = CONFIG_ID;
        intent.intentDeadline = uint64(block.timestamp + 1 days);
        intent.intentSalt = 42;
    }

    function _coreCall(ATPTypes.AtomIntent memory intent) internal view returns (bytes memory) {
        return _coreCallWithSessionAndSignature(sessionId, intent, bytes(""));
    }

    function _coreCallWithSession(bytes32 delegatedSession, ATPTypes.AtomIntent memory intent)
        internal
        pure
        returns (bytes memory)
    {
        return _coreCallWithSessionAndSignature(delegatedSession, intent, bytes(""));
    }

    function _coreCallWithSellerSignature(
        ATPTypes.AtomIntent memory intent,
        bytes memory sellerSignature
    ) internal view returns (bytes memory) {
        return _coreCallWithSessionAndSignature(sessionId, intent, sellerSignature);
    }

    function _coreCallWithSessionAndSignature(
        bytes32 delegatedSession,
        ATPTypes.AtomIntent memory intent,
        bytes memory sellerSignature
    ) internal pure returns (bytes memory) {
        ATPTypes.TimePolicy memory timePolicy = ATPTypes.TimePolicy({
            acceptanceWindow: 1 days,
            reacceptanceWindow: 1 days,
            executionDuration: 1 days,
            challengeWindow: 1 days
        });
        ATPTypes.AssetPolicy memory assetPolicy;
        ATPTypes.ResolutionPolicy memory resolutionPolicy = ATPTypes.ResolutionPolicy({
            openingMode: ATPTypes.DisputeOpeningMode.DISABLED,
            authorityProfileHash: bytes32(0),
            arbitrationAgreementHash: bytes32(0),
            negotiationWindow: 0
        });
        return abi.encodeCall(
            IDelegatedAtomCore.createAndEscrowWithSession,
            (
                delegatedSession,
                intent,
                timePolicy,
                assetPolicy,
                resolutionPolicy,
                sellerSignature,
                bytes(""),
                bytes("")
            )
        );
    }
}
