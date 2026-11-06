import { expect, it } from 'vitest';
import { zeroHash } from 'viem';
import { delegationFields } from '../src/generated.js';
import { prepareCall } from '../src/transactions.js';
import { validateDelegation } from '../src/delegation.js';
const a = (n: number) => ('0x' + n.toString(16).padStart(40, '0')) as any;
const terms: any = Object.fromEntries(
  delegationFields.map((f) => [
    f.name,
    f.type === 'address'
      ? a(1)
      : f.type === 'bytes32'
        ? zeroHash
        : Number(f.type.slice(4)) > 48
          ? 0n
          : 0,
  ]),
);
Object.assign(terms, {
  root: a(1),
  delegate: a(2),
  settlementToken: a(3),
  configId: '0x' + '01'.repeat(32),
  resolutionPolicyScope: '0x' + '02'.repeat(32),
  completionModeMask: 7,
  minAcceptanceWindow: 1n,
  maxAcceptanceWindow: 20n,
  minReacceptanceWindow: 1n,
  maxReacceptanceWindow: 20n,
  minExecutionDuration: 0n,
  maxExecutionDuration: 20n,
  minChallengeWindow: 1n,
  maxChallengeWindow: 20n,
  actionMask: 1n,
  maxPerAtom: 100n,
});
it('accepts bounded one-shot and zero execution window', () => {
  expect(validateDelegation(terms, 100n)).toEqual(terms);
});
it('rejects absent resolution scope, forbidden dispute mask, unsafe seller and no-expiry', () => {
  expect(() => validateDelegation({ ...terms, resolutionPolicyScope: zeroHash }, 100n)).toThrow();
  expect(() => validateDelegation({ ...terms, actionMask: 32n }, 100n)).toThrow();
  expect(() => validateDelegation({ ...terms, actionMask: 2n, minGrossValue: 0n }, 100n)).toThrow();
  expect(() => validateDelegation({ ...terms, lifetime: 2 }, 100n)).toThrow();
});
it('prepares root session actions, while executor stays selector-limited', () => {
  const d: any = {
    chainId: 97n,
    configId: terms.configId,
    modules: { DelegationManager: { address: a(4), runtimeHash: zeroHash } },
  };
  expect(prepareCall(d, 'DelegationManager', 'revokeAll', [], a(1)).to).toBe(a(4));
  expect(() => prepareCall(d, 'SessionExecutor', 'confirmCompletion', [zeroHash], a(2))).toThrow(
    /allowed/,
  );
});
