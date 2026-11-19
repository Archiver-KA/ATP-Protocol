import { keccak256, zeroAddress, zeroHash } from 'viem';
import type {
  Address,
  ContractFunctionArgs,
  ContractFunctionReturnType,
  Hex,
  PublicClient,
} from 'viem';
import { abis } from './generated.js';
import { atomKey } from './hashing.js';
import { address, equalAddress, hex, requireCondition, uint } from './validation.js';
import { binding, callAt, confirmObservation, readAtom } from './read.js';
import type { AtomLocator, Deployment } from './read.js';
import { prepareCall } from './transactions.js';

export type JsonValue =
  null | boolean | number | string | readonly JsonValue[] | { readonly [key: string]: JsonValue };
function validString(value: string) {
  for (let i = 0; i < value.length; i++) {
    const n = value.charCodeAt(i);
    if (n >= 0xd800 && n <= 0xdbff) {
      const next = value.charCodeAt(++i);
      requireCondition(next >= 0xdc00 && next <= 0xdfff, 'Unpaired Unicode surrogate');
    } else requireCondition(n < 0xdc00 || n > 0xdfff, 'Unpaired Unicode surrogate');
  }
}
function codepointOrder(a: string, b: string) {
  const aa = Array.from(a, (c) => c.codePointAt(0)!),
    bb = Array.from(b, (c) => c.codePointAt(0)!);
  for (let i = 0; i < Math.min(aa.length, bb.length); i++)
    if (aa[i] !== bb[i]) return aa[i]! - bb[i]!;
  return aa.length - bb.length;
}
export function canonicalMetadataBytes(document: JsonValue): Uint8Array {
  const active = new Set<unknown>();
  function serialize(value: unknown, depth = 0): string {
    requireCondition(depth <= 100, 'Metadata nesting too deep');
    if (value === null || typeof value === 'boolean') return JSON.stringify(value);
    if (typeof value === 'string') {
      validString(value);
      return JSON.stringify(value);
    }
    if (typeof value === 'number') {
      requireCondition(
        Number.isSafeInteger(value) && !Object.is(value, -0),
        'Use safe JSON integers or decimal strings',
      );
      return String(value);
    }
    requireCondition(typeof value === 'object' && value !== null, 'Unsupported JSON value');
    requireCondition(!active.has(value), 'Cyclic metadata');
    active.add(value);
    let result: string;
    if (Array.isArray(value)) {
      requireCondition(
        value.every((_, i) => Object.hasOwn(value, i)) &&
          Object.keys(value).length === value.length,
        'Sparse arrays unsupported',
      );
      result = '[' + Array.from(value, (x) => serialize(x, depth + 1)).join(',') + ']';
    } else {
      requireCondition(
        Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null,
        'Expected plain JSON object',
      );
      const entries = Object.keys(value)
        .sort(codepointOrder)
        .map((key) => {
          validString(key);
          return (
            JSON.stringify(key) +
            ':' +
            serialize((value as Record<string, unknown>)[key], depth + 1)
          );
        });
      result = '{' + entries.join(',') + '}';
    }
    active.delete(value);
    return result;
  }
  return new TextEncoder().encode(serialize(document) + '\n');
}
export function metadataDigest(bytes: Uint8Array): Hex {
  return keccak256(bytes);
}
export function verifyMetadataBytes(bytes: Uint8Array, expected: Hex): true {
  hex(expected, 32);
  requireCondition(metadataDigest(bytes) === expected, 'Metadata bytes do not match commitment');
  return true;
}
export type MetadataInput = ContractFunctionArgs<
  typeof abis.ATPMetadataRegistry,
  'nonpayable',
  'publish'
>[2];
export function validateMetadataInput(key: Hex, input: MetadataInput): MetadataInput {
  hex(key, 32);
  hex(input.contentDigest, 32);
  uint(input.schemaVersion, 32);
  requireCondition(
    input.contentDigest !== zeroHash && input.schemaVersion > 0,
    'Content digest/schema must be nonzero',
  );
  validString(input.metadataURI);
  const length = new TextEncoder().encode(input.metadataURI).length;
  requireCondition(length > 0 && length <= 2048, 'Invalid URI byte length');
  requireCondition(input.parentAtomKeys.length <= 16, 'Too many parents');
  const parents = new Set<string>();
  for (const parent of input.parentAtomKeys) {
    hex(parent, 32);
    const normalized = parent.toLowerCase();
    requireCondition(
      parent !== zeroHash && normalized !== key.toLowerCase() && !parents.has(normalized),
      'Invalid or duplicate parent',
    );
    parents.add(normalized);
  }
  const rwa = input.rwaBinding;
  address(rwa.tokenContract);
  uint(rwa.chainId);
  uint(rwa.tokenId);
  hex(rwa.lotRef, 32);
  requireCondition(
    equalAddress(rwa.tokenContract, zeroAddress)
      ? rwa.chainId === 0n && rwa.tokenId === 0n && rwa.lotRef === zeroHash
      : rwa.chainId !== 0n,
    'Invalid RWA binding',
  );
  return input;
}
export async function prepareMetadataPublish(
  client: PublicClient,
  deployment: Deployment,
  locator: AtomLocator,
  publisher: Address,
  expectedPreviousRevision: bigint,
  input: MetadataInput,
) {
  const atom = await readAtom(client, deployment, locator, { blockTag: 'latest' });
  requireCondition(atom.receipt.finalized, 'Atom not finalized');
  requireCondition(
    equalAddress(publisher, atom.receipt.rootBuyer) ||
      equalAddress(publisher, atom.receipt.rootSeller),
    'Only root publisher allowed',
  );
  const key = atomKey(locator.chainId, locator.atomCore, locator.atomId);
  validateMetadataInput(key, input);
  uint(expectedPreviousRevision, 64);
  const previous = await callAt(
    client,
    binding(deployment, 'ATPMetadataRegistry').address,
    abis.ATPMetadataRegistry,
    'latestRevision',
    [key, publisher],
    atom.observation,
  );
  requireCondition(previous === expectedPreviousRevision, 'Metadata revision conflict');
  await confirmObservation(client, atom.observation);
  return prepareCall(
    deployment,
    'ATPMetadataRegistry',
    'publish',
    [locator.atomId, expectedPreviousRevision, input],
    publisher,
  );
}
export async function prepareReceiptClaim(
  client: PublicClient,
  deployment: Deployment,
  locator: AtomLocator,
  payer: Address,
) {
  const atom = await readAtom(client, deployment, locator, { blockTag: 'latest' });
  requireCondition(atom.receipt.finalized, 'Atom not finalized');
  const claimed = await callAt(
    client,
    binding(deployment, 'ATPReceipt').address,
    abis.ATPReceipt,
    'isClaimed',
    [locator.atomId],
    atom.observation,
  );
  await confirmObservation(client, atom.observation);
  return claimed
    ? { status: 'already-claimed' as const, tokenId: BigInt(locator.atomId) }
    : {
        status: 'prepared' as const,
        call: prepareCall(deployment, 'ATPReceipt', 'claim', [locator.atomId], payer),
        owner: atom.receipt.rootBuyer,
      };
}
export async function prepareFeeClaim(
  client: PublicClient,
  deployment: Deployment,
  locator: AtomLocator,
  kind: number,
  payer: Address,
) {
  requireCondition(kind >= 0 && kind <= 2 && Number.isInteger(kind), 'Invalid fee kind');
  const atom = await readAtom(client, deployment, locator, { blockTag: 'latest' });
  requireCondition(atom.receipt.finalized, 'Atom not finalized');
  const claim = (await callAt(
    client,
    binding(deployment, 'EscrowVault').address,
    abis.EscrowVault,
    'feeClaimOf',
    [locator.atomId, kind],
    atom.observation,
  )) as ContractFunctionReturnType<typeof abis.EscrowVault, 'view', 'feeClaimOf'>;
  requireCondition(claim.amount > 0n && !claim.claimed, 'Fee claim absent or already paid');
  requireCondition(claim.configId === atom.configId, 'Fee claim is bound to a different config');
  await confirmObservation(client, atom.observation);
  return {
    call: prepareCall(deployment, 'EscrowVault', 'claimFee', [locator.atomId, kind], payer),
    claim,
    classification: 'unpaid-obligation' as const,
  };
}
