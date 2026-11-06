import { describe, expect, it } from 'vitest';
import { abis, typeStrings } from '../src/generated.js';

describe('C0 concrete ABI and normative schema', () => {
  it('exposes concrete Core lifecycle absent from IAtomCore', () => {
    expect(abis.AtomCore?.some((x) => x.type === 'function' && x.name === 'createAndEscrow')).toBe(
      true,
    );
    expect(
      abis.AtomCore?.some((x) => x.type === 'function' && x.name === 'finalizeDisputeByAward'),
    ).toBe(true);
  });
  it('keeps registry, executor, metadata, receipt and custom errors', () => {
    for (const name of [
      'ProtocolConfigRegistry',
      'SessionExecutor',
      'ArbitrationCaseManager',
      'ATPMetadataRegistry',
      'ATPReceipt',
    ]) {
      expect(abis[name]?.length).toBeGreaterThan(0);
    }
    expect(
      abis.AtomCore?.some((x) => x.type === 'error' && x.name === 'IntentAlreadyConsumed'),
    ).toBe(true);
  });
  it('matches exact normative field order and integer widths', () => {
    expect(typeStrings.TimePolicy).toBe(
      'TimePolicy(uint64 acceptanceWindow,uint64 reacceptanceWindow,uint64 executionDuration,uint64 challengeWindow)',
    );
    expect(typeStrings.DisputeAward).toBe(
      'DisputeAward(address atomCore,bytes32 atomId,bytes32 configId,uint64 caseNonce,bytes32 caseGenesisHash,bytes32 decisionHash,bytes32 authorityProfileHash,bytes32 authoritySetHash,bytes32 resolutionPolicyHash,bytes32 evidenceHash,bytes32 contextHash,uint64 validUntil)',
    );
  });
});
