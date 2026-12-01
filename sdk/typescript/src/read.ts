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
import { isContractRevert } from './reverts.js';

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
/**
 * One comparison made while checking a deployment against its pinned record.
 * - `runtime`: the code at a module's address hashes to the pinned runtime hash. `observed` is
 *   null when the address has no code.
 * - `protocolVersion`: AtomCore reports a protocol version this SDK supports (2.4.0 or 2.5.0)
 *   and, when the record pins `protocolVersion`, exactly that version. `expected` is the pinned
 *   version, or `2.4.0|2.5.0` when the record pins none.
 * - `registryLink`: AtomCore points at the pinned registry.
 * - `configId`: the configuration stored under the pinned id hashes back to that id under the
 *   domain label of the reported version. It is `unchecked` when the reported version is not
 *   one this SDK supports, because no label applies. `observed` is null when the registry
 *   reverts for the pinned id, which is how it answers for an id it does not hold.
 * - `configBinding`: the configuration names the pinned address for a module it binds.
 * - `engineFeePolicy` (2.5.0 only): the pinned SettlementEngine, which collects the SIN fee
 *   through its own immutable fee policy, names the configured fee policy. The registry enforces
 *   this only at activation, so it is read back. A 2.5.0 record must pin `SettlementEngine`; a
 *   reverting read is a mismatch with nothing observed.
 * - `sinBinding` (2.5.0 only): the configured fee policy names the pinned SIN token. A 2.5.0
 *   record must pin both `SettlementFeePolicy` and `SIN`; `expected` is `unpinned` and the
 *   row a mismatch when it does not. A policy whose `sinToken()` reverts is a mismatch with
 *   nothing observed. The SIN code itself is its `runtime` row.
 *
 * `unchecked` means a comparison it depends on did not match, so the value was not read:
 * nothing read from a contract whose code is not the pinned code is reported as a fact.
 */
export type DeploymentCheck = {
  readonly kind:
    | 'runtime'
    | 'protocolVersion'
    | 'registryLink'
    | 'configId'
    | 'configBinding'
    | 'engineFeePolicy'
    | 'sinBinding';
  readonly module?: ModuleName;
  readonly status: 'match' | 'mismatch' | 'unchecked';
  readonly expected: string;
  readonly observed: string | null;
};
export type DeploymentInspection = {
  /** True when every check matched. `verifyDeployment` succeeds exactly then. */
  readonly ok: boolean;
  readonly checks: readonly DeploymentCheck[];
  /** The version AtomCore reported; present only when it is one this SDK supports. */
  readonly protocolVersion?: ProtocolVersion;
  /** The configuration stored under the pinned id; present only when it was read. */
  readonly config?: ContractFunctionReturnType<
    typeof abis.ProtocolConfigRegistry,
    'view',
    'getConfig'
  >;
  readonly observation: Observation;
};
const CONFIG_BOUND_MODULES = [
  ['EscrowVault', 'escrowVault'],
  ['AssetRegistry', 'assetRegistry'],
  ['SettlementFeePolicy', 'feePolicy'],
  ['SettlementEngine', 'settlementEngine'],
  ['DelegationManager', 'delegationManager'],
  ['ArbitrationCaseManager', 'arbitrationCaseManager'],
] as const;
const SUPPORTED_VERSIONS = LEGACY_PROTOCOL_VERSION + '|' + PROTOCOL_VERSION;
function supportedVersion(version: unknown): ProtocolVersion | undefined {
  return version === LEGACY_PROTOCOL_VERSION || version === PROTOCOL_VERSION ? version : undefined;
}
/** The version the record expects: its pin, or either supported version when it pins none. */
function expectedVersion(deployment: Deployment): string {
  return deployment.protocolVersion ?? SUPPORTED_VERSIONS;
}
function versionCheck(deployment: Deployment, version: unknown): DeploymentCheck {
  const reported = supportedVersion(version);
  return {
    kind: 'protocolVersion',
    status:
      reported !== undefined &&
      (deployment.protocolVersion === undefined || deployment.protocolVersion === reported)
        ? 'match'
        : 'mismatch',
    expected: expectedVersion(deployment),
    observed: String(version),
  };
}
/**
 * Every comparison `verifyDeployment` makes, at one observation, without stopping at the first
 * that fails. Problems that leave nothing to compare (wrong chain, a block before the
 * deployment, a stale block, a failing provider, a malformed record) are thrown, as they are by
 * `observe`. The caller confirms the observation afterwards.
 */
async function collectDeploymentChecks(
  client: PublicClient,
  deployment: Deployment,
  options: ReadOptions,
  stopAtRuntimeMismatch = false,
): Promise<DeploymentInspection & { readonly configRevert?: AtpError }> {
  const observation = await observe(client, deployment, options);
  const entries = Object.entries(deployment.modules) as [ModuleName, RuntimeBinding | undefined][];
  const runtime: DeploymentCheck[] = await Promise.all(
    entries.map(async ([name, module]): Promise<DeploymentCheck> => {
      if (!module) throw new AtpError('DEPLOYMENT_MISMATCH', 'Missing module');
      address(module.address, true);
      hex(module.runtimeHash, 32);
      const code = await rawRequest(client, 'eth_getCode', [
        module.address,
        { blockHash: observation.blockHash, requireCanonical: true },
      ]);
      hex(code);
      const observed = code === '0x' ? null : keccak256(code);
      return {
        kind: 'runtime',
        module: name,
        status: observed === module.runtimeHash ? 'match' : 'mismatch',
        expected: module.runtimeHash,
        observed,
      };
    }),
  );
  const core = binding(deployment, 'AtomCore').address,
    registry = binding(deployment, 'ProtocolConfigRegistry').address;
  const matched = (name: ModuleName) =>
    runtime.some((c) => c.module === name && c.status === 'match');
  // Verification needs only the first runtime mismatch. Reading AtomCore or the registry first
  // would let an unrelated provider failure surface instead of the mismatch.
  if (stopAtRuntimeMismatch && runtime.some((c) => c.status === 'mismatch'))
    return { ok: false, checks: runtime, observation };
  const checks: DeploymentCheck[] = [...runtime];
  // Version, registry link and configuration are read from AtomCore and the registry, so they
  // are facts only when both carry the pinned code.
  if (!matched('AtomCore') || !matched('ProtocolConfigRegistry')) {
    checks.push(
      {
        kind: 'protocolVersion',
        status: 'unchecked',
        expected: expectedVersion(deployment),
        observed: null,
      },
      { kind: 'registryLink', status: 'unchecked', expected: registry, observed: null },
      { kind: 'configId', status: 'unchecked', expected: deployment.configId, observed: null },
    );
    for (const [name] of CONFIG_BOUND_MODULES) {
      const configured = deployment.modules[name];
      if (configured)
        checks.push({
          kind: 'configBinding',
          module: name,
          status: 'unchecked',
          expected: configured.address,
          observed: null,
        });
    }
    return { ok: false, checks, observation };
  }
  let configRevert: AtpError | undefined;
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
    ).catch((error: unknown) => {
      // The registry reverts for an id it does not hold. That is an answer about the pinned id,
      // not a failure to read, so it becomes a row; any other failure is still thrown.
      const typed = asAtpError(error);
      if (typed.code !== 'PROTOCOL_REVERT') throw typed;
      configRevert = typed;
      return undefined;
    }),
  ]);
  const reported = supportedVersion(version);
  const reportedVersion = reported === undefined ? {} : { protocolVersion: reported };
  if (configRevert) {
    checks.push(
      versionCheck(deployment, version),
      {
        kind: 'registryLink',
        status: equalAddress(backlink as Address, registry) ? 'match' : 'mismatch',
        expected: registry,
        observed: backlink as Address,
      },
      { kind: 'configId', status: 'mismatch', expected: deployment.configId, observed: null },
    );
    for (const [name] of CONFIG_BOUND_MODULES) {
      const configured = deployment.modules[name];
      if (configured)
        checks.push({
          kind: 'configBinding',
          module: name,
          status: 'unchecked',
          expected: configured.address,
          observed: null,
        });
    }
    return { ok: false, checks, ...reportedVersion, observation, configRevert };
  }
  const cfg = config as ContractFunctionReturnType<
    typeof abis.ProtocolConfigRegistry,
    'view',
    'getConfig'
  >;
  // The configuration id's domain label depends on the reported version. An unsupported version
  // has no label, so the id and the bindings it vouches for stay unchecked instead of throwing.
  const observedConfigId =
    reported === undefined ? null : configId(deployment.chainId, core, cfg, reported);
  const configMatches = observedConfigId === deployment.configId;
  checks.push(
    versionCheck(deployment, version),
    {
      kind: 'registryLink',
      status: equalAddress(backlink as Address, registry) ? 'match' : 'mismatch',
      expected: registry,
      observed: backlink as Address,
    },
    {
      kind: 'configId',
      status: observedConfigId === null ? 'unchecked' : configMatches ? 'match' : 'mismatch',
      expected: deployment.configId,
      observed: observedConfigId,
    },
  );
  for (const [name, field] of CONFIG_BOUND_MODULES) {
    const configured = deployment.modules[name];
    if (!configured) continue;
    // A configuration that is not the pinned one says nothing about the pinned bindings.
    checks.push(
      configMatches
        ? {
            kind: 'configBinding',
            module: name,
            status: equalAddress(configured.address, cfg[field]) ? 'match' : 'mismatch',
            expected: configured.address,
            observed: cfg[field],
          }
        : {
            kind: 'configBinding',
            module: name,
            status: 'unchecked',
            expected: configured.address,
            observed: null,
          },
    );
  }
  if (reported === PROTOCOL_VERSION) {
    // A 2.5.0 release can collect its fee in SIN, so the record pins the token the fee policy
    // names. It is read only from a policy whose code and binding are the pinned ones.
    const engine = deployment.modules.SettlementEngine;
    const engineVouched =
      engine !== undefined &&
      configMatches &&
      matched('SettlementEngine') &&
      equalAddress(engine.address, cfg.settlementEngine);
    let engineFeePolicy: Address | null = null;
    let engineReverted = false;
    if (engineVouched) {
      try {
        engineFeePolicy = (await callAt(
          client,
          engine.address,
          abis.SettlementEngine,
          'feePolicy',
          [],
          observation,
        )) as Address;
      } catch (error) {
        if (!isContractRevert(error)) throw error;
        engineReverted = true;
      }
    }
    checks.push({
      kind: 'engineFeePolicy',
      module: 'SettlementEngine',
      status:
        !engine || engineReverted
          ? 'mismatch'
          : engineFeePolicy === null
            ? 'unchecked'
            : equalAddress(engineFeePolicy, cfg.feePolicy)
              ? 'match'
              : 'mismatch',
      expected: cfg.feePolicy,
      observed: engineFeePolicy,
    });
    const policy = deployment.modules.SettlementFeePolicy;
    const pinnedSin = deployment.modules.SIN;
    const vouched =
      policy !== undefined &&
      configMatches &&
      matched('SettlementFeePolicy') &&
      equalAddress(policy.address, cfg.feePolicy);
    let sinToken: Address | null = null;
    let sinReverted = false;
    if (vouched && pinnedSin) {
      try {
        sinToken = (await callAt(
          client,
          policy.address,
          abis.SettlementFeePolicy,
          'sinToken',
          [],
          observation,
        )) as Address;
      } catch (error) {
        // A policy that cannot name its SIN is an answer about the binding, as a registry that
        // does not hold the pinned id is; a provider failure is still thrown.
        if (!isContractRevert(error)) throw error;
        sinReverted = true;
      }
    }
    checks.push({
      kind: 'sinBinding',
      module: 'SIN',
      status:
        !policy || !pinnedSin || sinReverted
          ? 'mismatch'
          : sinToken === null
            ? 'unchecked'
            : equalAddress(sinToken, pinnedSin.address)
              ? 'match'
              : 'mismatch',
      expected: pinnedSin?.address ?? 'unpinned',
      observed: sinToken,
    });
  }
  return {
    ok: checks.every((c) => c.status === 'match'),
    checks,
    ...reportedVersion,
    config: cfg,
    observation,
  };
}
/**
 * Reports every comparison of the pinned deployment with the chain at one observation. Use it
 * to show which binding differs; use `verifyDeployment` to gate a read or a write. Both make
 * the same comparisons through the same code, and `ok` is true exactly when `verifyDeployment`
 * succeeds for that observation.
 */
export async function inspectDeployment(
  client: PublicClient,
  deployment: Deployment,
  options: ReadOptions = {},
): Promise<DeploymentInspection> {
  const { ok, checks, protocolVersion, config, observation } = await collectDeploymentChecks(
    client,
    deployment,
    options,
  );
  await confirmObservation(client, observation);
  return {
    ok,
    checks,
    ...(protocolVersion === undefined ? {} : { protocolVersion }),
    ...(config === undefined ? {} : { config }),
    observation,
  };
}
export async function verifyDeployment(
  client: PublicClient,
  deployment: Deployment,
  options: ReadOptions = {},
) {
  const { checks, protocolVersion, config, observation, configRevert } =
    await collectDeploymentChecks(client, deployment, options, true);
  const failed = (kind: DeploymentCheck['kind']) =>
    checks.find((c) => c.kind === kind && c.status === 'mismatch');
  const runtime = failed('runtime');
  if (runtime) throw new AtpError('DEPLOYMENT_MISMATCH', 'Runtime mismatch: ' + runtime.module);
  // A registry that reverts for the pinned id is thrown as that revert, as it always was.
  if (configRevert) throw configRevert;
  if (failed('protocolVersion') || failed('registryLink') || failed('configId'))
    throw new AtpError('DEPLOYMENT_MISMATCH', 'Version, registry or config mismatch');
  const bound = failed('configBinding');
  if (bound) throw new AtpError('DEPLOYMENT_MISMATCH', 'Config module mismatch: ' + bound.module);
  if (failed('engineFeePolicy'))
    throw new AtpError('DEPLOYMENT_MISMATCH', 'Engine fee policy mismatch');
  if (failed('sinBinding')) throw new AtpError('DEPLOYMENT_MISMATCH', 'SIN binding mismatch');
  // No mismatch means nothing was left unchecked, so the version and configuration were read.
  if (!config || !protocolVersion)
    throw new AtpError('DEPLOYMENT_MISMATCH', 'Configuration was not read');
  await confirmObservation(client, observation);
  return { config, protocolVersion, observation };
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
