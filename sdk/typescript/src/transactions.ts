import { decodeEventLog, decodeFunctionResult, encodeFunctionData, zeroHash } from 'viem';
import type {
  Abi,
  Address,
  ContractFunctionArgs,
  ContractFunctionName,
  Hex,
  Log,
  PublicClient,
  WalletClient,
} from 'viem';
import { abis } from './generated.js';
import type { AssetPolicy, AtomIntent, ResolutionPolicy, TimePolicy } from './model.js';
import {
  atomId,
  hashStruct,
  LEGACY_PROTOCOL_VERSION,
  PROTOCOL_VERSION,
  typedData,
} from './hashing.js';
import { address, equalAddress, hex, requireCondition, uint } from './validation.js';
import { assertAdmittedFeeSnapshot } from './fees.js';
import { AtpError, asAtpError } from './errors.js';
import {
  authorityEndpointsAt,
  binding,
  callAt,
  canonicalAssetIdAt,
  confirmObservation,
  rawRequest,
  readAtom,
  verifyDeployment,
} from './read.js';
import type { Deployment, ModuleName, Observation, ReadOptions } from './read.js';

export const publicActions = {
  AtomCore: [
    'createAndEscrow',
    'acceptOriginal',
    'proposeRevision',
    'acceptRevision',
    'cancelPending',
    'confirmCompletion',
    'openDispute',
    'executeTimeout',
    'createAndEscrowWithSession',
    'acceptOriginalWithSession',
    'proposeRevisionWithSession',
    'acceptRevisionWithSession',
    'confirmCompletionWithSession',
    'finalizeDisputeByConsensus',
    'finalizeDisputeByAward',
  ],
  ArbitrationCaseManager: ['advanceCase', 'submitFilingNotice', 'attestFiling'],
  DelegationManager: ['createSession', 'revokeSession', 'revokeAll'],
  SessionExecutorFactory: ['createExecutor'],
  SessionExecutor: ['executeCreate', 'sweepToRoot'],
  AssetRegistry: ['createAsset', 'increaseInventory'],
  TimeExecutor: ['execute', 'executeBatch'],
  EscrowVault: ['claimFee'],
  SettlementEngine: ['setSinFeeElection'],
  ATPReceipt: ['claim'],
  ATPMetadataRegistry: ['publish'],
} as const;
export type ActionModule = keyof typeof publicActions;
export type ActionName<M extends ActionModule> = Extract<
  (typeof publicActions)[M][number],
  ContractFunctionName<(typeof abis)[M], 'nonpayable' | 'payable'>
>;
/**
 * What a SIN fee approval was computed from: the Seller's allowance for the SettlementEngine
 * when it was prepared, and either the increase on top of it or an explicit revocation.
 */
export type SinAllowanceBasis =
  | { readonly from: bigint; readonly increaseBy: bigint; readonly revoke?: never }
  | { readonly from: bigint; readonly revoke: true; readonly increaseBy?: never };
export type PreparedCall = Readonly<{
  module: ModuleName | 'ERC20';
  functionName: string;
  args: readonly unknown[];
  chainId: bigint;
  configId: Hex;
  to: Address;
  account: Address;
  data: Hex;
  value: 0n;
  /** Present only on a SIN fee approval of the SettlementEngine. */
  sinAllowance?: SinAllowanceBasis;
}>;
function freezeDeep<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const item of Object.values(value)) freezeDeep(item);
    Object.freeze(value);
  }
  return value;
}
function encodedCall(
  deployment: Deployment,
  module: ModuleName | 'ERC20',
  abi: Abi,
  functionName: string,
  args: readonly unknown[],
  to: Address,
  account: Address,
  sinAllowance?: SinAllowanceBasis,
): PreparedCall {
  address(to, true);
  address(account, true);
  uint(deployment.chainId);
  hex(deployment.configId, 32);
  const cloned = structuredClone(args);
  return freezeDeep({
    module,
    functionName,
    args: cloned,
    chainId: deployment.chainId,
    configId: deployment.configId,
    to,
    account,
    data: encodeFunctionData({ abi, functionName, args: cloned }),
    value: 0n,
    ...(sinAllowance === undefined ? {} : { sinAllowance: structuredClone(sinAllowance) }),
  });
}
export function prepareCall<M extends ActionModule, F extends ActionName<M>>(
  deployment: Deployment,
  module: M,
  name: F,
  args: ContractFunctionArgs<(typeof abis)[M], 'nonpayable' | 'payable', F>,
  account: Address,
): PreparedCall {
  const allowed = (publicActions as Record<string, readonly string[]>)[module];
  requireCondition(allowed?.includes(name), 'Not an allowed public action');
  if (module === 'SettlementEngine')
    requireCondition(
      deployment.protocolVersion !== LEGACY_PROTOCOL_VERSION,
      'SIN fee election requires ATP 2.5',
    );
  return encodedCall(
    deployment,
    module,
    abis[module],
    name,
    args as readonly unknown[],
    binding(deployment, module).address,
    account,
  );
}
const MAX_UINT256 = (1n << 256n) - 1n;
function isPinned(deployment: Deployment, module: ModuleName, target: unknown): boolean {
  return (
    deployment.modules[module] !== undefined &&
    equalAddress(target as Address, binding(deployment, module).address)
  );
}
function unsafeEngineApproval(): never {
  throw new AtpError(
    'UNSAFE_APPROVAL',
    "The Seller's SIN allowance for the SettlementEngine is shared by all its Atoms and may " +
      'only change through prepare.sinFeeApproval, not a generic spender approval',
  );
}
/**
 * Prepares an exact ERC20 approval of the pinned EscrowVault, as an Atom's payer needs before
 * escrow. No other spender is accepted. The SettlementEngine's SIN allowance is shared by all of
 * the Seller's Atoms and changes only through prepareSinFeeApproval, so an engine spender is
 * refused with UNSAFE_APPROVAL.
 */
export function approvalCall(
  deployment: Deployment,
  token: Address,
  spender: Address,
  amount: bigint,
  owner: Address,
): PreparedCall {
  address(token, true);
  uint(amount);
  if (isPinned(deployment, 'SettlementEngine', spender)) unsafeEngineApproval();
  requireCondition(
    isPinned(deployment, 'EscrowVault', spender),
    'ERC20 spender must be the pinned Vault',
  );
  return encodedCall(deployment, 'ERC20', abis.SIN, 'approve', [spender, amount], token, owner);
}
/** The allowance total a SIN fee approval sets: the basis plus the increase, or zero. */
export function sinAllowanceTotal(basis: SinAllowanceBasis): bigint {
  uint(basis.from);
  if (basis.revoke === true) return 0n;
  uint(basis.increaseBy);
  requireCondition(basis.increaseBy > 0n, 'SIN allowance increase must be positive');
  const total = basis.from + basis.increaseBy;
  return total > MAX_UINT256 ? MAX_UINT256 : total;
}
/**
 * Prepares the Seller's approval of the pinned SettlementEngine for the pinned SIN. The amount
 * is derived from `basis`, never supplied, so it can only add to the allowance it was computed
 * from or, with `revoke`, set it to zero. Use prepareSinFeeApproval, which reads the basis.
 */
export function sinFeeApprovalCall(
  deployment: Deployment,
  token: Address,
  spender: Address,
  basis: SinAllowanceBasis,
  owner: Address,
): PreparedCall {
  checkSinApprovalTarget(deployment, token, spender);
  return encodedCall(
    deployment,
    'ERC20',
    abis.SIN,
    'approve',
    [spender, sinAllowanceTotal(basis)],
    token,
    owner,
    basis,
  );
}
function checkSinApprovalTarget(deployment: Deployment, token: Address, spender: Address) {
  address(token, true);
  requireCondition(
    deployment.protocolVersion !== LEGACY_PROTOCOL_VERSION,
    'SIN fee approval requires ATP 2.5',
  );
  requireCondition(
    isPinned(deployment, 'SettlementEngine', spender) && isPinned(deployment, 'SIN', token),
    'SIN fee approval must name the pinned SIN and the pinned SettlementEngine',
  );
}
/** A prepared approval is either the exact Vault approval or a basis-derived SIN fee approval. */
function checkApprovalCall(deployment: Deployment, call: PreparedCall) {
  const [spender, amount] = call.args as [Address, bigint];
  if (isPinned(deployment, 'EscrowVault', spender)) {
    requireCondition(call.sinAllowance === undefined, 'Vault approval carries no SIN basis');
    return;
  }
  if (!isPinned(deployment, 'SettlementEngine', spender))
    throw new Error('ERC20 spender must be the pinned Vault');
  checkSinApprovalTarget(deployment, call.to, spender);
  if (call.sinAllowance === undefined || amount !== sinAllowanceTotal(call.sinAllowance))
    unsafeEngineApproval();
}
function checkPrepared(deployment: Deployment, call: PreparedCall) {
  requireCondition(
    call.chainId === deployment.chainId &&
      call.configId === deployment.configId &&
      call.value === 0n,
    'Prepared context changed',
  );
  if (call.module === 'ERC20') {
    requireCondition(
      ['approve', 'transfer'].includes(call.functionName) && call.args.length === 2,
      'Only explicit token action allowed',
    );
    address(call.args[0]);
    uint(call.args[1]);
    if (call.functionName === 'approve') checkApprovalCall(deployment, call);
    else
      requireCondition(
        equalAddress(call.args[0], binding(deployment, 'SessionExecutor').address),
        'Wrong token action target',
      );
  } else {
    const allowed = (publicActions as Record<string, readonly string[]>)[call.module];
    requireCondition(allowed?.includes(call.functionName), 'Not an allowed public action');
    requireCondition(
      equalAddress(binding(deployment, call.module).address, call.to),
      'Target changed',
    );
  }
  const abi: Abi = call.module === 'ERC20' ? abis.SIN : abis[call.module];
  requireCondition(
    encodeFunctionData({ abi, functionName: call.functionName, args: call.args }) === call.data,
    'Calldata changed',
  );
}
/**
 * Verifies a prepared call against the pinned deployment. With `preflight` (simulation before a
 * submission), a SIN fee approval must also not lower the Seller's current shared allowance
 * unless it is an explicit revocation, and an increase must still start from the allowance it
 * was computed from (ALLOWANCE_CHANGED otherwise).
 */
async function verifyPreparedCall(
  client: PublicClient,
  deployment: Deployment,
  call: PreparedCall,
  preflight: boolean,
) {
  checkPrepared(deployment, call);
  const { config, protocolVersion, observation } = await verifyDeployment(client, deployment, {
    blockTag: 'latest',
  });
  const isEngineApproval =
    call.module === 'ERC20' &&
    call.functionName === 'approve' &&
    !equalAddress(call.args[0] as Address, config.escrowVault);
  if (isEngineApproval || call.module === 'SettlementEngine')
    requireCondition(protocolVersion === PROTOCOL_VERSION, 'Optional SIN fees require ATP 2.5');
  if (isEngineApproval) {
    const sinToken = (await callAt(
      client,
      binding(deployment, 'SettlementFeePolicy').address,
      abis.SettlementFeePolicy,
      'sinToken',
      [],
      observation,
    )) as Address;
    requireCondition(
      equalAddress(call.to, sinToken),
      'SIN token differs from snapshotted fee policy',
    );
    if (preflight && call.sinAllowance?.revoke !== true) {
      const current = (await callAt(
        client,
        call.to,
        abis.SIN,
        'allowance',
        [call.account, call.args[0]],
        observation,
      )) as bigint;
      if ((call.args[1] as bigint) < current) unsafeEngineApproval();
      // Two increases prepared from the same allowance would otherwise overwrite each other.
      if (call.sinAllowance !== undefined && call.sinAllowance.from !== current)
        throw new AtpError(
          'ALLOWANCE_CHANGED',
          'The SIN allowance changed after this approval was prepared; prepare it again',
          undefined,
          { expected: call.sinAllowance.from, observed: current },
        );
    }
  }
  return observation;
}
export type DecodedEvent = {
  module: ModuleName;
  eventName: string;
  args: Record<string, unknown>;
  logIndex: number | null;
  emitter: Address;
};
export function decodeEvents(
  deployment: Deployment,
  logs: readonly Pick<Log, 'address' | 'data' | 'topics' | 'logIndex' | 'removed'>[],
): DecodedEvent[] {
  const result: DecodedEvent[] = [];
  for (const log of logs) {
    if (log.removed || log.topics.length === 0) continue;
    for (const [name, module] of Object.entries(deployment.modules)) {
      if (!module || !equalAddress(module.address, log.address)) continue;
      try {
        const decoded = decodeEventLog({
          abi: abis[name as ModuleName],
          data: log.data,
          topics: log.topics,
          strict: true,
        });
        result.push({
          module: name as ModuleName,
          eventName: decoded.eventName as string,
          args: decoded.args as Record<string, unknown>,
          logIndex: log.logIndex,
          emitter: log.address,
        });
        break;
      } catch {
        /* Logs from a known emitter may contain another interface's event. */
      }
    }
  }
  return result;
}
export function timeoutResults(
  deployment: Deployment,
  logs: readonly Pick<Log, 'address' | 'data' | 'topics' | 'logIndex' | 'removed'>[],
) {
  return decodeEvents(deployment, logs)
    .filter((x) => x.module === 'TimeExecutor' && x.eventName === 'TimeoutExecutionResult')
    .map((x) => ({
      atomId: x.args.atomId as Hex,
      caller: x.args.caller as Address,
      success: x.args.success as boolean,
      finalized: x.args.finalized as boolean,
      revertData: x.args.revertData as Hex,
      logIndex: x.logIndex,
    }));
}
export type Simulation = Readonly<{
  call: PreparedCall;
  result: unknown;
  observation: Observation;
}>;
const simulations = new WeakMap<Simulation, { client: PublicClient; deployment: Deployment }>();
export async function simulate(
  client: PublicClient,
  deployment: Deployment,
  call: PreparedCall,
): Promise<Simulation> {
  const pinned = freezeDeep(structuredClone(deployment));
  const draft = freezeDeep(structuredClone(call));
  const observation = await verifyPreparedCall(client, pinned, draft, true);
  try {
    const response = await rawRequest(client, 'eth_call', [
      { from: draft.account, to: draft.to, data: draft.data, value: '0x0' },
      { blockHash: observation.blockHash, requireCanonical: true },
    ]);
    hex(response);
    const abi: Abi = draft.module === 'ERC20' ? abis.SIN : abis[draft.module];
    const result =
      response !== '0x'
        ? decodeFunctionResult({ abi, functionName: draft.functionName, data: response })
        : undefined;
    await confirmObservation(client, observation);
    if (BigInt(await client.getChainId()) !== pinned.chainId)
      throw new AtpError('CHAIN_MISMATCH', 'Chain changed during simulation');
    const simulation = Object.freeze({ call: draft, result, observation });
    simulations.set(simulation, { client, deployment: pinned });
    return simulation;
  } catch (error) {
    throw asAtpError(error);
  }
}
export type Submitted = Readonly<{ status: 'submitted'; hash: Hex; call: PreparedCall }>;
export async function write(simulation: Simulation, wallet: WalletClient): Promise<Submitted> {
  const context = simulations.get(simulation);
  requireCondition(context, 'Simulation must be created by this SDK');
  const call = simulation.call;
  if (BigInt(await wallet.getChainId()) !== call.chainId)
    throw new AtpError('CHAIN_MISMATCH', 'Wallet chain changed');
  const selected = wallet.account?.address ?? (await wallet.getAddresses())[0];
  if (!selected || !equalAddress(selected, call.account))
    throw new AtpError('INVALID_INPUT', 'Wallet account changed');
  await simulate(context.client, context.deployment, call);
  if (BigInt(await wallet.getChainId()) !== call.chainId)
    throw new AtpError('CHAIN_MISMATCH', 'Wallet chain changed after preflight');
  const current = wallet.account?.address ?? (await wallet.getAddresses())[0];
  if (!current || !equalAddress(current, call.account))
    throw new AtpError('INVALID_INPUT', 'Wallet account changed after preflight');
  try {
    const hash = await wallet.sendTransaction({
      account: wallet.account ?? call.account,
      chain: wallet.chain ?? null,
      to: call.to,
      data: call.data,
      value: 0n,
    });
    return Object.freeze({ status: 'submitted' as const, hash, call });
  } catch (error) {
    const classified = asAtpError(error);
    if (classified.code === 'USER_REJECTED' || classified.code === 'PROTOCOL_REVERT')
      throw classified;
    throw new AtpError(
      'OUTCOME_UNKNOWN',
      'Broadcast outcome unknown; reconcile before any retry',
      { cause: error },
      { call },
    );
  }
}
export async function waitAndReadback(
  client: PublicClient,
  deployment: Deployment,
  submitted: Submitted,
  options: { confirmations?: number; timeout?: number; read?: ReadOptions } = {},
) {
  await verifyPreparedCall(client, deployment, submitted.call, false);
  let receipt;
  try {
    receipt = await client.waitForTransactionReceipt({
      hash: submitted.hash,
      confirmations: options.confirmations ?? 1,
      timeout: options.timeout ?? 60000,
    });
  } catch (error) {
    throw new AtpError(
      'OUTCOME_UNKNOWN',
      'Receipt outcome unknown; reconcile the submitted hash before retry',
      { cause: error },
      { hash: submitted.hash, call: submitted.call },
    );
  }
  if (receipt.status !== 'success')
    throw new AtpError('PROTOCOL_REVERT', 'Transaction reverted', undefined, {
      hash: receipt.transactionHash,
    });
  const tx = await client.getTransaction({ hash: receipt.transactionHash });
  if (
    !tx.to ||
    !equalAddress(tx.to, submitted.call.to) ||
    !equalAddress(tx.from, submitted.call.account) ||
    tx.input !== submitted.call.data ||
    tx.value !== 0n
  )
    throw new AtpError('OUTCOME_UNKNOWN', 'Replaced or mismatched transaction');
  const block = await client.getBlock({ blockNumber: receipt.blockNumber });
  if (block.hash !== receipt.blockHash) throw new AtpError('REORG', 'Transaction block changed');
  const events = decodeEvents(deployment, receipt.logs);
  const created = events.find((e) => e.module === 'AtomCore' && e.eventName === 'AtomCreated');
  const id =
    created?.args.atomId ??
    (submitted.call.module === 'AtomCore' ? submitted.call.args[0] : undefined);
  const atom =
    typeof id === 'string' && /^0x[0-9a-fA-F]{64}$/.test(id)
      ? await readAtom(
          client,
          deployment,
          {
            chainId: deployment.chainId,
            atomCore: binding(deployment, 'AtomCore').address,
            atomId: id as Hex,
          },
          options.read ?? { blockNumber: receipt.blockNumber },
        )
      : undefined;
  return {
    status: 'included' as const,
    receipt,
    events,
    atom,
    timeouts: timeoutResults(deployment, receipt.logs),
  };
}
export type CreationInput = {
  intent: AtomIntent;
  timePolicy: TimePolicy;
  assetPolicy: AssetPolicy;
  resolutionPolicy: ResolutionPolicy;
  buyerSignature?: Hex;
  sellerSignature?: Hex;
  buyerRootProof?: Hex;
  sellerRootProof?: Hex;
};
export async function prepareCreation(
  client: PublicClient,
  deployment: Deployment,
  input: CreationInput,
  payer: Address,
  session?: Hex,
) {
  const { config, observation } = await verifyDeployment(client, deployment, {
    blockTag: 'latest',
  });
  const core = binding(deployment, 'AtomCore').address;
  requireCondition(equalAddress(payer, input.intent.payer), 'Caller must be payer');
  requireCondition(
    equalAddress(input.intent.refundBeneficiary, input.intent.rootBuyer),
    'Refund must return to root Buyer',
  );
  requireCondition(
    !equalAddress(input.intent.rootBuyer, input.intent.rootSeller),
    'Roots must differ',
  );
  for (const value of [input.intent.profileId, input.intent.objectRef])
    requireCondition(value !== zeroHash, 'Nonzero commercial identifier required');
  [
    input.intent.rootBuyer,
    input.intent.rootSeller,
    input.intent.payer,
    input.intent.settlementToken,
  ].forEach((a) => address(a, true));
  requireCondition(
    input.intent.grossValue > 0n && observation.timestamp < input.intent.intentDeadline,
    'Invalid amount or expired intent',
  );
  requireCondition(input.intent.configId === deployment.configId, 'Intent config mismatch');
  const active = await callAt(
    client,
    binding(deployment, 'ProtocolConfigRegistry').address,
    abis.ProtocolConfigRegistry,
    'activeConfigId',
    [],
    observation,
  );
  const paused = await callAt(client, core, abis.AtomCore, 'paused', [], observation);
  requireCondition(
    active === input.intent.configId && config.status === 1 && !paused,
    'Creation config inactive or paused',
  );
  const fee = (await callAt(
    client,
    config.feePolicy,
    abis.SettlementFeePolicy,
    'snapshot',
    [input.intent.settlementToken],
    observation,
  )) as import('./model.js').FeeSnapshot;
  // BH-02: admission accepts exactly the snapshots the SettlementEngine can later settle.
  assertAdmittedFeeSnapshot(fee);
  requireCondition(
    input.intent.timePolicyHash === hashStruct('TimePolicy', input.timePolicy) &&
      input.intent.assetPolicyHash === hashStruct('AssetPolicy', input.assetPolicy) &&
      input.intent.resolutionPolicyHash ===
        hashStruct('ResolutionPolicy', input.resolutionPolicy) &&
      input.intent.expectedFeePolicyHash === hashStruct('FeeSnapshot', fee),
    'Policy or fee hash mismatch',
  );
  const p = input.timePolicy,
    r = input.resolutionPolicy,
    asset = input.assetPolicy;
  requireCondition(p.challengeWindow > 0n, 'Challenge window must be positive');
  requireCondition(
    input.intent.acceptanceMode !== 1 || (p.acceptanceWindow > 0n && p.reacceptanceWindow > 0n),
    'Acceptance windows must be positive',
  );
  requireCondition(
    input.intent.quantity === 0n
      ? asset.assetId === zeroHash && asset.releaseDisposition === 0
      : asset.assetId !== zeroHash && asset.releaseDisposition > 0,
    'Invalid asset policy',
  );
  if (input.intent.quantity > 0n) {
    // BH-01: a nonzero quantity binds the signed inventory to the seller and object label.
    const expectedAssetId = await canonicalAssetIdAt(
      client,
      config.assetRegistry,
      input.intent.rootSeller,
      input.intent.objectRef,
      observation,
    );
    requireCondition(
      asset.assetId === expectedAssetId,
      'Asset must equal AssetRegistry.assetIdFor(rootSeller, objectRef)',
    );
  }
  requireCondition(
    r.openingMode === 1
      ? r.authorityProfileHash === zeroHash &&
          r.arbitrationAgreementHash === zeroHash &&
          r.negotiationWindow === 0n
      : r.openingMode === 2 &&
          r.authorityProfileHash === config.authorityProfileHash &&
          r.arbitrationAgreementHash !== zeroHash &&
          r.negotiationWindow > 0n,
    'Invalid resolution preset',
  );
  // BH-03: dispute authority endpoints must be deployed contracts, not EIP-7702 delegated EOAs.
  if (r.openingMode === 2) await authorityEndpointsAt(client, config, observation);
  const sellerSignature = input.sellerSignature ?? '0x',
    buyerSignature = input.buyerSignature ?? '0x';
  requireCondition(
    input.intent.acceptanceMode !== 0 || sellerSignature !== '0x',
    'Seller consent required',
  );
  requireCondition(
    session !== undefined || equalAddress(payer, input.intent.rootBuyer) || buyerSignature !== '0x',
    'Buyer authorization required',
  );
  if (session !== undefined) hex(session, 32);
  const call =
    session === undefined
      ? prepareCall(
          deployment,
          'AtomCore',
          'createAndEscrow',
          [
            input.intent,
            input.timePolicy,
            input.assetPolicy,
            input.resolutionPolicy,
            buyerSignature,
            sellerSignature,
            input.buyerRootProof ?? '0x',
            input.sellerRootProof ?? '0x',
          ],
          payer,
        )
      : prepareCall(
          deployment,
          'AtomCore',
          'createAndEscrowWithSession',
          [
            session,
            input.intent,
            input.timePolicy,
            input.assetPolicy,
            input.resolutionPolicy,
            sellerSignature,
            input.buyerRootProof ?? '0x',
            input.sellerRootProof ?? '0x',
          ],
          payer,
        );
  await confirmObservation(client, observation);
  return {
    call,
    approval: approvalCall(
      deployment,
      input.intent.settlementToken,
      config.escrowVault,
      input.intent.grossValue,
      payer,
    ),
    predictedAtomId: atomId(
      deployment.chainId,
      core,
      input.intent.rootBuyer,
      input.intent.intentSalt,
    ),
    typedData: typedData('AtomIntent', input.intent, {
      chainId: deployment.chainId,
      verifyingContract: core,
    }),
    fee,
    observation,
  };
}
