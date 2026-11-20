import { AtpError } from './errors.js';

/**
 * True when a read failed because the contract reverted, with or without decodable revert data,
 * rather than because the provider failed. Internal: not exported from the package entry point.
 */
export function isContractRevert(error: unknown): boolean {
  if (!(error instanceof AtpError)) return false;
  if (error.code === 'PROTOCOL_REVERT') return true;
  let cause = error.cause;
  for (let depth = 0; depth < 12 && cause instanceof Error; depth++, cause = cause.cause) {
    if (('code' in cause && cause.code === 3) || /\bexecution reverted\b/i.test(cause.message))
      return true;
  }
  return false;
}
