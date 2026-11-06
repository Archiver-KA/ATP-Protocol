import type { Address, Hex } from 'viem';

export type TimePolicy = {
  readonly acceptanceWindow: bigint;
  readonly reacceptanceWindow: bigint;
  readonly executionDuration: bigint;
  readonly challengeWindow: bigint;
};

export type AssetPolicy = {
  readonly assetId: Hex;
  readonly releaseDisposition: number;
};

export type AuthorityProfile = {
  readonly sineraApprovalAuthority: Address;
  readonly sineraExecutionAuthority: Address;
  readonly caseAuthority: Address;
  readonly awardAuthority: Address;
  readonly awardCommitteeHash: Hex;
};

export type AuthoritySet = {
  readonly rootBuyer: Address;
  readonly rootSeller: Address;
  readonly sineraApprovalAuthority: Address;
  readonly sineraExecutionAuthority: Address;
  readonly caseAuthority: Address;
  readonly awardAuthority: Address;
  readonly awardCommitteeHash: Hex;
};

export type ResolutionPolicy = {
  readonly openingMode: number;
  readonly authorityProfileHash: Hex;
  readonly arbitrationAgreementHash: Hex;
  readonly negotiationWindow: bigint;
};

export type SettlementDecision = {
  readonly outcome: number;
  readonly sellerShareBps: number;
  readonly entitledToBuyer: bigint;
  readonly consumedForBuyer: bigint;
  readonly unlockedToSeller: bigint;
  readonly burned: bigint;
  readonly resolutionId: Hex;
};

export type FeeSnapshot = {
  readonly feeClass: number;
  readonly totalFeeBps: number;
  readonly companyTreasury: Address;
  readonly ecosystemTreasury: Address;
  readonly disputeFeeBps: number;
  readonly selfSettlementFeeBps: number;
  readonly disputeFeeTreasury: Address;
};

export type AtomIntent = {
  readonly profileId: Hex;
  readonly rootBuyer: Address;
  readonly rootSeller: Address;
  readonly payer: Address;
  readonly refundBeneficiary: Address;
  readonly objectRef: Hex;
  readonly quantity: bigint;
  readonly settlementToken: Address;
  readonly grossValue: bigint;
  readonly acceptanceMode: number;
  readonly completionMode: number;
  readonly timePolicyHash: Hex;
  readonly assetPolicyHash: Hex;
  readonly resolutionPolicyHash: Hex;
  readonly expectedFeePolicyHash: Hex;
  readonly commercialPolicyHash: Hex;
  readonly configId: Hex;
  readonly intentDeadline: bigint;
  readonly intentSalt: bigint;
};

export type RevisionTerms = {
  readonly completionMode: number;
  readonly executionDuration: bigint;
  readonly challengeWindow: bigint;
  readonly proposalDeadline: bigint;
};

export type RootEligibility = {
  readonly atomCore: Address;
  readonly atomId: Hex;
  readonly configId: Hex;
  readonly intentHash: Hex;
  readonly rootBuyer: Address;
  readonly rootSeller: Address;
  readonly validUntil: bigint;
};

export type DisputeConsensusApproval = {
  readonly atomId: Hex;
  readonly configId: Hex;
  readonly caseNonce: bigint;
  readonly caseGenesisHash: Hex;
  readonly route: number;
  readonly decisionHash: Hex;
  readonly authoritySetHash: Hex;
  readonly resolutionPolicyHash: Hex;
  readonly evidenceHash: Hex;
  readonly contextHash: Hex;
  readonly validUntil: bigint;
};

export type ArbitrationAwardCommittee = {
  readonly firstMember: Address;
  readonly secondMember: Address;
  readonly thirdMember: Address;
  readonly threshold: bigint;
};

export type DisputeAward = {
  readonly atomCore: Address;
  readonly atomId: Hex;
  readonly configId: Hex;
  readonly caseNonce: bigint;
  readonly caseGenesisHash: Hex;
  readonly decisionHash: Hex;
  readonly authorityProfileHash: Hex;
  readonly authoritySetHash: Hex;
  readonly resolutionPolicyHash: Hex;
  readonly evidenceHash: Hex;
  readonly contextHash: Hex;
  readonly validUntil: bigint;
};

export type DelegationTerms = {
  readonly root: Address;
  readonly delegate: Address;
  readonly configId: Hex;
  readonly profileScope: Hex;
  readonly settlementToken: Address;
  readonly counterpartyScope: Address;
  readonly objectScope: Hex;
  readonly assetScope: Hex;
  readonly commercialPolicyScope: Hex;
  readonly assetPolicyScope: Hex;
  readonly resolutionPolicyScope: Hex;
  readonly completionModeMask: number;
  readonly minAcceptanceWindow: bigint;
  readonly maxAcceptanceWindow: bigint;
  readonly minReacceptanceWindow: bigint;
  readonly maxReacceptanceWindow: bigint;
  readonly minExecutionDuration: bigint;
  readonly maxExecutionDuration: bigint;
  readonly minChallengeWindow: bigint;
  readonly maxChallengeWindow: bigint;
  readonly actionMask: bigint;
  readonly lifetime: number;
  readonly validUntil: bigint;
  readonly periodSeconds: bigint;
  readonly maxPerAtom: bigint;
  readonly maxPerPeriod: bigint;
  readonly lifetimeCap: bigint;
  readonly maxQuantity: bigint;
  readonly minGrossValue: bigint;
  readonly minUnitPrice: bigint;
  readonly maxUnitPrice: bigint;
};

export type StructModels = {
  TimePolicy: TimePolicy;
  AssetPolicy: AssetPolicy;
  AuthorityProfile: AuthorityProfile;
  AuthoritySet: AuthoritySet;
  ResolutionPolicy: ResolutionPolicy;
  SettlementDecision: SettlementDecision;
  FeeSnapshot: FeeSnapshot;
  AtomIntent: AtomIntent;
  RevisionTerms: RevisionTerms;
  RootEligibility: RootEligibility;
  DisputeConsensusApproval: DisputeConsensusApproval;
  ArbitrationAwardCommittee: ArbitrationAwardCommittee;
  DisputeAward: DisputeAward;
};
