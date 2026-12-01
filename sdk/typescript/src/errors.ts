import { decodeErrorResult } from 'viem';
import type { Hex } from 'viem';
import { abis } from './generated.js';
export type AtpErrorCode =
  | 'INVALID_INPUT'
  | 'CHAIN_MISMATCH'
  | 'DEPLOYMENT_MISMATCH'
  | 'REORG'
  | 'STALE_BLOCK'
  | 'RPC_ERROR'
  | 'PROTOCOL_REVERT'
  | 'USER_REJECTED'
  | 'OUTCOME_UNKNOWN'
  /** An approval would replace the Seller's shared SIN allowance; use prepare.sinFeeApproval. */
  | 'UNSAFE_APPROVAL'
  /** The SIN allowance changed after this approval was prepared. Prepare it again, then retry. */
  | 'ALLOWANCE_CHANGED';
export class AtpError extends Error {
  constructor(
    public readonly code: AtpErrorCode,
    message: string,
    options?: ErrorOptions,
    public readonly details?: unknown,
  ) {
    super(message, options);
    this.name = 'AtpError';
  }
}
export function decodeProtocolError(data: Hex) {
  for (const [module, abi] of Object.entries(abis)) {
    try {
      return { module, ...decodeErrorResult({ abi, data }) };
    } catch {
      /* selector may belong to another module */
    }
  }
  return undefined;
}
export function asAtpError(error: unknown): AtpError {
  if (error instanceof AtpError) return error;
  let current: unknown = error;
  for (let n = 0; n < 12 && current && typeof current === 'object'; n++) {
    const e = current as Record<string, unknown>;
    if (e.code === 4001)
      return new AtpError('USER_REJECTED', 'Wallet request rejected', { cause: error });
    if (typeof e.data === 'string' && e.data.startsWith('0x')) {
      const decoded = decodeProtocolError(e.data as Hex);
      if (decoded)
        return new AtpError('PROTOCOL_REVERT', decoded.errorName, { cause: error }, decoded);
    }
    current = e.cause;
  }
  return new AtpError('RPC_ERROR', error instanceof Error ? error.message : 'RPC failed', {
    cause: error,
  });
}
