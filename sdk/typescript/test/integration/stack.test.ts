import { beforeAll, beforeEach, expect, it } from 'vitest';
import {
  encodeAbiParameters,
  encodeFunctionData,
  getAddress,
  hashTypedData,
  keccak256,
  toFunctionSelector,
  zeroAddress,
  zeroHash,
} from 'viem';
import type { Hex } from 'viem';
import { abis } from '../../src/generated.js';
import { createAtpClient } from '../../src/client.js';
import { FeeKind, FinalizationRoute } from '../../src/constants.js';
import {
  hashStruct,
  atomId,
  assetId,
  configId,
  PROTOCOL_VERSION,
  SIGNING_VERSION,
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
  stablecoin,
  stablecoinAbi,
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
  expect(prepared.typedData.domain.version).toBe(SIGNING_VERSION);
  expect(hashTypedData(prepared.typedData)).toBe(digest);
  expect(prepared.predictedAtomId).toBe(
    await pc.readContract({
      address: f.addr.IntentValidator,
      abi: abis.IntentValidator,
      functionName: 'atomIdFor',
      args: [f.addr.AtomCore, accounts[1]!.address, data.intent.intentSalt],
    }),
  );
  expect(configId(31337n, f.addr.AtomCore, f.cfg, PROTOCOL_VERSION)).toBe(f.d.configId);
});

it.each(['manual', 'timeout'] as const)(
  'pays elected SIN or the stablecoin fallback on %s completion',
  async (completion) => {
    const token = await stablecoin(f);
    const seller = accounts[2]!.address;
    const keeper = accounts[6]!.address;
    const atp = createAtpClient({ publicClient: pc, deployment: f.d });
    const live = { blockTag: 'latest' } as const;
    const terms = { intent: { settlementToken: token } };
    const fundedId = await activate(f, terms);
    const fallbackId = await activate(f, terms);
    const funded = { chainId: 31337n, atomCore: f.addr.AtomCore, atomId: fundedId };
    const fallback = { ...funded, atomId: fallbackId };
    const expires = (await pc.getBlock()).timestamp + 7200n;
    await tx(f.addr.SettlementFeePolicy, abis.SettlementFeePolicy, 'setSinRatePublisher', [
      token,
      keeper,
    ]);
    await tx(
      f.addr.SettlementFeePolicy,
      abis.SettlementFeePolicy,
      'publishSinRate',
      [token, 7n, 4n, expires],
      wallets[6],
    );
    await tx(f.addr.SIN, abis.SIN, 'transfer', [seller, 263n], wallets[1]);

    const offer = await atp.read.sinFee(funded, live);
    if (offer.status !== 'available') throw new Error('Expected ATP 2.5 SIN support');
    expect(offer).toMatchObject({
      eligible: true,
      canElect: true,
      settlementToken: getAddress(token),
      sinToken: getAddress(f.addr.SIN),
      spender: getAddress(f.addr.SettlementEngine),
      quote: { stableBasis: 150n, amount: 263n, companyFee: 131n, ecosystemFee: 132n },
    });
    await expect(atp.prepare.sinFeeElection(funded, keeper, 263n, expires)).rejects.toThrow(
      /root seller/,
    );
    const approval = await atp.prepare.sinFeeApproval(funded, seller, { increaseBy: 263n });
    expect(approval).toMatchObject({
      to: getAddress(f.addr.SIN),
      args: [getAddress(f.addr.SettlementEngine), 263n],
    });
    await execute(f, approval, wallets[2]);
    for (const locator of [funded, fallback]) {
      const election = await atp.prepare.sinFeeElection(locator, seller, 263n, expires);
      await execute(f, election, wallets[2]);
      expect(await atp.read.sinFee(locator, live)).toMatchObject({
        election: { maxSinFee: 263n, validUntil: expires },
      });
    }

    if (completion === 'timeout') await warp((await pc.getBlock()).timestamp + 3600n);
    for (const [locator, usedSin] of [
      [funded, true],
      [fallback, false],
    ] as const) {
      const result =
        completion === 'manual'
          ? await execute(
              f,
              atp.prepare.call(
                'AtomCore',
                'confirmCompletion',
                [locator.atomId],
                accounts[1]!.address,
              ),
            )
          : await execute(
              f,
              atp.prepare.call('TimeExecutor', 'execute', [locator.atomId], keeper),
              wallets[6],
            );
      expect(result.events.map((event) => event.eventName)).toContain(
        usedSin ? 'SinSaleFeePaid' : 'SinSaleFeeFallback',
      );
      const company = usedSin ? 131n : 125n;
      const ecosystem = usedSin ? 132n : 125n;
      const feeToken = getAddress(usedSin ? f.addr.SIN : token);
      const observed = await atp.read.sinFee(locator, live);
      expect(observed).toMatchObject({
        canElect: false,
        atom: {
          receipt: {
            route:
              completion === 'manual'
                ? FinalizationRoute.BUYER_COMPLETION_ROOT
                : FinalizationRoute.ACTIVE_TIMEOUT,
          },
        },
        ordinaryClaims: {
          company: {
            token: feeToken,
            amount: company,
            recipient: accounts[7]!.address,
            claimed: false,
          },
          ecosystem: {
            token: feeToken,
            amount: ecosystem,
            recipient: accounts[8]!.address,
            claimed: false,
          },
        },
      });
      const claim = await atp.prepare.feeClaim(locator, FeeKind.COMPANY, keeper);
      expect(claim.claim).toMatchObject({ token: feeToken, amount: company });
      await execute(f, claim.call, wallets[6]);
      expect(await atp.read.sinFee(locator, live)).toMatchObject({
        ordinaryClaims: { company: { claimed: true }, ecosystem: { claimed: false } },
      });
    }
    expect(
      await pc.readContract({
        address: token,
        abi: stablecoinAbi,
        functionName: 'balanceOf',
        args: [seller],
      }),
    ).toBe(19752n);
  },
);

it('a further elected Atom keeps the shared SIN allowance funding the earlier one', async () => {
  const token = await stablecoin(f);
  const seller = accounts[2]!.address;
  const keeper = accounts[6]!.address;
  const atp = createAtpClient({ publicClient: pc, deployment: f.d });
  const live = { blockTag: 'latest' } as const;
  const terms = { intent: { settlementToken: token } };
  const first = { chainId: 31337n, atomCore: f.addr.AtomCore, atomId: await activate(f, terms) };
  const second = { ...first, atomId: await activate(f, terms) };
  const expires = (await pc.getBlock()).timestamp + 7200n;
  await tx(f.addr.SettlementFeePolicy, abis.SettlementFeePolicy, 'setSinRatePublisher', [
    token,
    keeper,
  ]);
  await tx(
    f.addr.SettlementFeePolicy,
    abis.SettlementFeePolicy,
    'publishSinRate',
    [token, 7n, 4n, expires],
    wallets[6],
  );
  // The Seller holds enough SIN for both Atoms' fees.
  await tx(f.addr.SIN, abis.SIN, 'transfer', [seller, 2n * 263n], wallets[1]);
  const allowance = () =>
    pc.readContract({
      address: f.addr.SIN,
      abi: abis.SIN,
      functionName: 'allowance',
      args: [seller, f.addr.SettlementEngine],
    });

  // The README flow, once per Atom: approve this Atom's quoted fee, then elect it.
  for (const locator of [first, second]) {
    const fee = await atp.read.sinFee(locator, live);
    if (fee.status !== 'available' || !fee.quote) throw new Error('Expected a live SIN quote');
    const cap = fee.quote.amount;
    expect(cap).toBe(263n);
    const approval = await atp.prepare.sinFeeApproval(locator, seller, { increaseBy: cap });
    await execute(f, approval, wallets[2]);
    await execute(f, await atp.prepare.sinFeeElection(locator, seller, cap, expires), wallets[2]);
  }
  // Electing the second Atom left the first Atom's authority in place.
  expect(await allowance()).toBe(2n * 263n);
  // Only an explicit revoke lowers the shared allowance; a bare amount is refused.
  expect((await atp.prepare.sinFeeApproval(first, seller, { revoke: true })).args).toEqual([
    getAddress(f.addr.SettlementEngine),
    0n,
  ]);
  await expect(atp.prepare.sinFeeApproval(first, seller, 263n as any)).rejects.toThrow(
    /increaseBy/,
  );
  await expect(atp.prepare.sinFeeApproval(first, seller, { increaseBy: 0n })).rejects.toThrow(
    /positive/,
  );
  await expect(
    atp.prepare.sinFeeApproval(first, seller, { increaseBy: 1n, revoke: true } as any),
  ).rejects.toThrow(/increaseBy/);

  // No generic or hand-built approval can lower the shared 526 to one Atom's 263.
  const engine = getAddress(f.addr.SettlementEngine);
  const codeOf = async (run: () => unknown) => {
    try {
      await run();
      return null;
    } catch (error: any) {
      return error.code ?? error.message;
    }
  };
  expect(await codeOf(() => atp.prepare.approval(f.addr.SIN, engine, 263n, seller))).toBe(
    'UNSAFE_APPROVAL',
  );
  const lower = (call: any, basis?: unknown) => {
    const { sinAllowance: _basis, ...bare } = call;
    return {
      ...bare,
      ...(basis === undefined ? {} : { sinAllowance: basis }),
      args: [engine, 263n],
      data: encodeFunctionData({ abi: abis.SIN, functionName: 'approve', args: [engine, 263n] }),
    };
  };
  const legit = await atp.prepare.sinFeeApproval(first, seller, { increaseBy: 1n });
  expect(legit.args).toEqual([engine, 527n]);
  for (const forged of [
    lower(legit),
    lower(legit, legit.sinAllowance),
    lower(legit, { from: 0n, increaseBy: 263n }),
  ])
    expect(await codeOf(() => simulate(pc, f.d, forged as any))).toBe('UNSAFE_APPROVAL');
  expect(await allowance()).toBe(2n * 263n);
  // The generic path still prepares and simulates the exact Vault approval.
  const vaultApproval = atp.prepare.approval(token, f.addr.EscrowVault, 1n, accounts[1]!.address);
  expect((await simulate(pc, f.d, vaultApproval)).call.args).toEqual([f.addr.EscrowVault, 1n]);

  for (const locator of [first, second]) {
    const result = await execute(
      f,
      atp.prepare.call('AtomCore', 'confirmCompletion', [locator.atomId], accounts[1]!.address),
    );
    const names = result.events.map((event) => event.eventName);
    expect(names).toContain('SinSaleFeePaid');
    expect(names).not.toContain('SinSaleFeeFallback');
  }
  expect(
    await pc.readContract({
      address: f.addr.SIN,
      abi: abis.SIN,
      functionName: 'balanceOf',
      args: [seller],
    }),
  ).toBe(0n);
  expect(await allowance()).toBe(0n);
});

it('refuses a SIN allowance increase prepared before an earlier one confirmed', async () => {
  const token = await stablecoin(f);
  const seller = accounts[2]!.address;
  const atp = createAtpClient({ publicClient: pc, deployment: f.d });
  const terms = { intent: { settlementToken: token } };
  const first = { chainId: 31337n, atomCore: f.addr.AtomCore, atomId: await activate(f, terms) };
  const second = { ...first, atomId: await activate(f, terms) };
  const engine = getAddress(f.addr.SettlementEngine);
  const allowance = () =>
    pc.readContract({
      address: f.addr.SIN,
      abi: abis.SIN,
      functionName: 'allowance',
      args: [seller, f.addr.SettlementEngine],
    });
  // Both increases are prepared from the same observed allowance, before either is mined.
  const early = await atp.prepare.sinFeeApproval(first, seller, { increaseBy: 263n });
  const late = await atp.prepare.sinFeeApproval(second, seller, { increaseBy: 263n });
  expect(early.sinAllowance).toEqual({ from: 0n, increaseBy: 263n });
  expect(late.args).toEqual([engine, 263n]);
  await execute(f, early, wallets[2]);
  expect(await allowance()).toBe(263n);
  // Submitting the stale one would overwrite 263 with 263 instead of reaching 526.
  await expect(execute(f, late, wallets[2])).rejects.toMatchObject({
    code: 'ALLOWANCE_CHANGED',
    details: { expected: 0n, observed: 263n },
  });
  expect(await allowance()).toBe(263n);
  // Preparing it again starts from the confirmed allowance.
  const retried = await atp.prepare.sinFeeApproval(second, seller, { increaseBy: 263n });
  expect(retried.args).toEqual([engine, 526n]);
  await execute(f, retried, wallets[2]);
  expect(await allowance()).toBe(526n);
  // A revocation does not depend on the allowance it was prepared from.
  const revoke = await atp.prepare.sinFeeApproval(first, seller, { revoke: true });
  await execute(f, await atp.prepare.sinFeeApproval(first, seller, { increaseBy: 1n }), wallets[2]);
  await execute(f, revoke, wallets[2]);
  expect(await allowance()).toBe(0n);
});

it('handles optional rate and publisher readback independently and propagates RPC failures', async () => {
  const token = await stablecoin(f);
  const atomId = await activate(f, { intent: { settlementToken: token } });
  const locator = { chainId: 31337n, atomCore: f.addr.AtomCore, atomId };
  const seller = accounts[2]!.address;
  const expiry = (await pc.getBlock()).timestamp + 7200n;
  const rateSelector = toFunctionSelector('sinRates(address)');
  const publisherSelector = toFunctionSelector('sinRatePublisher(address)');
  const words = [{ type: 'uint256' }, { type: 'uint256' }, { type: 'uint256' }] as const;
  let rateReadback: Hex | Error = encodeAbiParameters(words, [7n, 4n, expiry]);
  const wrapped = {
    ...pc,
    request: (async (request: { method: string; params?: readonly [{ data?: Hex }] }) => {
      const selector = request.method === 'eth_call' && request.params?.[0]?.data?.slice(0, 10);
      if (selector === publisherSelector) throw new Error('execution reverted');
      if (selector === rateSelector) {
        if (rateReadback instanceof Error) throw rateReadback;
        return rateReadback;
      }
      return pc.request(request as Parameters<typeof pc.request>[0]);
    }) as typeof pc.request,
  };
  const atp = createAtpClient({ publicClient: wrapped, deployment: f.d });
  const live = { blockTag: 'latest' } as const;
  expect(await atp.read.sinFee(locator, live)).toMatchObject({
    rate: { publisher: undefined, numerator: 7n, denominator: 4n, validUntil: expiry },
    quote: { amount: 263n },
  });

  for (const malformed of [
    '0x' as const,
    encodeAbiParameters(words, [1n << 64n, 4n, expiry]),
    new Error('execution reverted'),
  ]) {
    rateReadback = malformed;
    expect(await atp.read.sinFee(locator, live)).toMatchObject({
      status: 'available',
      canElect: true,
      rate: undefined,
      quote: undefined,
    });
  }
  expect((await atp.prepare.sinFeeApproval(locator, seller, { increaseBy: 263n })).args).toEqual([
    getAddress(f.addr.SettlementEngine),
    263n,
  ]);
  rateReadback = new Error('provider down');
  await expect(atp.read.sinFee(locator, live)).rejects.toMatchObject({ code: 'RPC_ERROR' });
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
  const token = await stablecoin(f);
  const id = await create(f, { intent: { settlementToken: token } });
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
    nextId = configId(31337n, f.addr.AtomCore, next, PROTOCOL_VERSION);
  await tx(f.addr.ProtocolConfigRegistry, abis.ProtocolConfigRegistry, 'registerConfig', [next]);
  await tx(f.addr.ProtocolConfigRegistry, abis.ProtocolConfigRegistry, 'activateConfig', [nextId]);
  expect((await verifyDeployment(pc, f.d, { blockTag: 'latest' })).config.status).toBe(2);
  const atp = createAtpClient({ publicClient: pc, deployment: f.d });
  const locator = { chainId: 31337n, atomCore: f.addr.AtomCore, atomId: id };
  const approval = await atp.prepare.sinFeeApproval(locator, accounts[2]!.address, {
    increaseBy: 42n,
  });
  expect(approval.args).toEqual([getAddress(f.addr.SettlementEngine), 42n]);
  expect(() => atp.prepare.approval(f.addr.SIN, engine, 42n, accounts[2]!.address)).toThrow(
    /spender/,
  );
  const result = await execute(
    f,
    prepareCall(f.d, 'AtomCore', 'cancelPending', [id], accounts[1]!.address),
  );
  expect(result.atom?.outcome).toBe(4);
  await expect(prepareCreation(pc, f.d, await input(f), accounts[1]!.address)).rejects.toThrow(
    /inactive/,
  );
});
