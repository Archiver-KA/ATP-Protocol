import { describe, expect, it } from 'vitest';
import { hashTypedData, encodeAbiParameters, keccak256, stringToHex, zeroHash } from 'viem';
import {
  atomId,
  atomKey,
  hashStruct,
  typedData,
  intentDigest,
  hashTerms,
  sessionId,
  encodeAwardProof,
  decodeAwardProof,
} from '../src/hashing.js';
import { quoteSettlement, quoteSinSaleFee } from '../src/fees.js';

const A = '0x0000000000000000000000000000000000000001' as const;
const B = '0x0000000000000000000000000000000000000002' as const;
const time = {
  acceptanceWindow: 3n,
  reacceptanceWindow: 4n,
  executionDuration: 0n,
  challengeWindow: 7n,
};
const fee = {
  feeClass: 1,
  totalFeeBps: 150,
  companyTreasury: A,
  ecosystemTreasury: B,
  disputeFeeBps: 1500,
  selfSettlementFeeBps: 500,
  disputeFeeTreasury: A,
};

it('floors the stable fee basis, rounds the SIN conversion up, and bounds its uint256 result', () => {
  expect(quoteSinSaleFee(10001n, 7n, 4n)).toEqual({
    stableBasis: 150n,
    amount: 263n,
    companyFee: 131n,
    ecosystemFee: 132n,
  });
  expect(quoteSinSaleFee(66n, 7n, 4n).amount).toBe(0n);
  expect(() => quoteSinSaleFee(10001n, 1n, 0n)).toThrow(/positive/);
  expect(() => quoteSinSaleFee((1n << 256n) - 1n, 67n, 1n)).toThrow(/overflow/);
});

describe('C1 canonical values', () => {
  it('hashes exact abi-encoded TimePolicy, allowing zero execution', () => {
    const typehash = keccak256(
      stringToHex(
        'TimePolicy(uint64 acceptanceWindow,uint64 reacceptanceWindow,uint64 executionDuration,uint64 challengeWindow)',
      ),
    );
    const expected = keccak256(
      encodeAbiParameters(
        [{ type: 'bytes32' }, ...Array(4).fill({ type: 'uint64' })],
        [typehash, 3n, 4n, 0n, 7n],
      ),
    );
    expect(hashStruct('TimePolicy', time)).toBe(expected);
    expect(hashStruct('TimePolicy', { ...time, challengeWindow: 8n })).not.toBe(expected);
  });
  it('keeps atom identity separate from typed intent and deployment', () => {
    const expected = keccak256(
      encodeAbiParameters(
        [
          { type: 'bytes32' },
          { type: 'uint256' },
          { type: 'address' },
          { type: 'address' },
          { type: 'uint256' },
        ],
        [keccak256(stringToHex('ATP_ATOM_ID_V1')), 97n, A, B, 42n],
      ),
    );
    expect(atomId(97n, A, B, 42n)).toBe(expected);
    expect(atomId(98n, A, B, 42n)).not.toBe(expected);
    expect(atomKey(97n, A, expected)).not.toBe(atomKey(97n, B, expected));
  });
  it('rejects out-of-range, imprecise, missing and invalid enum fields', () => {
    expect(() => hashStruct('TimePolicy', { ...time, challengeWindow: 1n << 64n })).toThrow();
    expect(() => hashStruct('TimePolicy', { ...time, challengeWindow: 7 })).toThrow();
    expect(() => hashStruct('AssetPolicy', { assetId: zeroHash, releaseDisposition: 9 })).toThrow();
    expect(() => hashStruct('TimePolicy', {})).toThrow();
  });
  it('roundtrips two distinct canonical dynamic signature tuples', () => {
    const pair = [
      { signer: A, signature: '0x1234' },
      { signer: B, signature: '0x5678' },
    ] as const;
    const encoded = encodeAwardProof(pair);
    expect(decodeAwardProof(encoded)).toEqual(pair);
    expect(() => decodeAwardProof(encoded + '00')).toThrow();
    expect(() => encodeAwardProof([pair[0], pair[0]])).toThrow();
  });
  it('quotes ordinary completion and disputed refund from normative integer rules', () => {
    expect(quoteSettlement(10001n, 6000, 9, fee)).toEqual({
      buyerOut: 3401n,
      sellerOut: 5100n,
      companyFee: 0n,
      ecosystemFee: 0n,
      heldDisputeFee: 1500n,
    });
    expect(quoteSettlement(10001n, 0, 6, fee).buyerOut).toBe(9501n);
    expect(quoteSettlement(10001n, 10000, 1, fee)).toEqual({
      buyerOut: 0n,
      sellerOut: 9851n,
      companyFee: 75n,
      ecosystemFee: 75n,
      heldDisputeFee: 0n,
    });
    expect(() => quoteSettlement(10001n, 6000, 1, fee)).toThrow();
  });
});
