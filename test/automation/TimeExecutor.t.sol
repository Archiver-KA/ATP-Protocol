// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { Test } from "forge-std/Test.sol";
import { Vm } from "forge-std/Vm.sol";

import { TimeExecutor } from "../../src/automation/TimeExecutor.sol";
import { IArbitrationCaseManager } from "../../src/interfaces/IArbitrationCaseManager.sol";
import { IAtomCore } from "../../src/interfaces/IAtomCore.sol";
import { ATPTypes } from "../../src/types/ATPTypes.sol";

contract TimeExecutorCoreMock is IAtomCore {
    error TimeoutRejected(bytes32 atomId);

    mapping(bytes32 atomId => bool shouldFail) public failures;
    mapping(bytes32 atomId => bool shouldRemainNonterminal) public nonterminal;
    mapping(bytes32 atomId => uint256 count) public executions;
    mapping(bytes32 atomId => address caller) public lastCaller;

    function setFailure(bytes32 atomId, bool shouldFail) external {
        failures[atomId] = shouldFail;
    }

    function setNonterminal(bytes32 atomId, bool shouldRemainNonterminal) external {
        nonterminal[atomId] = shouldRemainNonterminal;
    }

    function executeTimeout(bytes32 atomId) external returns (bool finalized) {
        if (failures[atomId]) revert TimeoutRejected(atomId);
        ++executions[atomId];
        lastCaller[atomId] = msg.sender;
        return !nonterminal[atomId];
    }

    function finalizeDisputeByConsensus(
        bytes32,
        IArbitrationCaseManager.ConsensusRoute,
        ATPTypes.SettlementDecision calldata,
        bytes32,
        bytes32,
        uint64,
        IArbitrationCaseManager.SignerSignature calldata,
        IArbitrationCaseManager.SignerSignature calldata
    ) external { }

    function finalizeDisputeByAward(
        bytes32,
        ATPTypes.SettlementDecision calldata,
        bytes32,
        bytes32,
        uint64,
        bytes calldata
    ) external { }

    function isValidResolutionDecision(bytes32, ATPTypes.SettlementDecision calldata)
        external
        pure
        returns (bool)
    {
        return false;
    }

    function hashSettlementDecision(ATPTypes.SettlementDecision calldata)
        external
        pure
        returns (bytes32)
    {
        return bytes32(0);
    }

    function receiptData(bytes32) external pure returns (ReceiptData memory) {
        return ReceiptData({
            atomId: bytes32(0),
            configId: bytes32(0),
            rootBuyer: address(0),
            rootSeller: address(0),
            objectRef: bytes32(0),
            assetId: bytes32(0),
            quantity: 0,
            openingMode: ATPTypes.DisputeOpeningMode.DISABLED,
            disputeOpened: false,
            openedBy: address(0),
            route: FinalizationRoute.NONE,
            finalizedBy: address(0),
            outcome: ATPTypes.TerminalOutcome.NONE,
            sellerShareBps: 0,
            decisionHash: bytes32(0),
            evidenceHash: bytes32(0),
            resolutionId: bytes32(0),
            caseNonce: 0,
            finalizedAt: 0,
            caseTraceSequence: 0,
            caseTraceRoot: bytes32(0),
            finalized: false
        });
    }
}

contract TimeExecutorTest is Test {
    TimeExecutorCoreMock internal core;
    TimeExecutor internal executor;

    address internal constant KEEPER = address(0xB07);
    bytes32 internal constant GOOD_1 = keccak256("good-1");
    bytes32 internal constant BAD_1 = keccak256("bad-1");
    bytes32 internal constant GOOD_2 = keccak256("good-2");
    bytes32 internal constant BAD_2 = keccak256("bad-2");

    function setUp() public {
        core = new TimeExecutorCoreMock();
        executor = new TimeExecutor(address(core));
    }

    function testProtocolVersionAndCoreBinding() public view {
        assertEq(executor.protocolVersion(), "2.4.0");
        assertEq(address(executor.atomCore()), address(core));
    }

    function testAnyCallerCanExecuteOneTimeout() public {
        vm.prank(KEEPER);
        bool finalized = executor.execute(GOOD_1);

        assertEq(core.executions(GOOD_1), 1);
        // Core-facing attribution is the immediate adapter. The external keeper remains
        // attributable through TimeExecutor.TimeoutExecutionResult.
        assertEq(core.lastCaller(GOOD_1), address(executor));
        assertTrue(finalized);
    }

    function testSingleExecutionBubblesCoreFailure() public {
        core.setFailure(BAD_1, true);

        vm.prank(KEEPER);
        vm.expectRevert(
            abi.encodeWithSelector(TimeExecutorCoreMock.TimeoutRejected.selector, BAD_1)
        );
        executor.execute(BAD_1);
    }

    function testBatchIsolatesFailuresAndEmitsOneResultPerItem() public {
        core.setFailure(BAD_1, true);
        core.setFailure(BAD_2, true);
        bytes32[] memory atomIds = new bytes32[](4);
        atomIds[0] = BAD_1;
        atomIds[1] = GOOD_1;
        atomIds[2] = BAD_2;
        atomIds[3] = GOOD_2;

        vm.recordLogs();
        vm.prank(KEEPER);
        (bool[] memory successes, bool[] memory finalizeds) = executor.executeBatch(atomIds);
        Vm.Log[] memory logs = vm.getRecordedLogs();

        assertEq(successes.length, 4);
        assertFalse(successes[0]);
        assertTrue(successes[1]);
        assertFalse(successes[2]);
        assertTrue(successes[3]);
        assertEq(core.executions(GOOD_1), 1);
        assertEq(core.executions(GOOD_2), 1);
        assertEq(core.executions(BAD_1), 0);
        assertEq(core.executions(BAD_2), 0);
        assertEq(logs.length, 4);

        bytes32 eventSignature =
            keccak256("TimeoutExecutionResult(bytes32,address,bool,bool,bytes)");
        for (uint256 i; i < logs.length; ++i) {
            assertEq(logs[i].topics[0], eventSignature);
            assertEq(logs[i].topics[1], atomIds[i]);
            assertEq(address(uint160(uint256(logs[i].topics[2]))), KEEPER);
            (bool emittedSuccess, bool finalized,) = abi.decode(logs[i].data, (bool, bool, bytes));
            assertEq(emittedSuccess, successes[i]);
            assertEq(finalized, finalizeds[i]);
            assertEq(finalizeds[i], successes[i]);
        }
    }

    function testEmptyBatchIsValidNoOp() public {
        bytes32[] memory atomIds = new bytes32[](0);
        (bool[] memory successes, bool[] memory finalizeds) = executor.executeBatch(atomIds);
        assertEq(successes.length, 0);
        assertEq(finalizeds.length, 0);
    }

    function testBatchSeparatesSuccessfulAdvanceFromFinalization() public {
        core.setNonterminal(GOOD_1, true);
        bytes32[] memory atomIds = new bytes32[](1);
        atomIds[0] = GOOD_1;

        (bool[] memory successes, bool[] memory finalizeds) = executor.executeBatch(atomIds);

        assertTrue(successes[0]);
        assertFalse(finalizeds[0]);
        assertEq(core.executions(GOOD_1), 1);
    }

    function testConstructorRejectsZeroCore() public {
        vm.expectRevert(TimeExecutor.ZeroAddress.selector);
        new TimeExecutor(address(0));

        vm.expectRevert(TimeExecutor.ZeroAddress.selector);
        new TimeExecutor(address(0xBEEF));
    }
}
