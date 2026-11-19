import { decodeFunctionResult, encodeFunctionData, keccak256 } from 'viem';
import type {
  Abi,
  Address,
  ContractFunctionArgs,
  ContractFunctionName,
  ContractFunctionReturnType,
  Hex,
  PublicClient,
} from 'viem';
import { abis } from './generated.js';
import { configId, hashStruct, LEGACY_PROTOCOL_VERSION, PROTOCOL_VERSION } from './hashing.js';
import type { ProtocolVersion } from './hashing.js';
import {
  address,
  equalAddress,
  hex,
  isContractAuthorityCode,
  requireCondition,
  uint,
} from './validation.js';
import { AtpError, asAtpError } from './errors.js';

export type ModuleName = keyof typeof abis;
export type RuntimeBinding = { readonly address: Address; readonly runtimeHash: Hex };
export type Deployment = {
  readonly chainId: bigint;
  readonly configId: Hex;
  readonly protocolVersion?: ProtocolVersion;
  readonly modules: Partial<Record<ModuleName, RuntimeBinding>> & {
    readonly AtomCore: RuntimeBinding;
    readonly ProtocolConfigRegistry: RuntimeBinding;
  };
  readonly deploymentBlock: bigint;
};
export type AtomLocator = {
  readonly chainId: bigint;
  readonly atomCore: Address;
  readonly atomId: Hex;
};
export type ReadOptions = {
  blockTag?: 'finalized' | 'safe' | 'latest';
  blockNumber?: bigint;
  maxAgeSeconds?: bigint;
};
export type Observation = {
  chainId: bigint;
  blockNumber: bigint;
  blockHash: Hex;
  timestamp: bigint;
  finality: 'finalized' | 'safe' | 'latest' | 'pinned';
  observedAt: string;
};
export function binding(deployment: Deployment, module: ModuleName): RuntimeBinding {
  const result = deployment.modules[module];
  if (!result) throw new AtpError('DEPLOYMENT_MISMATCH', 'Missing pinned module: ' + module);
  address(result.address, true);
  hex(result.runtimeHash, 32);
  return result;
}
export async function observe(
  client: PublicClient,
  deployment: Deployment,
  options: ReadOptions = {},
): Promise<Observation> {
  uint(deployment.chainId);
  uint(deployment.deploymentBlock);
  hex(deployment.configId, 32);
  if (BigInt(await client.getChainId()) !== deployment.chainId)
    throw new AtpError('CHAIN_MISMATCH', 'Wrong chain');
  const block = await client.getBlock(
    options.blockNumber !== undefined
      ? { blockNumber: options.blockNumber }
      : { blockTag: options.blockTag ?? 'finalized' },
  );
  if (block.hash === null || block.number === null)
    throw new AtpError('RPC_ERROR', 'Canonical block unavailable');
  if (block.number < deployment.deploymentBlock)
    throw new AtpError('STALE_BLOCK', 'Predeployment block');
  if (options.maxAgeSeconds !== undefined) {
    uint(options.maxAgeSeconds);
    const age = BigInt(Math.floor(Date.now() / 1000)) - block.timestamp;
    if (age < -60n || age > options.maxAgeSeconds)
      throw new AtpError('STALE_BLOCK', 'Stale or future block');
  }
  return {
    chainId: deployment.chainId,
    blockNumber: block.number,
    blockHash: block.hash,
    timestamp: block.timestamp,
    finality: options.blockNumber !== undefined ? 'pinned' : (options.blockTag ?? 'finalized'),
    observedAt: new Date().toISOString(),
  };
}
export async function confirmObservation(client: PublicClient, observation: Observation) {
  const block = await client.getBlock({ blockNumber: observation.blockNumber });
  if (block.hash !== observation.blockHash) throw new AtpError('REORG', 'Canonical block changed');
}
export async function rawRequest(
  client: PublicClient,
  method: string,
  params: readonly unknown[],
): Promise<unknown> {
  try {
    return await client.request({ method, params } as Parameters<PublicClient['request']>[0]);
  } catch (error) {
    throw asAtpError(error);
  }
}
export async function callAt(
  client: PublicClient,
  target: Address,
  abi: Abi,
  functionName: string,
  args: readonly unknown[],
  at: Observation,
): Promise<unknown> {
  const data = encodeFunctionData({ abi, functionName, args });
  const result = await rawRequest(client, 'eth_call', [
    { to: target, data },
    { blockHash: at.blockHash, requireCanonical: true },
  ]);
  hex(result);
  return decodeFunctionResult({ abi, functionName, data: result });
}
export async function readView<
  M extends ModuleName,
  F extends ContractFunctionName<(typeof abis)[M], 'view' | 'pure'>,
>(
  client: PublicClient,
  deployment: Deployment,
  module: M,
  name: F,
  args: ContractFunctionArgs<(typeof abis)[M], 'view' | 'pure', F>,
  options: ReadOptions = {},
): Promise<{
  value: ContractFunctionReturnType<(typeof abis)[M], 'view' | 'pure', F>;
  observation: Observation;
}> {
  const { observation: at, protocolVersion } = await verifyDeployment(client, deployment, options);
  if (
    (module === 'SettlementEngine' && name === 'sinFeeElections') ||
    (module === 'SettlementFeePolicy' && (name === 'sinRatePublisher' || name === 'sinRates'))
  )
    requireCondition(protocolVersion === PROTOCOL_VERSION, 'Optional SIN fees require ATP 2.5');
  const value = await callAt(
    client,
    binding(deployment, module).address,
    abis[module],
    name,
    args as readonly unknown[],
    at,
  );
  await confirmObservation(client, at);
  return {
    value: value as ContractFunctionReturnType<(typeof abis)[M], 'view' | 'pure', F>,
    observation: at,
  };
}
export async function verifyDeployment(
  client: PublicClient,
  deployment: Deployment,
  options: ReadOptions = {},
) {
  const observation = await observe(client, deployment, options);
  await Promise.all(
    Object.entries(deployment.modules).map(async ([name, module]) => {
      if (!module) throw new AtpError('DEPLOYMENT_MISMATCH', 'Missing module');
      address(module.address, true);
      hex(module.runtimeHash, 32);
      const code = await rawRequest(client, 'eth_getCode', [
        module.address,
        { blockHash: observation.blockHash, requireCanonical: true },
      ]);
      hex(code);
      if (code === '0x' || keccak256(code) !== module.runtimeHash)
        throw new AtpError('DEPLOYMENT_MISMATCH', 'Runtime mismatch: ' + name);
    }),
  );
  const core = binding(deployment, 'AtomCore').address,
    registry = binding(deployment, 'ProtocolConfigRegistry').address;
  const [version, backlink, config] = await Promise.all([
    callAt(client, core, abis.AtomCore, 'protocolVersion', [], observation),
    callAt(client, core, abis.AtomCore, 'configRegistry', [], observation),
    callAt(
      client,
      registry,
      abis.ProtocolConfigRegistry,
      'getConfig',
      [deployment.configId],
      observation,
    ),
  ]);
  const cfg = config as ContractFunctionReturnType<
    typeof abis.ProtocolConfigRegistry,
    'view',
    'getConfig'
  >;
  if (
    (version !== PROTOCOL_VERSION && version !== LEGACY_PROTOCOL_VERSION) ||
    (deployment.protocolVersion !== undefined && deployment.protocolVersion !== version) ||
    !equalAddress(backlink as Address, registry) ||
    configId(deployment.chainId, core, cfg, version) !== deployment.configId
  )
    throw new AtpError('DEPLOYMENT_MISMATCH', 'Version, registry or config mismatch');
  const fields = {
    EscrowVault: cfg.escrowVault,
    AssetRegistry: cfg.assetRegistry,
    SettlementFeePolicy: cfg.feePolicy,
    SettlementEngine: cfg.settlementEngine,
    DelegationManager: cfg.delegationManager,
    ArbitrationCaseManager: cfg.arbitrationCaseManager,
  } as const;
  for (const [name, target] of Object.entries(fields)) {
    const configured = deployment.modules[name as ModuleName];
    if (configured && !equalAddress(configured.address, target))
      throw new AtpError('DEPLOYMENT_MISMATCH', 'Config module mismatch: ' + name);
  }
  await confirmObservation(client, observation);
  return { config: cfg, protocolVersion: version, observation };
}
export async function readAtom(
  client: PublicClient,
  deployment: Deployment,
  locator: AtomLocator,
  options: ReadOptions = {},
) {
  address(locator.atomCore, true);
  hex(locator.atomId, 32);
  if (
    locator.chainId !== deployment.chainId ||
    !equalAddress(locator.atomCore, binding(deployment, 'AtomCore').address)
  )
    throw new AtpError('DEPLOYMENT_MISMATCH', 'Locator chain/Core mismatch');
  const { observation, protocolVersion } = await verifyDeployment(client, deployment, options);
  const status = (await callAt(
    client,
    locator.atomCore,
    abis.AtomCore,
    'atomStatus',
    [locator.atomId],
    observation,
  )) as ContractFunctionReturnType<typeof abis.AtomCore, 'view', 'atomStatus'>;
  const receipt = (await callAt(
    client,
    locator.atomCore,
    abis.AtomCore,
    'receiptData',
    [locator.atomId],
    observation,
  )) as ContractFunctionReturnType<typeof abis.AtomCore, 'view', 'receiptData'>;
  requireCondition(status[0] <= 4 && status[1] <= 5 && status[3] <= 2, 'Invalid state enum');
  if (
    status[2] !== deployment.configId ||
    receipt.configId !== status[2] ||
    receipt.atomId !== locator.atomId ||
    receipt.finalized !== (status[0] === 4) ||
    receipt.outcome !== status[1]
  )
    throw new AtpError('DEPLOYMENT_MISMATCH', 'Atom projection/config mismatch');
  await confirmObservation(client, observation);
  return {
    locator,
    state: status[0],
    outcome: status[1],
    configId: status[2],
    protocolVersion,
    completionMode: status[3],
    receipt,
    observation,
    deadlines: {
      status: 'unavailable' as const,
      reason: 'Core does not expose full deadlines; verified history is required',
    },
  };
}
export type AuthorityEndpoints = {
  readonly sineraApprovalAuthority: Address;
  readonly sineraExecutionAuthority: Address;
  readonly caseAuthority: Address;
  readonly awardAuthority: Address;
  readonly awardCommitteeHash: Hex;
};
/**
 * Reads the config-bound ArbitrationCaseManager authority profile at a fixed observation and
 * enforces what ba2491a enforces for authority endpoints (BH-03): each of the four must have
 * deployed runtime code that is not an EIP-7702 delegation designator (0xef0100...), and the
 * profile must hash to the config's authorityProfileHash. Distinctness and committee checks stay
 * with the contracts.
 */
export async function authorityEndpointsAt(
  client: PublicClient,
  config: { arbitrationCaseManager: Address; authorityProfileHash: Hex },
  observation: Observation,
): Promise<AuthorityEndpoints> {
  const manager = config.arbitrationCaseManager;
  const abi = abis.ArbitrationCaseManager;
  const [approval, execution, caseAuthority, award, committee, profileHash] = (await Promise.all([
    callAt(client, manager, abi, 'sineraApprovalAuthority', [], observation),
    callAt(client, manager, abi, 'sineraExecutionAuthority', [], observation),
    callAt(client, manager, abi, 'caseAuthority', [], observation),
    callAt(client, manager, abi, 'awardAuthority', [], observation),
    callAt(client, manager, abi, 'awardCommitteeHash', [], observation),
    callAt(client, manager, abi, 'authorityProfileHash', [], observation),
  ])) as [Address, Address, Address, Address, Hex, Hex];
  const profile: AuthorityEndpoints = {
    sineraApprovalAuthority: approval,
    sineraExecutionAuthority: execution,
    caseAuthority,
    awardAuthority: award,
    awardCommitteeHash: committee,
  };
  if (
    profileHash !== config.authorityProfileHash ||
    hashStruct('AuthorityProfile', profile) !== config.authorityProfileHash
  )
    throw new AtpError('DEPLOYMENT_MISMATCH', 'Authority profile does not match config');
  for (const [role, endpoint] of Object.entries(profile)) {
    if (role === 'awardCommitteeHash') continue;
    address(endpoint, true);
    const code = await rawRequest(client, 'eth_getCode', [
      endpoint,
      { blockHash: observation.blockHash, requireCanonical: true },
    ]);
    hex(code);
    if (!isContractAuthorityCode(code))
      throw new AtpError(
        'DEPLOYMENT_MISMATCH',
        'Authority endpoint must be a deployed contract, not an EOA or EIP-7702 delegated EOA: ' +
          role,
        undefined,
        { role, endpoint },
      );
  }
  return profile;
}
export async function verifyAuthorityEndpoints(
  client: PublicClient,
  deployment: Deployment,
  options: ReadOptions = {},
) {
  const { config, observation } = await verifyDeployment(client, deployment, options);
  const profile = await authorityEndpointsAt(client, config, observation);
  await confirmObservation(client, observation);
  return { profile, observation };
}
/**
 * Resolves the canonical inventory id the contracts require for a nonzero-quantity Atom:
 * `assetPolicy.assetId == AssetRegistry.assetIdFor(rootSeller, objectRef)` (BH-01). Uses the
 * config-bound registry; show this asset to the signer before they sign.
 */
export async function readCanonicalAssetId(
  client: PublicClient,
  deployment: Deployment,
  rootSeller: Address,
  objectRef: Hex,
  options: ReadOptions = {},
) {
  address(rootSeller, true);
  hex(objectRef, 32);
  requireCondition(objectRef !== '0x' + '00'.repeat(32), 'Nonzero object reference required');
  const { config, observation } = await verifyDeployment(client, deployment, options);
  const assetId = await canonicalAssetIdAt(
    client,
    config.assetRegistry,
    rootSeller,
    objectRef,
    observation,
  );
  await confirmObservation(client, observation);
  return { assetId, assetRegistry: config.assetRegistry, observation };
}
export async function canonicalAssetIdAt(
  client: PublicClient,
  assetRegistry: Address,
  rootSeller: Address,
  objectRef: Hex,
  observation: Observation,
): Promise<Hex> {
  const value = await callAt(
    client,
    assetRegistry,
    abis.AssetRegistry,
    'assetIdFor',
    [rootSeller, objectRef],
    observation,
  );
  hex(value, 32);
  return value;
}
