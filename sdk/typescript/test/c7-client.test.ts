import { expect, it } from 'vitest';
import { createAtpClient } from '../src/client.js';
import { zeroHash } from 'viem';
it('binds explicit read/prepare/simulate/write without invoking a provider at import or construction', () => {
  let calls = 0;
  const publicClient: any = {
    request: () => {
      calls++;
      throw new Error('no network');
    },
  };
  const deployment: any = {
    chainId: 97n,
    configId: zeroHash,
    modules: {
      AtomCore: { address: '0x0000000000000000000000000000000000000001', runtimeHash: zeroHash },
    },
  };
  const client = createAtpClient({ publicClient, deployment });
  expect(calls).toBe(0);
  const prepared = client.prepare.call(
    'AtomCore',
    'cancelPending',
    [zeroHash],
    '0x0000000000000000000000000000000000000002',
  );
  expect(prepared.account).toBe('0x0000000000000000000000000000000000000002');
  expect(calls).toBe(0);
  expect(typeof client.read.atom).toBe('function');
  expect(typeof client.simulate).toBe('function');
  expect(typeof client.write).toBe('function');
});
