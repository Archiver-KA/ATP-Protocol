import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import * as enums from '../src/constants.js';
const expected = JSON.parse(readFileSync('reference/normative-enums.json', 'utf8'));
it.each(Object.entries(expected))(
  'F02 normative enum %s has every exact ordinal',
  (name, fields: any) => {
    const actual = (enums as any)[name];
    expect(actual).toBeDefined();
    fields.forEach((field: string, index: number) => expect(actual[field]).toBe(index));
  },
);
