import { expect, it } from 'vitest';
import { hashTypedData, zeroHash } from 'viem';
import { caseCapabilities, consensusTypedData, awardTypedData } from '../src/disputes.js';
import { prepareCall } from '../src/transactions.js';
const a = (n: number) => ('0x' + n.toString(16).padStart(40, '0')) as any;
const h = (n: number) => ('0x' + n.toString(16).padStart(64, '0')) as any;
const d: any = {
  chainId: 97n,
  configId: h(1),
  modules: {
    AtomCore: { address: a(1), runtimeHash: zeroHash },
    ArbitrationCaseManager: { address: a(2), runtimeHash: zeroHash },
  },
};
const summary: any = {
  atomId: h(2),
  configId: h(1),
  caseNonce: 1n,
  caseGenesisHash: h(3),
  authoritySetHash: h(4),
  authorityProfileHash: h(5),
  resolutionPolicyHash: h(6),
  phase: 1,
  negotiationDeadline: 100n,
  awardEligibleAt: 1209700n,
  rootBuyer: a(3),
  rootSeller: a(4),
  sineraApprovalAuthority: a(5),
  sineraExecutionAuthority: a(6),
};
const decision: any = {
  outcome: 3,
  sellerShareBps: 6000,
  entitledToBuyer: 0n,
  consumedForBuyer: 0n,
  unlockedToSeller: 0n,
  burned: 0n,
  resolutionId: h(7),
};
const pkg: any = { decision, evidenceHash: h(8), contextHash: h(9), validUntil: 2000000n };
it('cuts mixed routes at Tn even when phase is stale; award has no terminal timeout', () => {
  expect(caseCapabilities(summary, 99n)).toEqual({
    buyerSeller: true,
    mixedSinera: true,
    award: false,
    advance: false,
  });
  expect(caseCapabilities(summary, 100n)).toEqual({
    buyerSeller: true,
    mixedSinera: false,
    award: false,
    advance: true,
  });
  expect(caseCapabilities(summary, 1209700n).award).toBe(true);
  expect(caseCapabilities({ ...summary, phase: 3 }, 1209700n).buyerSeller).toBe(false);
});
it('binds approval to ACM and full case genesis, while award has no consensus route', () => {
  const c = consensusTypedData(d, summary, 1, pkg, 99n);
  expect(c.domain.verifyingContract).toBe(a(2));
  expect(c.message.caseGenesisHash).toBe(h(3));
  const award = awardTypedData(d, summary, pkg, 1209700n);
  expect(award.primaryType).toBe('DisputeAward');
  expect(award.message.atomCore).toBe(a(1));
  expect(award.message).not.toHaveProperty('route');
  expect(hashTypedData(award)).not.toBe(
    hashTypedData({ ...award, domain: { ...award.domain, verifyingContract: a(1) } }),
  );
  expect(() => consensusTypedData(d, summary, 2, pkg, 100n)).toThrow();
});
it('exposes finalizers and procedure but never direct manager consumption', () => {
  expect(prepareCall(d, 'ArbitrationCaseManager', 'advanceCase', [h(2)], a(9)).to).toBe(a(2));
  expect(() => prepareCall(d, 'ArbitrationCaseManager', 'consumeAwardDecision', [], a(9))).toThrow(
    /allowed/,
  );
});
