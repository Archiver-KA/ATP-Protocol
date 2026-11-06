import { expect, it } from 'vitest';
import { encodeErrorResult } from 'viem';
import { abis } from '../src/generated.js';
import { asAtpError, decodeProtocolError } from '../src/errors.js';
it('decodes protocol custom errors without collapsing provider and wallet failures', () => {
  const data = encodeErrorResult({
    abi: abis.AtomCore,
    errorName: 'AtomNotFound',
    args: ['0x' + '01'.repeat(32)] as any,
  });
  expect(decodeProtocolError(data)?.errorName).toBe('AtomNotFound');
  expect(asAtpError({ cause: { data } })).toMatchObject({
    code: 'PROTOCOL_REVERT',
    details: { errorName: 'AtomNotFound' },
  });
  expect(asAtpError({ cause: { code: 4001 } }).code).toBe('USER_REJECTED');
  expect(asAtpError(new Error('provider down')).code).toBe('RPC_ERROR');
});
