import { expect, it } from 'vitest';
import { decodeFunctionData, encodeAbiParameters, encodeEventTopics, zeroHash } from 'viem';
import { abis } from '../src/generated.js';
import { prepareCall, approvalCall, timeoutResults } from '../src/transactions.js';
const a = (n: number) => ('0x' + n.toString(16).padStart(40, '0')) as any;
const deployment: any = {
  chainId: 97n,
  configId: zeroHash,
  deploymentBlock: 1n,
  modules: {
    AtomCore: { address: a(1), runtimeHash: zeroHash },
    ProtocolConfigRegistry: { address: a(2), runtimeHash: zeroHash },
    EscrowVault: { address: a(3), runtimeHash: zeroHash },
    TimeExecutor: { address: a(4), runtimeHash: zeroHash },
  },
};
it('prepares exact caller/calldata without signing or sending', () => {
  const call = prepareCall(deployment, 'AtomCore', 'cancelPending', [zeroHash], a(5));
  expect(call.to).toBe(a(1));
  expect(call.account).toBe(a(5));
  expect(call.value).toBe(0n);
  expect(decodeFunctionData({ abi: abis.AtomCore, data: call.data })).toEqual({
    functionName: 'cancelPending',
    args: [zeroHash],
  });
  expect(Object.isFrozen(call)).toBe(true);
});
it('blocks internal and administrative entrypoints', () => {
  expect(() => prepareCall(deployment, 'EscrowVault', 'settle', [], a(5))).toThrow(
    /public|allowed/i,
  );
  expect(() => prepareCall(deployment, 'AtomCore', 'unpauseCreation', [], a(5))).toThrow(
    /public|allowed/i,
  );
});
it('approves only the exact config-bound Vault and exact amount', () => {
  const call = approvalCall(deployment, a(9), a(3), 123n, a(5));
  expect(decodeFunctionData({ abi: abis.SIN, data: call.data })).toEqual({
    functionName: 'approve',
    args: [a(3), 123n],
  });
  expect(() => approvalCall(deployment, a(9), a(1), 123n, a(5))).toThrow(/Vault|spender/);
});
it('reports batch items separately, including successful nonterminal progress', () => {
  const topics = encodeEventTopics({
    abi: abis.TimeExecutor,
    eventName: 'TimeoutExecutionResult',
    args: { atomId: zeroHash, caller: a(5) },
  });
  const data = encodeAbiParameters(
    [{ type: 'bool' }, { type: 'bool' }, { type: 'bytes' }],
    [true, false, '0x'],
  );
  const log: any = { address: a(4), topics, data, logIndex: 1, removed: false };
  expect(timeoutResults(deployment, [log])).toEqual([
    {
      atomId: zeroHash,
      caller: a(5),
      success: true,
      finalized: false,
      revertData: '0x',
      logIndex: 1,
    },
  ]);
  expect(timeoutResults(deployment, [{ ...log, address: a(9) }])).toEqual([]);
});
