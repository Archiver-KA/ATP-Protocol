import { expect, it } from 'vitest';
import { encodeFunctionResult, decodeFunctionData, keccak256, zeroHash, zeroAddress } from 'viem';
import { abis } from '../src/generated.js';
import { verifyDeployment, readAtom, readView } from '../src/read.js';
import { prepareCall, simulate, waitAndReadback } from '../src/transactions.js';
import { configId } from '../src/hashing.js';
import { readSinSaleFee } from '../src/sin-fees.js';
const a = (n: number) => ('0x' + n.toString(16).padStart(40, '0')) as any;
const modules = {
  AtomCore: { address: a(1), runtimeHash: keccak256('0x6000') },
  ProtocolConfigRegistry: { address: a(2), runtimeHash: keccak256('0x6000') },
};
const config = {
  escrowVault: a(3),
  assetRegistry: a(4),
  feePolicy: a(5),
  settlementEngine: a(6),
  delegationManager: a(7),
  arbitrationCaseManager: a(8),
  authorityProfileHash: ('0x' + '01'.repeat(32)) as any,
  status: 2,
};
const id = configId(97n, a(1), config);
const deployment = { chainId: 97n, configId: id, modules, deploymentBlock: 1n };
const blockHash = ('0x' + 'ab'.repeat(32)) as any;
const locator = { chainId: 97n, atomCore: a(1), atomId: blockHash };
const atomCalls = {
  atomStatus: [2, 0, id, 0],
  receiptData: {
    atomId: locator.atomId,
    configId: id,
    rootBuyer: a(9),
    rootSeller: a(10),
    objectRef: zeroHash,
    assetId: zeroHash,
    quantity: 0n,
    openingMode: 1,
    disputeOpened: false,
    openedBy: zeroAddress,
    route: 0,
    finalizedBy: zeroAddress,
    outcome: 0,
    sellerShareBps: 0,
    decisionHash: zeroHash,
    evidenceHash: zeroHash,
    resolutionId: zeroHash,
    caseNonce: 0n,
    finalizedAt: 0n,
    caseTraceSequence: 0n,
    caseTraceRoot: zeroHash,
    finalized: false,
  },
};
function mock({ chain = 97, reorg = false, broken = false } = {}) {
  const calls: any[] = [];
  const rpc: any = {
    getChainId: async () => chain,
    getBlock: async (args: any) => ({
      number: 10n,
      hash: reorg && args.blockNumber ? zeroHash : blockHash,
      timestamp: 1000n,
    }),
    request: async (arg: any) => {
      calls.push(arg);
      if (broken) throw new Error('provider down');
      if (arg.method === 'eth_getCode') return '0x6000';
      const to = arg.params[0].to;
      const abi = to === a(1) ? abis.AtomCore : abis.ProtocolConfigRegistry;
      const decoded = decodeFunctionData({ abi, data: arg.params[0].data }) as any;
      const result =
        decoded.functionName === 'protocolVersion'
          ? '2.4.0'
          : decoded.functionName === 'configRegistry'
            ? a(2)
            : decoded.functionName === 'getConfig'
              ? config
              : atomCalls[decoded.functionName as keyof typeof atomCalls];
      return encodeFunctionResult({ abi, functionName: decoded.functionName, result } as any);
    },
  };
  return { rpc, calls };
}
it('verifies historical config without replacing it with active config', async () => {
  const { rpc, calls } = mock();
  const verified = await verifyDeployment(rpc, deployment);
  expect(verified.config.status).toBe(2);
  expect(verified.observation.blockHash).toBe(blockHash);
  expect(calls.every((c) => c.params.at(-1).blockHash === blockHash)).toBe(true);
  expect(calls.every((c) => c.method === 'eth_call' || c.method === 'eth_getCode')).toBe(true);
});
it('gates optional SIN fee reads and simulated elections on verified protocol version', async () => {
  const { rpc, calls } = mock();
  const legacy = {
    ...deployment,
    modules: {
      ...modules,
      SettlementEngine: { address: config.settlementEngine, runtimeHash: keccak256('0x6000') },
    },
  };
  expect(await readSinSaleFee(rpc, legacy, locator)).toMatchObject({ status: 'unsupported' });
  await expect(
    readView(rpc, legacy, 'SettlementEngine', 'sinFeeElections', [locator.atomId]),
  ).rejects.toThrow(/2\.5/);
  const call = prepareCall(
    legacy,
    'SettlementEngine',
    'setSinFeeElection',
    [locator.atomId, 1n, 1001n],
    a(10),
  );
  await expect(simulate(rpc, legacy, call)).rejects.toThrow(/2\.5/);
  expect(
    calls
      .filter((request) => request.method === 'eth_call')
      .every((request) => request.params[0].to !== config.settlementEngine),
  ).toBe(true);
});
it('rejects wrong chain, reorg and bad runtime', async () => {
  await expect(verifyDeployment(mock({ chain: 98 }).rpc, deployment)).rejects.toThrow(/chain/i);
  await expect(verifyDeployment(mock({ reorg: true }).rpc, deployment)).rejects.toThrow(
    /block|reorg/i,
  );
  await expect(
    verifyDeployment(mock().rpc, {
      ...deployment,
      modules: { ...modules, AtomCore: { ...modules.AtomCore, runtimeHash: zeroHash } },
    }),
  ).rejects.toThrow(/runtime/i);
});
it('never turns RPC failure or wrong locator into nonexistent Atom', async () => {
  await expect(
    readAtom(mock({ broken: true }).rpc, deployment, {
      chainId: 97n,
      atomCore: a(1),
      atomId: zeroHash,
    }),
  ).rejects.toThrow();
  await expect(
    readAtom(mock().rpc, deployment, { chainId: 97n, atomCore: a(9), atomId: zeroHash }),
  ).rejects.toThrow(/locator|Core/i);
});
it('F01 every public typed view verifies runtime identity first', async () => {
  await expect(
    readView(
      mock().rpc,
      {
        ...deployment,
        modules: { ...modules, AtomCore: { ...modules.AtomCore, runtimeHash: zeroHash } },
      },
      'AtomCore',
      'protocolVersion',
      [],
    ),
  ).rejects.toThrow(/runtime/i);
});
it('F01 simulation uses the same canonical snapshot as deployment verification', async () => {
  const { rpc, calls } = mock();
  rpc.call = async () => {
    throw new Error('Unpinned latest call is forbidden in this test');
  };
  const call = prepareCall(deployment, 'AtomCore', 'cancelPending', [zeroHash], a(5));
  const result = await simulate(rpc, deployment, call);
  expect(result.observation.blockHash).toBe(blockHash);
  const request = calls.find((x) => x.method === 'eth_call' && x.params[0].from === a(5));
  expect(request.params[1]).toEqual({ blockHash, requireCanonical: true });
});
it('F01 receipt timeout keeps typed outcome unknown with the submitted hash', async () => {
  const { rpc } = mock();
  rpc.waitForTransactionReceipt = async () => {
    throw new Error('timeout');
  };
  const call = prepareCall(deployment, 'AtomCore', 'cancelPending', [zeroHash], a(5));
  const submitted: any = { status: 'submitted', hash: zeroHash, call };
  await expect(waitAndReadback(rpc, deployment, submitted)).rejects.toMatchObject({
    code: 'OUTCOME_UNKNOWN',
    details: { hash: zeroHash },
  });
});
