import { expect, it } from 'vitest';
import { getAddress } from 'viem';
import { addressFromWord } from '../src/abi-words.js';

const pad = (body: string) => ('0x' + body) as `0x${string}`;
const publisher = 'cafe00000000000000000000000000000000beef';

it('C9 an unset rate publisher (the zero word) reads as no publisher', () => {
  expect(addressFromWord(pad('0'.repeat(64)))).toBeUndefined();
});

it('C9 a canonical address word reads as that checksummed address', () => {
  expect(addressFromWord(pad('0'.repeat(24) + publisher))).toBe(getAddress('0x' + publisher));
  expect(addressFromWord(pad('0'.repeat(24) + publisher.toUpperCase()))).toBe(
    getAddress('0x' + publisher),
  );
});

it('C9 a word with nonzero high bytes or a wrong length is rejected, not truncated', () => {
  expect(addressFromWord(pad('ff' + '0'.repeat(22) + publisher))).toBeUndefined();
  expect(addressFromWord(pad('0'.repeat(23) + '1' + publisher))).toBeUndefined();
  expect(addressFromWord(pad('0'.repeat(24) + publisher + '00'))).toBeUndefined();
  expect(addressFromWord(pad('0'.repeat(22) + publisher))).toBeUndefined();
  expect(addressFromWord(pad('0'.repeat(24) + 'g' + publisher.slice(1)))).toBeUndefined();
  expect(addressFromWord(undefined)).toBeUndefined();
});
