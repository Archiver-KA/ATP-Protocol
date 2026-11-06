import { beforeAll, beforeEach, expect, it } from 'vitest';
import { hashTypedData, keccak256, zeroAddress, zeroHash } from 'viem';
import { abis } from '../../src/generated.js';
import {
  hashStruct,
  atomId,
  assetId,
  configId,
  executorSalt,
  predictExecutor,
  sessionId,
  encodeAwardProof,
  hashTerms,
} from '../../src/hashing.js';
import { prepareCall, prepareCreation, simulate } from '../../src/transactions.js';
import { readAtom, verifyDeployment } from '../../src/read.js';
import {
  bindExecutor,
  fundExecutorCall,
  prepareExecutorCreation,
  prepareSession,
  sweepExecutorCall,
} from '../../src/delegation.js';
import {
  awardTypedData,
  canonicalDecisionData,
  prepareConsensusCall,
  prepareAwardCall,
  rootEligibilityTypedData,
} from '../../src/disputes.js';
import {
  canonicalMetadataBytes,
  metadataDigest,
  prepareFeeClaim,
  prepareMetadataPublish,
  prepareReceiptClaim,
} from '../../src/metadata.js';
import {
  accounts,
  pc,
  wallets,
  hash,
  artifact,
  authorityAbi,
  authority,
  tx,
  deploy,
  setup,
  execute,
  input,
  create,
  activate,
  disputed,
  warp,
  decision,
  decisionPackage,
  terms,
} from './fixture.js';
import type { Fixture } from './fixture.js';

let f: Fixture, snapshot: any;
beforeAll(async () => {
  f = await setup();
  snapshot = await pc.request({ method: 'evm_snapshot', params: [] } as any);
});
beforeEach(async () => {
  await pc.request({ method: 'evm_revert', params: [snapshot] } as any);
  snapshot = await pc.request({ method: 'evm_snapshot', params: [] } as any);
});

it('SDK errors preserve the actual protocol revert across Anvil RPC wrappers', async () => {
  const id = await activate(f);
  const forbidden = prepareCall(f.d, 'AtomCore', 'confirmCompletion', [id], accounts[9]!.address);
  await expect(simulate(pc, f.d, forbidden)).rejects.toMatchObject({
    code: 'PROTOCOL_REVERT',
    details: { errorName: 'UnauthorizedRoot' },
  });
});

it('C1 Solidity oracle agrees on hashes, IDs, config and complete intent digest', async () => {
  const data = await input(f);
  for (const [method, name, value] of [
    ['hashTimePolicy', 'TimePolicy', data.timePolicy],
    ['hashAssetPolicy', 'AssetPolicy', data.assetPolicy],
    ['hashResolutionPolicy', 'ResolutionPolicy', data.resolutionPolicy],
    [
      'hashFeeSnapshot',
      'FeeSnapshot',
      await pc.readContract({
        address: f.addr.SettlementFeePolicy,
        abi: abis.SettlementFeePolicy,
        functionName: 'snapshot',
        args: [f.addr.SIN],
      }),
    ],
    ['hashSettlementDecision', 'SettlementDecision', decision()],
  ] as const) {
    const expected = await pc.readContract({
      address: f.addr.IntentValidator,
      abi: abis.IntentValidator,
      functionName: method,
      args: [value],
    } as any);
    expect(hashStruct(name, value as any)).toBe(expected);
  }
  const digest = await pc.readContract({
    address: f.addr.IntentValidator,
    abi: abis.IntentValidator,
    functionName: 'hashIntentDigest',
    args: [f.addr.AtomCore, data.intent],
  });
  const prepared = await prepareCreation(pc, f.d, data, accounts[1]!.address);
  expect(hashTypedData(prepared.typedData)).toBe(digest);
  expect(prepared.predictedAtomId).toBe(
    await pc.readContract({
      address: f.addr.IntentValidator,
      abi: abis.IntentValidator,
      functionName: 'atomIdFor',
      args: [f.addr.AtomCore, accounts[1]!.address, data.intent.intentSalt],
    }),
  );
  expect(configId(31337n, f.addr.AtomCore, f.cfg)).toBe(f.d.configId);
});

it('C3/C6 direct completion creates fee obligations, optional receipt and append-only metadata', async () => {
  const id = await activate(f);
  const result = await execute(
    f,
    prepareCall(f.d, 'AtomCore', 'confirmCompletion', [id], accounts[1]!.address),
  );
  expect(result.atom?.state).toBe(4);
  expect(result.atom?.receipt.route).toBe(1);
  const locator = { chainId: 31337n, atomCore: f.addr.AtomCore, atomId: id };
  const claim = await prepareFeeClaim(pc, f.d, locator, 0, accounts[9]!.address);
  expect(claim.claim.amount).toBe(75n);
  expect(claim.claim.claimed).toBe(false);
  await execute(f, claim.call, wallets[9]);
  const receipt = await prepareReceiptClaim(pc, f.d, locator, accounts[9]!.address);
  if (receipt.status !== 'prepared') throw new Error('Expected unclaimed receipt');
  await execute(f, receipt.call, wallets[9]);
  expect(
    await pc.readContract({
      address: f.addr.ATPReceipt,
      abi: abis.ATPReceipt,
      functionName: 'ownerOf',
      args: [BigInt(id)],
    }),
  ).toBe(accounts[1]!.address);
  expect((await prepareReceiptClaim(pc, f.d, locator, accounts[9]!.address)).status).toBe(
    'already-claimed',
  );
  const bytes = canonicalMetadataBytes({ kind: 'assertion', text: 'Việt Nam' });
  const meta: any = {
    metadataURI: 'ipfs://test',
    contentDigest: metadataDigest(bytes),
    schemaVersion: 1,
    rwaBinding: { chainId: 0n, tokenContract: zeroAddress, tokenId: 0n, lotRef: zeroHash },
    parentAtomKeys: [],
  };
  const publication = await prepareMetadataPublish(
    pc,
    f.d,
    locator,
    accounts[1]!.address,
    0n,
    meta,
  );
  await execute(f, publication);
  expect(
    (
      await pc.readContract({
        address: f.addr.ATPMetadataRegistry,
        abi: abis.ATPMetadataRegistry,
        functionName: 'latestMetadata',
        args: [id, accounts[1]!.address],
      })
    ).revision,
  ).toBe(1n);
  await expect(
    prepareMetadataPublish(pc, f.d, locator, accounts[1]!.address, 0n, meta),
  ).rejects.toThrow(/revision/i);
});

it('C3 inventory/revision preserves exact asset quantity and pending cancellation never locks stock', async () => {
  const object = hash('inventory');
  await execute(
    f,
    prepareCall(f.d, 'AssetRegistry', 'createAsset', [object, 100n, 1n, 1n], accounts[2]!.address),
    wallets[2],
  );
  const asset = assetId(31337n, f.addr.AssetRegistry, accounts[2]!.address, object);
  const id = await create(f, {
    intent: { quantity: 10n, objectRef: object },
    asset: { assetId: asset, releaseDisposition: 1 },
  });
  const now = (await pc.getBlock()).timestamp;
  await execute(
    f,
    prepareCall(
      f.d,
      'AtomCore',
      'proposeRevision',
      [
        id,
        {
          completionMode: 1,
          executionDuration: 0n,
          challengeWindow: 50n,
          proposalDeadline: now + 60n,
        },
      ],
      accounts[2]!.address,
    ),
    wallets[2],
  );
  await execute(f, prepareCall(f.d, 'AtomCore', 'acceptRevision', [id], accounts[1]!.address));
  await execute(f, prepareCall(f.d, 'AtomCore', 'confirmCompletion', [id], accounts[1]!.address));
  const inventory = await pc.readContract({
    address: f.addr.AssetRegistry,
    abi: abis.AssetRegistry,
    functionName: 'assetOf',
    args: [asset],
  });
  expect(inventory.available).toBe(90n);
  const pending = await create(f, {
    intent: { quantity: 10n, objectRef: object },
    asset: { assetId: asset, releaseDisposition: 1 },
  });
  await execute(f, prepareCall(f.d, 'AtomCore', 'cancelPending', [pending], accounts[1]!.address));
  expect(
    await pc.readContract({
      address: f.addr.AssetRegistry,
      abi: abis.AssetRegistry,
      functionName: 'lockedQuantity',
      args: [pending],
    }),
  ).toBe(0n);
});

it('C3 timeout batch keeps partial failures and duplicate entries; pause does not block exits', async () => {
  const id = await create(f, { time: { acceptanceWindow: 10n, reacceptanceWindow: 10n } });
  const created = (await pc.getBlock()).timestamp;
  await tx(f.addr.AtomCore, abis.AtomCore, 'pauseCreation');
  const draft = await input(f);
  await expect(prepareCreation(pc, f.d, draft, accounts[1]!.address)).rejects.toThrow(/paused/);
  await warp(created + 10n);
  const batch = await execute(
    f,
    prepareCall(
      f.d,
      'TimeExecutor',
      'executeBatch',
      [[id, id, hash('unknown')]],
      accounts[9]!.address,
    ),
    wallets[9],
  );
  expect(batch.timeouts.map((x) => [x.success, x.finalized])).toEqual([
    [true, true],
    [false, false],
    [false, false],
  ]);
  expect(
    (
      await readAtom(
        pc,
        f.d,
        { chainId: 31337n, atomCore: f.addr.AtomCore, atomId: id },
        { blockTag: 'latest' },
      )
    ).outcome,
  ).toBe(5);
});

it('C5 Buyer+Seller consensus stays relayable and charges exactly 5% on split', async () => {
  const id = await disputed(f),
    pkg = await decisionPackage(id);
  const canonical = await canonicalDecisionData(pc, f.d, id, pkg, 1);
  const pair: any = [
    {
      signer: accounts[1]!.address,
      signature: await accounts[1]!.signTypedData(canonical.typedData as any),
    },
    {
      signer: accounts[2]!.address,
      signature: await accounts[2]!.signTypedData(canonical.typedData as any),
    },
  ];
  const call = prepareConsensusCall(
    f.d,
    canonical.summary,
    1,
    pkg,
    pair,
    accounts[9]!.address,
    (await pc.getBlock()).timestamp,
  );
  const result = await execute(f, call, wallets[9]);
  expect(result.atom?.receipt.route).toBe(6);
  const event = result.events.find((x) => x.eventName === 'AtomFinalized')!;
  expect(event.args.buyerOut).toBe(3801n);
  expect(event.args.sellerOut).toBe(5700n);
  expect(event.args.heldDisputeFee).toBe(500n);
  await expect(simulate(pc, f.d, call)).rejects.toThrow();
});

it.each([2, 3])(
  'C5 mixed consensus route %i uses exact approval contract and distinct execution submitter',
  async (route) => {
    const id = await disputed(f),
      pkg = await decisionPackage(id);
    const canonical = await canonicalDecisionData(pc, f.d, id, pkg, route);
    const root = route === 2 ? accounts[1]! : accounts[2]!;
    const pair: any = [
      {
        signer: f.approval,
        signature: await accounts[6]!.signTypedData(canonical.typedData as any),
      },
      { signer: root.address, signature: await root.signTypedData(canonical.typedData as any) },
    ];
    const call = prepareConsensusCall(
      f.d,
      canonical.summary,
      route,
      pkg,
      pair,
      f.execution,
      (await pc.getBlock()).timestamp,
    );
    await simulate(pc, f.d, call);
    await tx(f.execution, authorityAbi, 'execute', [f.addr.AtomCore, call.data], wallets[6]);
    const atom = await readAtom(
      pc,
      f.d,
      { chainId: 31337n, atomCore: f.addr.AtomCore, atomId: id },
      { blockTag: 'latest' },
    );
    expect(atom.receipt.route).toBe(route + 5);
    expect(atom.receipt.finalizedBy.toLowerCase()).toBe(f.execution.toLowerCase());
  },
);

it('C5 stale-phase independent award auto-advances exactly at Tn+14 days and charges 15%', async () => {
  const id = await disputed(f),
    pkg = await decisionPackage(id);
  const summary = await pc.readContract({
    address: f.addr.ArbitrationCaseManager,
    abi: abis.ArbitrationCaseManager,
    functionName: 'caseSummary',
    args: [id],
  });
  await warp(summary.awardEligibleAt);
  const canonical = await canonicalDecisionData(pc, f.d, id, pkg);
  const proof = encodeAwardProof([
    {
      signer: accounts[3]!.address,
      signature: await accounts[3]!.signTypedData(canonical.typedData as any),
    },
    {
      signer: accounts[4]!.address,
      signature: await accounts[4]!.signTypedData(canonical.typedData as any),
    },
  ]);
  const result = await execute(
    f,
    prepareAwardCall(
      f.d,
      canonical.summary,
      pkg,
      proof,
      accounts[9]!.address,
      (await pc.getBlock()).timestamp,
    ),
    wallets[9],
  );
  expect(result.atom?.receipt.route).toBe(9);
  expect(result.atom?.receipt.finalizedBy).toBe(accounts[9]!.address);
  const finalized = result.events.find((e) => e.eventName === 'AtomFinalized')!;
  expect(finalized.args.heldDisputeFee).toBe(1500n);
  expect(finalized.args.companyFee).toBe(0n);
  const after = await pc.readContract({
    address: f.addr.ArbitrationCaseManager,
    abi: abis.ArbitrationCaseManager,
    functionName: 'caseSummary',
    args: [id],
  });
  expect(after.phase).toBe(3);
  expect(after.traceSequence).toBe(3n);
  expect(after.firstSigner).toBe(zeroAddress);
});

it('C4 executor uses the clone as payer/delegate; refund never restores spend and revoked sessions can sweep', async () => {
  const salt = hash('executor-user-salt');
  const predicted = predictExecutor(
    f.addr.SessionExecutorFactory,
    f.addr.SessionExecutor,
    executorSalt(accounts[1]!.address, accounts[6]!.address, f.addr.SIN, salt),
  );
  const t = terms(f, { delegate: predicted });
  const id = sessionId(31337n, f.addr.DelegationManager, t, 0n, 0n);
  expect(hashTerms(t)).toBe(
    await pc.readContract({
      address: f.addr.DelegationManager,
      abi: abis.DelegationManager,
      functionName: 'hashTerms',
      args: [t],
    }),
  );
  await execute(f, prepareSession(f.d, t, accounts[1]!.address, (await pc.getBlock()).timestamp));
  await execute(
    f,
    prepareCall(
      f.d,
      'SessionExecutorFactory',
      'createExecutor',
      [id, accounts[6]!.address, f.addr.SIN, salt],
      accounts[1]!.address,
    ),
  );
  const bound = await bindExecutor(pc, f.d, predicted);
  await execute(
    f,
    fundExecutorCall(bound, 10006n, accounts[1]!.address),
    wallets[1],
    bound.deployment,
  );
  const intent = await input(f, { intent: { payer: predicted } });
  const prepared = await prepareExecutorCreation(pc, bound, intent, accounts[6]!.address);
  const result = await execute(f, prepared.call, wallets[6], bound.deployment);
  expect(result.atom?.state).toBe(0);
  expect(
    await pc.readContract({
      address: f.addr.SIN,
      abi: abis.SIN,
      functionName: 'allowance',
      args: [predicted, f.addr.EscrowVault],
    }),
  ).toBe(0n);
  await execute(
    f,
    prepareCall(f.d, 'AtomCore', 'cancelPending', [prepared.predictedAtomId], accounts[1]!.address),
  );
  expect(
    await pc.readContract({
      address: f.addr.DelegationManager,
      abi: abis.DelegationManager,
      functionName: 'lifetimeSpent',
      args: [id],
    }),
  ).toBe(10001n);
  await execute(f, prepareCall(f.d, 'DelegationManager', 'revokeAll', [], accounts[1]!.address));
  const revoked = await bindExecutor(pc, f.d, predicted);
  expect(revoked.active).toBe(false);
  await execute(
    f,
    sweepExecutorCall(revoked, accounts[1]!.address),
    wallets[1],
    revoked.deployment,
  );
  expect(
    await pc.readContract({
      address: f.addr.SIN,
      abi: abis.SIN,
      functionName: 'balanceOf',
      args: [predicted],
    }),
  ).toBe(0n);
});

it('C4 seller delegated acceptance spends zero and preserves Seller-root payment', async () => {
  const t = terms(f, { root: accounts[2]!.address, actionMask: 6n, minGrossValue: 1n });
  const sid = sessionId(31337n, f.addr.DelegationManager, t, 0n, 0n);
  await execute(
    f,
    prepareSession(f.d, t, accounts[2]!.address, (await pc.getBlock()).timestamp),
    wallets[2],
  );
  const id = await create(f);
  await execute(
    f,
    prepareCall(f.d, 'AtomCore', 'acceptOriginalWithSession', [id, sid], accounts[6]!.address),
    wallets[6],
  );
  expect(
    await pc.readContract({
      address: f.addr.DelegationManager,
      abi: abis.DelegationManager,
      functionName: 'lifetimeSpent',
      args: [sid],
    }),
  ).toBe(0n);
  await execute(f, prepareCall(f.d, 'AtomCore', 'confirmCompletion', [id], accounts[1]!.address));
  expect(
    await pc.readContract({
      address: f.addr.SIN,
      abi: abis.SIN,
      functionName: 'balanceOf',
      args: [accounts[2]!.address],
    }),
  ).toBe(9851n);
});

it('C1/C5 contract-root admission uses its own ACM-context proof and optional receipt needs no receiver hook', async () => {
  const root = await authority(accounts[1]!.address);
  const data: any = await input(f, {
    dispute: true,
    intent: { rootBuyer: root, refundBeneficiary: root, payer: accounts[1]!.address },
  });
  const intentData = {
    domain: { name: 'ATP', version: '2.4.0', chainId: 31337n, verifyingContract: f.addr.AtomCore },
    types: { AtomIntent: (await import('../../src/generated.js')).schemas.AtomIntent },
    primaryType: 'AtomIntent',
    message: data.intent,
  };
  data.buyerSignature = await accounts[1]!.signTypedData(intentData as any);
  data.buyerRootProof = await accounts[1]!.signTypedData(
    rootEligibilityTypedData(f.d, data.intent) as any,
  );
  const prepared = await prepareCreation(pc, f.d, data, accounts[1]!.address);
  await execute(f, prepared.approval);
  await execute(f, prepared.call);
  await execute(
    f,
    prepareCall(
      f.d,
      'AtomCore',
      'acceptOriginal',
      [prepared.predictedAtomId],
      accounts[2]!.address,
    ),
    wallets[2],
  );
  const completion = prepareCall(
    f.d,
    'AtomCore',
    'confirmCompletion',
    [prepared.predictedAtomId],
    root,
  );
  await tx(root, authorityAbi, 'execute', [f.addr.AtomCore, completion.data], wallets[1]);
  const claim = await prepareReceiptClaim(
    pc,
    f.d,
    { chainId: 31337n, atomCore: f.addr.AtomCore, atomId: prepared.predictedAtomId },
    accounts[9]!.address,
  );
  if (claim.status !== 'prepared') throw new Error('Expected claim');
  await execute(f, claim.call, wallets[9]);
  expect(
    (
      await pc.readContract({
        address: f.addr.ATPReceipt,
        abi: abis.ATPReceipt,
        functionName: 'ownerOf',
        args: [BigInt(prepared.predictedAtomId)],
      })
    ).toLowerCase(),
  ).toBe(root.toLowerCase());
});

it('C2 existing Atom reads and settles on snapshotted config after a new config activates', async () => {
  const id = await create(f);
  const policy = await deploy('SettlementFeePolicy', [
    accounts[0]!.address,
    accounts[0]!.address,
    f.addr.EscrowVault,
    f.addr.SIN,
    accounts[7]!.address,
    accounts[8]!.address,
    accounts[9]!.address,
  ]);
  const engine = await deploy('SettlementEngine', [
    accounts[0]!.address,
    f.addr.AtomCore,
    f.addr.EscrowVault,
    f.addr.AssetRegistry,
    policy,
  ]);
  const next = { ...f.cfg, feePolicy: policy, settlementEngine: engine },
    nextId = configId(31337n, f.addr.AtomCore, next);
  await tx(f.addr.ProtocolConfigRegistry, abis.ProtocolConfigRegistry, 'registerConfig', [next]);
  await tx(f.addr.ProtocolConfigRegistry, abis.ProtocolConfigRegistry, 'activateConfig', [nextId]);
  expect((await verifyDeployment(pc, f.d, { blockTag: 'latest' })).config.status).toBe(2);
  const result = await execute(
    f,
    prepareCall(f.d, 'AtomCore', 'cancelPending', [id], accounts[1]!.address),
  );
  expect(result.atom?.outcome).toBe(4);
  await expect(prepareCreation(pc, f.d, await input(f), accounts[1]!.address)).rejects.toThrow(
    /inactive/,
  );
});
