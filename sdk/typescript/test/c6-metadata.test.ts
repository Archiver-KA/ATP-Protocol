import { expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { keccak256, zeroAddress, zeroHash } from 'viem';
import {
  canonicalMetadataBytes,
  metadataDigest,
  verifyMetadataBytes,
  validateMetadataInput,
} from '../src/metadata.js';
import { atomKey } from '../src/hashing.js';

it('matches the actual Python canonical serializer for Unicode codepoint and numeric key ordering', () => {
  const value = {
    '2': 2,
    '10': 10,
    '\uE000': 'BMP',
    '\u{1F600}': 'astral',
    text: 'Việt Nam\n',
    parts: [true, null, 9007199254740991],
  };
  const expected = execFileSync(
    'python3',
    [
      '-c',
      'import json,sys; value=json.loads(sys.stdin.read()); sys.stdout.buffer.write((json.dumps(value,ensure_ascii=False,sort_keys=True,separators=(",",":"),allow_nan=False)+"\\n").encode("utf-8"))',
    ],
    { input: JSON.stringify(value) },
  );
  expect(canonicalMetadataBytes(value)).toEqual(new Uint8Array(expected));
});
const a = '0x0000000000000000000000000000000000000001' as const;
it('matches Python sort_keys UTF-8 and exact trailing LF, even for numeric keys', () => {
  const doc = { '2': 'hai', '10': 'mười', z: 'Việt Nam', a: [true, null, '\n'] };
  const expected = new TextEncoder().encode(
    '{"10":"mười","2":"hai","a":[true,null,"\\n"],"z":"Việt Nam"}\n',
  );
  expect(canonicalMetadataBytes(doc)).toEqual(expected);
  expect(metadataDigest(expected)).toBe(keccak256(expected));
  expect(verifyMetadataBytes(expected, keccak256(expected))).toBe(true);
  expect(() => verifyMetadataBytes(expected.slice(0, -1), keccak256(expected))).toThrow();
});
it('rejects ambiguous or unsafe JSON values', () => {
  for (const x of [NaN, Infinity, 1.5, 9007199254740992, undefined, 1n, new Date(), '\ud800']) {
    expect(() => canonicalMetadataBytes({ x })).toThrow();
  }
});
it('validates bytes/parent/RWA bounds without treating assertions as ATP authority', () => {
  const key = atomKey(97n, a, zeroHash);
  const input: any = {
    metadataURI: 'ipfs://example',
    contentDigest: keccak256('0x12'),
    schemaVersion: 1,
    rwaBinding: { chainId: 0n, tokenContract: zeroAddress, tokenId: 0n, lotRef: zeroHash },
    parentAtomKeys: [],
  };
  expect(validateMetadataInput(key, input)).toEqual(input);
  expect(() => validateMetadataInput(key, { ...input, parentAtomKeys: [key] })).toThrow();
  expect(() => validateMetadataInput(key, { ...input, metadataURI: 'x'.repeat(2049) })).toThrow();
  expect(() =>
    validateMetadataInput(key, { ...input, rwaBinding: { ...input.rwaBinding, tokenId: 1n } }),
  ).toThrow();
});
