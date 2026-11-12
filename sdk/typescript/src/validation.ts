import { isAddress, zeroAddress } from 'viem';
import type { Address, Hex } from 'viem';

export function uint(value: unknown, bits = 256): bigint {
  if (
    bits > 48
      ? typeof value !== 'bigint'
      : typeof value !== 'number' || !Number.isSafeInteger(value)
  ) {
    throw new TypeError('Expected ' + (bits > 48 ? 'bigint' : 'safe integer') + ' uint' + bits);
  }
  const n = BigInt(value as number | bigint);
  if (n < 0n || n >= 1n << BigInt(bits)) throw new RangeError('uint' + bits + ' overflow');
  return n;
}
export function address(value: unknown, nonzero = false): asserts value is Address {
  if (
    typeof value !== 'string' ||
    !isAddress(value, { strict: false }) ||
    (nonzero && value.toLowerCase() === zeroAddress)
  )
    throw new TypeError('Invalid address');
}
export function hex(value: unknown, bytes?: number): asserts value is Hex {
  if (
    typeof value !== 'string' ||
    !/^0x(?:[a-fA-F0-9]{2})*$/.test(value) ||
    (bytes !== undefined && value.length !== 2 + bytes * 2)
  )
    throw new TypeError('Invalid hex bytes');
}
export function equalAddress(a: Address, b: Address): boolean {
  return a.toLowerCase() === b.toLowerCase();
}
export function requireCondition(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
/** EIP-7702 delegation designator prefix (`0xef0100` + 20-byte delegate address). */
export const EIP7702_DESIGNATOR_PREFIX = '0xef0100';
/** True when deployed code is an EIP-7702 delegation designator, i.e. a delegated EOA. */
export function isDelegationDesignator(code: Hex): boolean {
  hex(code);
  return code.length >= 2 + 3 * 2 && code.toLowerCase().startsWith(EIP7702_DESIGNATOR_PREFIX);
}
/**
 * Mirrors the ATP `_isValidAuthority` admission rule (commit ba2491a, BH-03): an authority
 * endpoint must have nonzero runtime code whose first three bytes are not `0xef0100`.
 */
export function isContractAuthorityCode(code: Hex): boolean {
  hex(code);
  return code.length > 2 && !isDelegationDesignator(code);
}
