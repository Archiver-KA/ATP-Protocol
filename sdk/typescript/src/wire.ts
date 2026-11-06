import { schemas } from './generated.js';
import type { StructModels } from './model.js';
import { hashStruct } from './hashing.js';
import { requireCondition } from './validation.js';
import { canonicalMetadataBytes } from './metadata.js';
import type { JsonValue } from './metadata.js';
export function stringifyWire(value: unknown): string {
  const active = new Set<object>();
  function normalize(item: unknown): unknown {
    if (typeof item === 'bigint') return item.toString(10);
    if (item && typeof item === 'object') {
      requireCondition(!active.has(item), 'Cyclic wire value');
      active.add(item);
      let result: unknown;
      if (Array.isArray(item)) result = item.map(normalize);
      else {
        requireCondition(
          Object.getPrototypeOf(item) === Object.prototype || Object.getPrototypeOf(item) === null,
          'Expected plain wire object',
        );
        result = Object.fromEntries(
          Object.entries(item).map(([key, value]) => [key, normalize(value)]),
        );
      }
      active.delete(item);
      return result;
    }
    return item;
  }
  const bytes = canonicalMetadataBytes(normalize(value) as JsonValue);
  return new TextDecoder().decode(bytes.subarray(0, -1));
}
export function structFromWire<N extends keyof StructModels>(
  name: N,
  value: unknown,
): StructModels[N] {
  requireCondition(typeof value === 'object' && value !== null, 'Expected wire struct');
  const input = value as Record<string, unknown>,
    result: Record<string, unknown> = {};
  for (const field of schemas[name]) {
    const item = input[field.name];
    if (field.type.startsWith('uint') && Number(field.type.slice(4)) > 48) {
      requireCondition(
        typeof item === 'string' && /^(0|[1-9][0-9]*)$/.test(item),
        'Expected canonical decimal integer string',
      );
      result[field.name] = BigInt(item);
    } else result[field.name] = item;
  }
  const typed = result as StructModels[N];
  hashStruct(name, typed);
  return typed;
}
