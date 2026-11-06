import { keccak256, zeroAddress, zeroHash } from 'viem';
import type { Address, Hex, PublicClient } from 'viem';
import { abis } from './generated.js';
import type { DelegationTerms } from './model.js';
import { hashTerms } from './hashing.js';
import { address, equalAddress, hex, requireCondition, uint } from './validation.js';
import { binding, callAt, confirmObservation, rawRequest, verifyDeployment } from './read.js';
import type { Deployment } from './read.js';
import { prepareCall, prepareCreation } from './transactions.js';
import type { CreationInput, PreparedCall } from './transactions.js';

export function validateDelegation(terms: DelegationTerms, now: bigint): DelegationTerms {
  uint(now);
  hashTerms(terms);
  [terms.root, terms.delegate, terms.settlementToken].forEach((x) => address(x, true));
  requireCondition(terms.configId !== zeroHash, 'Config must be nonzero');
  requireCondition(
    terms.actionMask > 0n && (terms.actionMask & ~31n) === 0n,
    'Invalid action mask',
  );
  requireCondition(
    (terms.actionMask & 15n) === 0n || terms.resolutionPolicyScope !== zeroHash,
    'Exact resolution scope required',
  );
  requireCondition(
    (terms.maxPerPeriod === 0n) === (terms.periodSeconds === 0n),
    'Invalid period policy',
  );
  requireCondition(
    terms.completionModeMask > 0 && (terms.completionModeMask & ~7) === 0,
    'Invalid completion mask',
  );
  requireCondition(
    terms.minAcceptanceWindow > 0n &&
      terms.maxAcceptanceWindow >= terms.minAcceptanceWindow &&
      terms.minReacceptanceWindow > 0n &&
      terms.maxReacceptanceWindow >= terms.minReacceptanceWindow &&
      terms.maxExecutionDuration >= terms.minExecutionDuration &&
      terms.minChallengeWindow > 0n &&
      terms.maxChallengeWindow >= terms.minChallengeWindow,
    'Invalid time bounds',
  );
  if ((terms.actionMask & 6n) !== 0n)
    requireCondition(
      terms.minGrossValue > 0n &&
        terms.minGrossValue <= terms.maxPerAtom &&
        (terms.assetScope === zeroHash || terms.minUnitPrice > 0n),
      'Unsafe seller delegation',
    );
  if ((terms.actionMask & 25n) !== 0n && terms.assetScope !== zeroHash)
    requireCondition(terms.maxUnitPrice > 0n, 'Buyer unit-price bound required');
  requireCondition(
    terms.lifetime === 1 ? terms.validUntil > now : terms.validUntil === 0n,
    'Invalid session expiry',
  );
  if (terms.lifetime === 2)
    requireCondition(
      terms.maxPerAtom > 0n &&
        terms.maxPerPeriod > 0n &&
        terms.periodSeconds > 0n &&
        terms.profileScope !== zeroHash &&
        (terms.counterpartyScope !== zeroAddress ||
          terms.objectScope !== zeroHash ||
          terms.assetScope !== zeroHash),
      'Unsafe no-expiry session',
    );
  return terms;
}
export function prepareSession(
  deployment: Deployment,
  terms: DelegationTerms,
  root: Address,
  now: bigint,
) {
  validateDelegation(terms, now);
  requireCondition(equalAddress(root, terms.root), 'Only root creates session');
  requireCondition(terms.configId === deployment.configId, 'Session config mismatch');
  return prepareCall(deployment, 'DelegationManager', 'createSession', [terms], root);
}
export type BoundExecutor = {
  deployment: Deployment;
  executor: Address;
  root: Address;
  operator: Address;
  token: Address;
  sessionId: Hex;
  active: boolean;
};
export async function bindExecutor(
  client: PublicClient,
  deployment: Deployment,
  executor: Address,
): Promise<BoundExecutor> {
  address(executor, true);
  const { observation } = await verifyDeployment(client, deployment, { blockTag: 'latest' });
  const implementation = (await callAt(
    client,
    binding(deployment, 'SessionExecutorFactory').address,
    abis.SessionExecutorFactory,
    'implementation',
    [],
    observation,
  )) as Address;
  requireCondition(
    equalAddress(implementation, binding(deployment, 'SessionExecutor').address),
    'Factory implementation mismatch',
  );
  const runtime = ('0x363d3d373d3d3d363d73' +
    implementation.slice(2) +
    '5af43d82803e903d91602b57fd5bf3') as Hex;
  const code = await rawRequest(client, 'eth_getCode', [
    executor,
    { blockHash: observation.blockHash, requireCanonical: true },
  ]);
  hex(code);
  requireCondition(keccak256(code) === keccak256(runtime), 'Executor clone runtime mismatch');
  const read = (name: string) =>
    callAt(client, executor, abis.SessionExecutor, name, [], observation);
  const [root, operator, core, token, session] = (await Promise.all(
    ['root', 'operator', 'core', 'settlementToken', 'sessionId'].map(read),
  )) as [Address, Address, Address, Address, Hex];
  requireCondition(
    equalAddress(core, binding(deployment, 'AtomCore').address),
    'Executor Core mismatch',
  );
  const manager = binding(deployment, 'DelegationManager').address;
  const [sessionRoot, delegate, sessionToken, sessionConfig, active] = await Promise.all(
    [
      'sessionRoot',
      'sessionDelegate',
      'sessionSettlementToken',
      'sessionConfig',
      'isSessionActive',
    ].map((name) => callAt(client, manager, abis.DelegationManager, name, [session], observation)),
  );
  const factoryExecutor = await callAt(
    client,
    binding(deployment, 'SessionExecutorFactory').address,
    abis.SessionExecutorFactory,
    'executorForSession',
    [session],
    observation,
  );
  requireCondition(
    equalAddress(root, sessionRoot as Address) &&
      equalAddress(executor, delegate as Address) &&
      equalAddress(token, sessionToken as Address) &&
      sessionConfig === deployment.configId &&
      equalAddress(factoryExecutor as Address, executor),
    'Executor/session/factory binding mismatch',
  );
  await confirmObservation(client, observation);
  const bound: Deployment = {
    ...deployment,
    modules: {
      ...deployment.modules,
      SessionExecutor: { address: executor, runtimeHash: keccak256(runtime) },
    },
  };
  return {
    deployment: bound,
    executor,
    root,
    operator,
    token,
    sessionId: session,
    active: active as boolean,
  };
}
export async function prepareExecutorCreation(
  client: PublicClient,
  bound: BoundExecutor,
  input: CreationInput,
  operator: Address,
) {
  requireCondition(equalAddress(operator, bound.operator), 'Unauthorized operator');
  requireCondition(
    equalAddress(input.intent.rootBuyer, bound.root) &&
      equalAddress(input.intent.payer, bound.executor) &&
      equalAddress(input.intent.settlementToken, bound.token),
    'Executor intent binding mismatch',
  );
  requireCondition(bound.active, 'Session inactive');
  const prepared = await prepareCreation(
    client,
    bound.deployment,
    input,
    bound.executor,
    bound.sessionId,
  );
  return {
    call: prepareCall(
      bound.deployment,
      'SessionExecutor',
      'executeCreate',
      [prepared.call.data, input.intent.grossValue],
      operator,
    ),
    predictedAtomId: prepared.predictedAtomId,
    typedData: prepared.typedData,
    fee: prepared.fee,
    observation: prepared.observation,
  };
}
export function fundExecutorCall(
  bound: BoundExecutor,
  amount: bigint,
  root: Address,
): PreparedCall {
  requireCondition(equalAddress(root, bound.root), 'Only bound root may prepare funding');
  uint(amount);
  requireCondition(amount > 0n, 'Funding amount must be positive');
  const data = importTokenData(bound.executor, amount);
  return Object.freeze({
    module: 'ERC20' as const,
    functionName: 'transfer',
    args: Object.freeze([bound.executor, amount]),
    chainId: bound.deployment.chainId,
    configId: bound.deployment.configId,
    to: bound.token,
    account: root,
    data,
    value: 0n as const,
  });
}
import { encodeFunctionData } from 'viem';
function importTokenData(to: Address, amount: bigint) {
  return encodeFunctionData({ abi: abis.SIN, functionName: 'transfer', args: [to, amount] });
}
export function sweepExecutorCall(bound: BoundExecutor, root: Address) {
  requireCondition(equalAddress(root, bound.root), 'Only root sweeps executor');
  return prepareCall(bound.deployment, 'SessionExecutor', 'sweepToRoot', [], root);
}
