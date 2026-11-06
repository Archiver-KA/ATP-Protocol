import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import * as enums from '../src/constants.js';
import { stringifyWire, structFromWire } from '../src/wire.js';
const expected = JSON.parse(readFileSync('reference/normative-enums.json', 'utf8'));
it.each(Object.entries(expected))(
  'F02 normative enum %s has every exact ordinal',
  (name, fields: any) => {
    const actual = (enums as any)[name];
    expect(actual).toBeDefined();
    fields.forEach((field: string, index: number) => expect(actual[field]).toBe(index));
  },
);
it('F02 wire codec preserves bigint exactly and rejects unsafe JSON coercion', () => {
  const value = {
    acceptanceWindow: 1n,
    reacceptanceWindow: 2n,
    executionDuration: 0n,
    challengeWindow: (1n << 64n) - 1n,
  };
  expect(structFromWire('TimePolicy', JSON.parse(stringifyWire(value)))).toEqual(value);
  for (const item of [NaN, Infinity, 1.5, 9007199254740992, undefined, () => 0]) {
    expect(() => stringifyWire({ item })).toThrow();
  }
});
