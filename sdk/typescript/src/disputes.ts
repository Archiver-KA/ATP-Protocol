import { hashTypedData, zeroHash } from 'viem';
import type { Address, ContractFunctionReturnType, Hex, PublicClient } from 'viem';
import { abis } from './generated.js';
import { FILING_WINDOW } from './constants.js';
import { atomId, decodeAwardProof, hashStruct, typedData } from './hashing.js';
import type { SignerSignature } from './hashing.js';
import type { AtomIntent, SettlementDecision } from './model.js';
import { binding, callAt, confirmObservation, verifyDeployment } from './read.js';
import type { Deployment } from './read.js';
import { equalAddress, hex, requireCondition, uint } from './validation.js';
import { prepareCall } from './transactions.js';

export type CaseSummary = ContractFunctionReturnType<
  typeof abis.ArbitrationCaseManager,
  'view',
  'caseSummary'
>;
export type DecisionPackage = {
  decision: SettlementDecision;
  evidenceHash: Hex;
  contextHash: Hex;
  validUntil: bigint;
};
export function caseCapabilities(summary: CaseSummary, now: bigint) {
  uint(now);
  uint(summary.negotiationDeadline, 64);
  uint(summary.awardEligibleAt, 64);
  requireCondition(
    summary.awardEligibleAt === summary.negotiationDeadline + FILING_WINDOW,
    'Incorrect award milestone',
  );
  const live = summary.phase === 1 || summary.phase === 2;
  return {
    buyerSeller: live,
    mixedSinera: live && now < summary.negotiationDeadline,
    award: live && now >= summary.awardEligibleAt,
    advance: summary.phase === 1 && now >= summary.negotiationDeadline,
  };
}
function validatePackage(
  deployment: Deployment,
  summary: CaseSummary,
  pkg: DecisionPackage,
  now: bigint,
) {
  requireCondition(summary.configId === deployment.configId, 'Case config mismatch');
  hashStruct('SettlementDecision', pkg.decision);
  const d = pkg.decision;
  requireCondition(
    d.resolutionId !== zeroHash &&
      ((d.outcome === 1 && d.sellerShareBps === 10000) ||
        (d.outcome === 2 && d.sellerShareBps === 0) ||
        (d.outcome === 3 && d.sellerShareBps > 0 && d.sellerShareBps < 10000)),
    'Invalid disputed decision',
  );
  [pkg.evidenceHash, pkg.contextHash].forEach((x) => {
    hex(x, 32);
    requireCondition(x !== zeroHash, 'Nonzero evidence/context required');
  });
  uint(pkg.validUntil, 64);
  requireCondition(now < pkg.validUntil, 'Signature expired');
}
export function consensusTypedData(
  deployment: Deployment,
  summary: CaseSummary,
  route: number,
  pkg: DecisionPackage,
  now: bigint,
) {
  validatePackage(deployment, summary, pkg, now);
  const caps = caseCapabilities(summary, now);
  requireCondition(
    route >= 1 && route <= 3 && (route === 1 ? caps.buyerSeller : caps.mixedSinera),
    'Consensus route closed',
  );
  return typedData(
    'DisputeConsensusApproval',
    {
      atomId: summary.atomId,
      configId: summary.configId,
      caseNonce: summary.caseNonce,
      caseGenesisHash: summary.caseGenesisHash,
      route,
      decisionHash: hashStruct('SettlementDecision', pkg.decision),
      authoritySetHash: summary.authoritySetHash,
      resolutionPolicyHash: summary.resolutionPolicyHash,
      evidenceHash: pkg.evidenceHash,
      contextHash: pkg.contextHash,
      validUntil: pkg.validUntil,
    },
    {
      chainId: deployment.chainId,
      verifyingContract: binding(deployment, 'ArbitrationCaseManager').address,
    },
  );
}
export function awardTypedData(
  deployment: Deployment,
  summary: CaseSummary,
  pkg: DecisionPackage,
  now: bigint,
) {
  validatePackage(deployment, summary, pkg, now);
  requireCondition(caseCapabilities(summary, now).award, 'Award not eligible');
  return typedData(
    'DisputeAward',
    {
      atomCore: binding(deployment, 'AtomCore').address,
      atomId: summary.atomId,
      configId: summary.configId,
      caseNonce: summary.caseNonce,
      caseGenesisHash: summary.caseGenesisHash,
      decisionHash: hashStruct('SettlementDecision', pkg.decision),
      authorityProfileHash: summary.authorityProfileHash,
      authoritySetHash: summary.authoritySetHash,
      resolutionPolicyHash: summary.resolutionPolicyHash,
      evidenceHash: pkg.evidenceHash,
      contextHash: pkg.contextHash,
      validUntil: pkg.validUntil,
    },
    {
      chainId: deployment.chainId,
      verifyingContract: binding(deployment, 'ArbitrationCaseManager').address,
    },
  );
}
export function rootEligibilityTypedData(deployment: Deployment, intent: AtomIntent) {
  requireCondition(intent.configId === deployment.configId, 'Eligibility config mismatch');
  return typedData(
    'RootEligibility',
    {
      atomCore: binding(deployment, 'AtomCore').address,
      atomId: atomId(
        deployment.chainId,
        binding(deployment, 'AtomCore').address,
        intent.rootBuyer,
        intent.intentSalt,
      ),
      configId: intent.configId,
      intentHash: hashStruct('AtomIntent', intent),
      rootBuyer: intent.rootBuyer,
      rootSeller: intent.rootSeller,
      validUntil: intent.intentDeadline,
    },
    {
      chainId: deployment.chainId,
      verifyingContract: binding(deployment, 'ArbitrationCaseManager').address,
    },
  );
}
export async function canonicalDecisionData(
  client: PublicClient,
  deployment: Deployment,
  id: Hex,
  pkg: DecisionPackage,
  route?: number,
) {
  hex(id, 32);
  const { observation } = await verifyDeployment(client, deployment, { blockTag: 'latest' });
  const manager = binding(deployment, 'ArbitrationCaseManager').address;
  const summary = (await callAt(
    client,
    manager,
    abis.ArbitrationCaseManager,
    'caseSummary',
    [id],
    observation,
  )) as CaseSummary;
  const data =
    route === undefined
      ? awardTypedData(deployment, summary, pkg, observation.timestamp)
      : consensusTypedData(deployment, summary, route, pkg, observation.timestamp);
  const args =
    route === undefined
      ? [
          id,
          hashStruct('SettlementDecision', pkg.decision),
          pkg.evidenceHash,
          pkg.contextHash,
          pkg.validUntil,
        ]
      : [
          id,
          route,
          hashStruct('SettlementDecision', pkg.decision),
          pkg.evidenceHash,
          pkg.contextHash,
          pkg.validUntil,
        ];
  const digest = await callAt(
    client,
    manager,
    abis.ArbitrationCaseManager,
    route === undefined ? 'hashAwardApproval' : 'hashConsensusApproval',
    args,
    observation,
  );
  const localDigest =
    data.primaryType === 'DisputeAward' ? hashTypedData(data) : hashTypedData(data);
  requireCondition(localDigest === digest, 'Canonical digest mismatch');
  const valid = await callAt(
    client,
    binding(deployment, 'AtomCore').address,
    abis.AtomCore,
    'isValidResolutionDecision',
    [id, pkg.decision],
    observation,
  );
  requireCondition(valid, 'Core rejects decision/state');
  await confirmObservation(client, observation);
  return { typedData: data, digest, summary, observation };
}
export function prepareConsensusCall(
  deployment: Deployment,
  summary: CaseSummary,
  route: number,
  pkg: DecisionPackage,
  pair: readonly [SignerSignature, SignerSignature],
  submitter: Address,
  now: bigint,
) {
  consensusTypedData(deployment, summary, route, pkg, now);
  const expected =
    route === 1
      ? [summary.rootBuyer, summary.rootSeller]
      : [summary.sineraApprovalAuthority, route === 2 ? summary.rootBuyer : summary.rootSeller];
  requireCondition(
    !equalAddress(pair[0].signer, pair[1].signer) &&
      pair.every((x) => expected.some((y) => equalAddress(x.signer, y))),
    'Wrong consensus coalition',
  );
  if (route !== 1)
    requireCondition(
      equalAddress(submitter, summary.sineraExecutionAuthority),
      'Wrong Sinera Execution submitter',
    );
  return prepareCall(
    deployment,
    'AtomCore',
    'finalizeDisputeByConsensus',
    [
      summary.atomId,
      route,
      pkg.decision,
      pkg.evidenceHash,
      pkg.contextHash,
      pkg.validUntil,
      pair[0],
      pair[1],
    ],
    submitter,
  );
}
export function prepareAwardCall(
  deployment: Deployment,
  summary: CaseSummary,
  pkg: DecisionPackage,
  proof: Hex,
  submitter: Address,
  now: bigint,
) {
  awardTypedData(deployment, summary, pkg, now);
  decodeAwardProof(proof);
  return prepareCall(
    deployment,
    'AtomCore',
    'finalizeDisputeByAward',
    [summary.atomId, pkg.decision, pkg.evidenceHash, pkg.contextHash, pkg.validUntil, proof],
    submitter,
  );
}
