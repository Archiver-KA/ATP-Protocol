import { describe, expect, it } from 'vitest';
import {
  decodeFunctionData,
  encodeErrorResult,
  encodeFunctionResult,
  keccak256,
  zeroHash,
} from 'viem';
import { abis } from '../src/generated.js';
import { configId, hashStruct } from '../src/hashing.js';
import { prepareCreation } from '../src/transactions.js';
import type { CreationInput } from '../src/transactions.js';
import { readCanonicalAssetId, verifyAuthorityEndpoints } from '../src/read.js';
import { assertAdmittedFeeSnapshot } from '../src/fees.js';
import { isContractAuthorityCode, isDelegationDesignator } from '../src/validation.js';
import { decodeProtocolError } from '../src/errors.js';
import { FeeClass } from '../src/constants.js';

const a = (n: number) => ('0x' + n.toString(16).padStart(40, '0')) as any;
const h = (n: number) => ('0x' + n.toString(16).padStart(2, '0').repeat(32)) as any;
const blockHash = h(0xab);
const runtime = keccak256('0x6000');
const modules = {
  AtomCore: { address: a(1), runtimeHash: runtime },
  ProtocolConfigRegistry: { address: a(2), runtimeHash: runtime },
  EscrowVault: { address: a(3), runtimeHash: runtime },
};
const authorities = {
  sineraApprovalAuthority: a(0x21),
  sineraExecutionAuthority: a(0x22),
  caseAuthority: a(0x23),
  awardAuthority: a(0x24),
  awardCommitteeHash: h(0x77),
};
const config = {
  escrowVault: a(3),
  assetRegistry: a(4),
  feePolicy: a(5),
  settlementEngine: a(6),
  delegationManager: a(7),
  arbitrationCaseManager: a(8),
  authorityProfileHash: hashStruct('AuthorityProfile', authorities),
  status: 1,
};
const deployment: any = {
  chainId: 97n,
  configId: configId(97n, a(1), config),
  modules,
  deploymentBlock: 1n,
};
const goodFee = {
  feeClass: FeeClass.SUPPORTED_STABLECOIN,
  totalFeeBps: 250,
  companyTreasury: a(0x31),
  ecosystemTreasury: a(0x32),
  disputeFeeBps: 1500,
  selfSettlementFeeBps: 500,
  disputeFeeTreasury: a(0x33),
};
const seller = a(0x41),
  buyer = a(0x42),
  object = h(0x55);
const canonicalAsset = h(0x66);
const delegated = '0xef0100' + '11'.repeat(20);

type Options = {
  fee?: typeof goodFee;
  codes?: Record<string, string>;
  canonical?: `0x${string}`;
};
function mock({ fee = goodFee, codes = {}, canonical = canonicalAsset }: Options = {}) {
  const calls: any[] = [];
  const rpc: any = {
    getChainId: async () => 97,
    getBlock: async () => ({ number: 10n, hash: blockHash, timestamp: 1000n }),
    request: async (arg: any) => {
      calls.push(arg);
      if (arg.method === 'eth_getCode') {
        const who = arg.params[0].toLowerCase();
        return codes[who] ?? '0x6000';
      }
      const to = arg.params[0].to;
      const abi =
        to === a(1)
          ? abis.AtomCore
          : to === a(2)
            ? abis.ProtocolConfigRegistry
            : to === a(4)
              ? abis.AssetRegistry
              : to === a(5)
                ? abis.SettlementFeePolicy
                : abis.ArbitrationCaseManager;
      const decoded = decodeFunctionData({ abi, data: arg.params[0].data }) as any;
      const results: Record<string, unknown> = {
        protocolVersion: '2.4.0',
        configRegistry: a(2),
        getConfig: config,
        activeConfigId: deployment.configId,
        paused: false,
        snapshot: fee,
        assetIdFor: canonical,
        authorityProfileHash: config.authorityProfileHash,
        ...authorities,
      };
      return encodeFunctionResult({
        abi,
        functionName: decoded.functionName,
        result: results[decoded.functionName],
      } as any);
    },
  };
  return { rpc, calls };
}
function input(overrides: { quantity?: bigint; asset?: any; resolution?: any; fee?: any } = {}) {
  const timePolicy = {
    acceptanceWindow: 100n,
    reacceptanceWindow: 100n,
    executionDuration: 100n,
    challengeWindow: 100n,
  };
  const assetPolicy = overrides.asset ?? { assetId: canonicalAsset, releaseDisposition: 1 };
  const resolutionPolicy = overrides.resolution ?? {
    openingMode: 1,
    authorityProfileHash: zeroHash,
    arbitrationAgreementHash: zeroHash,
    negotiationWindow: 0n,
  };
  const quantity = overrides.quantity ?? 5n;
  const intent = {
    profileId: h(9),
    rootBuyer: buyer,
    rootSeller: seller,
    payer: buyer,
    refundBeneficiary: buyer,
    objectRef: object,
    quantity,
    settlementToken: a(0x50),
    grossValue: 1000n,
    acceptanceMode: 1,
    completionMode: 0,
    timePolicyHash: hashStruct('TimePolicy', timePolicy),
    assetPolicyHash: hashStruct('AssetPolicy', assetPolicy),
    resolutionPolicyHash: hashStruct('ResolutionPolicy', resolutionPolicy),
    expectedFeePolicyHash: hashStruct('FeeSnapshot', overrides.fee ?? goodFee),
    commercialPolicyHash: h(3),
    configId: deployment.configId,
    intentDeadline: 5000n,
    intentSalt: 1n,
  };
  return {
    intent,
    timePolicy,
    assetPolicy,
    resolutionPolicy,
    sellerSignature: '0x1234',
  } as unknown as CreationInput;
}
const eitherRoot = {
  openingMode: 2,
  authorityProfileHash: config.authorityProfileHash,
  arbitrationAgreementHash: h(0x88),
  negotiationWindow: 10n,
};

describe('BH-03 EIP-7702 designator authorities', () => {
  it('mirrors the contract predicate exactly', () => {
    expect(isDelegationDesignator(delegated as any)).toBe(true);
    expect(isDelegationDesignator(('0xEF0100' + '11'.repeat(20)) as any)).toBe(true);
    expect(isDelegationDesignator('0xef01' as any)).toBe(false);
    expect(isDelegationDesignator('0xef0101' as any)).toBe(false);
    // The contract checks only the first three bytes, whatever follows.
    expect(isDelegationDesignator('0xef0100' as any)).toBe(true);
    expect(isContractAuthorityCode('0x' as any)).toBe(false);
    expect(isContractAuthorityCode(delegated as any)).toBe(false);
    expect(isContractAuthorityCode('0x6000' as any)).toBe(true);
    expect(isContractAuthorityCode('0xef01' as any)).toBe(true);
  });
  it('accepts four deployed-contract endpoints', async () => {
    const { profile } = await verifyAuthorityEndpoints(mock().rpc, deployment);
    expect(profile).toEqual(authorities);
  });
  it.each(Object.keys(authorities).filter((k) => k !== 'awardCommitteeHash'))(
    'rejects a delegated EOA as %s and an empty-code %s',
    async (role) => {
      const who = (authorities as any)[role].toLowerCase();
      await expect(
        verifyAuthorityEndpoints(mock({ codes: { [who]: delegated } }).rpc, deployment),
      ).rejects.toMatchObject({
        code: 'DEPLOYMENT_MISMATCH',
        details: { role, endpoint: (authorities as any)[role] },
      });
      await expect(
        verifyAuthorityEndpoints(mock({ codes: { [who]: '0x' } }).rpc, deployment),
      ).rejects.toMatchObject({ code: 'DEPLOYMENT_MISMATCH' });
    },
  );
  it('creation with EITHER_ROOT resolution fails closed on a delegated authority', async () => {
    const bad = mock({ codes: { [authorities.caseAuthority.toLowerCase()]: delegated } });
    await expect(
      prepareCreation(bad.rpc, deployment, input({ resolution: eitherRoot }), buyer),
    ).rejects.toMatchObject({ code: 'DEPLOYMENT_MISMATCH' });
    const ok = await prepareCreation(
      mock().rpc,
      deployment,
      input({ resolution: eitherRoot }),
      buyer,
    );
    expect(ok.call.functionName).toBe('createAndEscrow');
  });
  it('does not read authority endpoints when disputes are disabled', async () => {
    const m = mock({ codes: { [authorities.caseAuthority.toLowerCase()]: delegated } });
    await prepareCreation(m.rpc, deployment, input(), buyer);
    expect(m.calls.some((c) => c.method === 'eth_getCode' && c.params[0] === a(0x23))).toBe(false);
  });
});

describe('BH-01 nonzero quantity binds assetId to assetIdFor(rootSeller, objectRef)', () => {
  it('resolves the canonical asset from the config-bound registry', async () => {
    const m = mock();
    const r = await readCanonicalAssetId(m.rpc, deployment, seller, object);
    expect(r).toMatchObject({ assetId: canonicalAsset, assetRegistry: a(4) });
    const call = m.calls.find((c) => c.method === 'eth_call' && c.params[0].to === a(4));
    expect(decodeFunctionData({ abi: abis.AssetRegistry, data: call.params[0].data })).toEqual({
      functionName: 'assetIdFor',
      args: [seller, object],
    });
    await expect(readCanonicalAssetId(m.rpc, deployment, seller, zeroHash)).rejects.toThrow();
  });
  it('rejects a substituted inventory with the same objectRef label', async () => {
    const other = { assetId: h(0x67), releaseDisposition: 1 };
    await expect(
      prepareCreation(mock().rpc, deployment, input({ asset: other }), buyer),
    ).rejects.toThrow(/assetIdFor/);
  });
  it('accepts the canonical asset and never queries the registry for quantity zero', async () => {
    const good = await prepareCreation(mock().rpc, deployment, input(), buyer);
    expect(good.call.functionName).toBe('createAndEscrow');
    const m = mock();
    const none = { assetId: zeroHash, releaseDisposition: 0 };
    await prepareCreation(m.rpc, deployment, input({ quantity: 0n, asset: none }), buyer);
    expect(m.calls.some((c) => c.method === 'eth_call' && c.params[0].to === a(4))).toBe(false);
  });
  it('still rejects zero assetId with nonzero quantity and nonzero assetId with quantity zero', async () => {
    const zero = { assetId: zeroHash, releaseDisposition: 1 };
    await expect(
      prepareCreation(mock().rpc, deployment, input({ asset: zero }), buyer),
    ).rejects.toThrow(/asset/i);
    await expect(
      prepareCreation(mock().rpc, deployment, input({ quantity: 0n }), buyer),
    ).rejects.toThrow(/asset/i);
  });
});

describe('BH-02 fee snapshot classes are exactly SIN/150 and SUPPORTED_STABLECOIN/250', () => {
  it('admits the two canonical pairs only', () => {
    assertAdmittedFeeSnapshot({ ...goodFee, feeClass: FeeClass.SIN, totalFeeBps: 150 });
    assertAdmittedFeeSnapshot(goodFee);
    for (const bad of [
      { feeClass: FeeClass.SUPPORTED_STABLECOIN, totalFeeBps: 300 },
      { feeClass: FeeClass.SIN, totalFeeBps: 250 },
      { feeClass: FeeClass.SUPPORTED_STABLECOIN, totalFeeBps: 150 },
      { feeClass: FeeClass.NONE, totalFeeBps: 0 },
      { feeClass: FeeClass.SIN, totalFeeBps: 10000 },
      { disputeFeeBps: 1499 },
      { selfSettlementFeeBps: 501 },
      { companyTreasury: a(0) },
      { disputeFeeTreasury: a(0) },
    ])
      expect(() => assertAdmittedFeeSnapshot({ ...goodFee, ...bad })).toThrow();
  });
  it('creation refuses a non-canonical fee module snapshot before escrow', async () => {
    const odd = { ...goodFee, totalFeeBps: 300 };
    await expect(
      prepareCreation(mock({ fee: odd }).rpc, deployment, input({ fee: odd }), buyer),
    ).rejects.toThrow(/SIN\/150|STABLECOIN\/250/);
    const sin = { ...goodFee, feeClass: FeeClass.SIN, totalFeeBps: 150 };
    await prepareCreation(mock({ fee: sin }).rpc, deployment, input({ fee: sin }), buyer);
  });
});

describe('ba2491a reverts remain decodable', () => {
  it('decodes InvalidFeeSnapshot, ContractRequired and InvalidAuthorityProfile', () => {
    expect(
      decodeProtocolError(
        encodeErrorResult({
          abi: abis.IntentValidator,
          errorName: 'InvalidFeeSnapshot',
        } as any),
      )?.errorName,
    ).toBe('InvalidFeeSnapshot');
    expect(
      decodeProtocolError(
        encodeErrorResult({
          abi: abis.ArbitrationCaseManager,
          errorName: 'ContractRequired',
          args: [a(0x23)],
        } as any),
      ),
    ).toMatchObject({ errorName: 'ContractRequired', args: [a(0x23)] });
    expect(
      decodeProtocolError(
        encodeErrorResult({
          abi: abis.ProtocolConfigRegistry,
          errorName: 'InvalidAuthorityProfile',
          args: [h(1)],
        } as any),
      )?.errorName,
    ).toBe('InvalidAuthorityProfile');
  });
});
