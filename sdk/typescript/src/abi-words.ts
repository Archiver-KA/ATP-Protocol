import { getAddress, zeroAddress } from 'viem';
import type { Address, Hex } from 'viem';

/**
 * Decodes one ABI word that holds an address. A word whose upper 12 bytes are not zero is not a
 * canonical address and decodes to `undefined`, as does the zero address, which an unset
 * mapping entry returns. Internal: not exported from the package entry point.
 */
export function addressFromWord(word: Hex | undefined): Address | undefined {
  if (word === undefined || !/^0x0{24}[0-9a-fA-F]{40}$/.test(word)) return undefined;
  const value = getAddress('0x' + word.slice(26));
  return value === zeroAddress ? undefined : value;
}
