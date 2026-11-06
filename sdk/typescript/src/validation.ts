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
