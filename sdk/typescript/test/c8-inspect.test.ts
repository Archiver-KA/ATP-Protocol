import { expect, it } from 'vitest';
import {
  encodeErrorResult,
  encodeFunctionResult,
  decodeFunctionData,
  keccak256,
  zeroHash,
} from 'viem';
import { abis } from '../src/generated.js';
import { inspectDeployment, verifyDeployment } from '../src/read.js';
import { createAtpClient } from '../src/client.js';
import { configId } from '../src/hashing.js';

const a = (n: number) => ('0x' + n.toString(16).padStart(40, '0')) as any;
const CODE = '0x6000';
const HASH = keccak256(CODE);
const modules = {
  AtomCore: { address: a(1), runtimeHash: HASH },
  ProtocolConfigRegistry: { address: a(2), runtimeHash: HASH },
  EscrowVault: { address: a(3), runtimeHash: HASH },
  AssetRegistry: { address: a(4), runtimeHash: HASH },
  SettlementFeePolicy: { address: a(5), runtimeHash: HASH },
  SettlementEngine: { address: a(6), runtimeHash: HASH },
  DelegationManager: { address: a(7), runtimeHash: HASH },
  ArbitrationCaseManager: { address: a(8), runtimeHash: HASH },
  TimeExecutor: { address: a(9), runtimeHash: HASH },
};
const config = {
  escrowVault: a(3),
  assetRegistry: a(4),
  feePolicy: a(5),
  settlementEngine: a(6),
  delegationManager: a(7),
  arbitrationCaseManager: a(8),
  authorityProfileHash: ('0x' + '01'.repeat(32)) as any,
  status: 2,
};
const deployment = {
  chainId: 97n,
  configId: configId(97n, a(1), config),
  modules,
  deploymentBlock: 1n,
};
/** The same modules recorded as a 2.5.0 deployment, whose id uses the ATP_CONFIG_ID_V2_5 label. */
const SIN = a(32);
const deployment25 = {
  ...deployment,
  configId: configId(97n, a(1), config, '2.5.0'),
  protocolVersion: '2.5.0' as const,
  modules: { ...modules, SIN: { address: SIN, runtimeHash: HASH } },
};
const blockHash = ('0x' + 'ab'.repeat(32)) as any;

type World = {
  chain?: number;
  reorg?: boolean;
  broken?: boolean;
  code?: Record<string, string>;
  version?: string;
  backlink?: string;
  stored?: typeof config;
  /** The registry reverts for the pinned id, as it does for an id it does not hold. */
  unknownConfig?: boolean;
  /** What the fee policy reports as its SIN token. */
  sinToken?: string;
  /** What the settlement engine reports as its fee policy. */
  engineFeePolicy?: string;
  /** How a call fails instead of answering: a contract revert or a provider failure. */
  fail?: Record<string, 'revert' | 'provider'>;
};
function mock(world: World = {}) {
  const calls: any[] = [];
  const rpc: any = {
    getChainId: async () => world.chain ?? 97,
    getBlock: async (args: any) => ({
      number: 10n,
      hash: world.reorg && args.blockNumber ? zeroHash : blockHash,
      timestamp: 1000n,
    }),
    request: async (arg: any) => {
      calls.push(arg);
      if (world.broken) throw new Error('provider down');
      if (arg.method === 'eth_getCode') return world.code?.[arg.params[0]] ?? CODE;
      const to = arg.params[0].to;
      const abi =
        to === a(1)
          ? abis.AtomCore
          : to === a(5)
            ? abis.SettlementFeePolicy
            : to === a(6)
              ? abis.SettlementEngine
              : abis.ProtocolConfigRegistry;
      const decoded = decodeFunctionData({ abi, data: arg.params[0].data }) as any;
      const failure = world.fail?.[decoded.functionName];
      if (failure === 'revert')
        throw Object.assign(new Error('execution reverted'), { code: 3, data: '0x' });
      if (failure === 'provider') throw new Error('provider down');
      const result =
        decoded.functionName === 'sinToken'
          ? (world.sinToken ?? SIN)
          : decoded.functionName === 'feePolicy'
            ? (world.engineFeePolicy ?? a(5))
            : decoded.functionName === 'protocolVersion'
              ? (world.version ?? '2.4.0')
              : decoded.functionName === 'configRegistry'
                ? (world.backlink ?? a(2))
                : decoded.functionName === 'getConfig'
                  ? (world.stored ?? config)
                  : undefined;
      if (decoded.functionName === 'getConfig' && world.unknownConfig)
        throw Object.assign(new Error('execution reverted'), {
          code: 3,
          data: encodeErrorResult({
            abi: abis.ProtocolConfigRegistry,
            errorName: 'ConfigNotFound',
            args: [deployment.configId],
          }),
        });
      return encodeFunctionResult({ abi, functionName: decoded.functionName, result } as any);
    },
  };
  return { rpc, calls };
}
const row = (r: any, kind: string, module?: string) =>
  r.checks.find((c: any) => c.kind === kind && c.module === module);
/** What `verifyDeployment` does for the same world: null when it succeeds, else its message. */
async function verdict(world: World, dep: any = deployment): Promise<string | null> {
  try {
    await verifyDeployment(mock(world).rpc, dep);
    return null;
  } catch (e: any) {
    return String(e.message);
  }
}

it('C8 reports every comparison when the chain matches the record', async () => {
  const { rpc, calls } = mock();
  const r = await inspectDeployment(rpc, deployment);
  expect(r.ok).toBe(true);
  expect(r.checks.filter((c) => c.kind === 'runtime')).toHaveLength(9);
  expect(r.checks.filter((c) => c.kind === 'configBinding')).toHaveLength(6);
  expect(r.checks.every((c) => c.status === 'match')).toBe(true);
  expect(row(r, 'runtime', 'AtomCore')).toMatchObject({ expected: HASH, observed: HASH });
  // The record pins no version, so either supported version is expected.
  expect(row(r, 'protocolVersion')).toMatchObject({
    status: 'match',
    expected: '2.4.0|2.5.0',
    observed: '2.4.0',
  });
  expect(r.protocolVersion).toBe('2.4.0');
  expect(row(r, 'configId')).toMatchObject({
    expected: deployment.configId,
    observed: deployment.configId,
  });
  expect(r.config?.status).toBe(2);
  expect(r.observation.blockHash).toBe(blockHash);
  // Every read is pinned to the observed block, exactly as in verification.
  expect(calls.every((c) => c.params.at(-1).blockHash === blockHash)).toBe(true);
  expect(calls.every((c) => c.method === 'eth_call' || c.method === 'eth_getCode')).toBe(true);
  expect(await verdict({})).toBeNull();
});

it('C8 names the one module whose code differs and still checks the rest', async () => {
  const world = { code: { [a(9)]: '0x6001' } };
  const r = await inspectDeployment(mock(world).rpc, deployment);
  expect(r.ok).toBe(false);
  expect(row(r, 'runtime', 'TimeExecutor')).toMatchObject({
    status: 'mismatch',
    expected: HASH,
    observed: keccak256('0x6001'),
  });
  expect(r.checks.filter((c) => c.status !== 'match')).toHaveLength(1);
  expect(await verdict(world)).toBe('Runtime mismatch: TimeExecutor');
});

it('C8 verification throws a runtime mismatch before any contract read', async () => {
  // A provider that would fail the version read cannot hide the EscrowVault mismatch.
  const world = { code: { [a(3)]: '0x6001' }, fail: { protocolVersion: 'provider' as const } };
  const { rpc, calls } = mock(world);
  await expect(verifyDeployment(rpc, deployment)).rejects.toMatchObject({
    code: 'DEPLOYMENT_MISMATCH',
    message: 'Runtime mismatch: EscrowVault',
  });
  expect(calls.some((c) => c.method === 'eth_call')).toBe(false);
  // With several modules wrong, the first in the record's order is named.
  const several = { code: { [a(9)]: '0x6001', [a(4)]: '0x' } };
  expect(await verdict(several)).toBe('Runtime mismatch: AssetRegistry');
  // The inspection still reads on, so that provider failure is thrown there.
  await expect(inspectDeployment(mock(world).rpc, deployment)).rejects.toMatchObject({
    code: 'RPC_ERROR',
  });
});

it('C8 reports an address with no code as observed null', async () => {
  const world = { code: { [a(3)]: '0x' } };
  const r = await inspectDeployment(mock(world).rpc, deployment);
  expect(row(r, 'runtime', 'EscrowVault')).toMatchObject({ status: 'mismatch', observed: null });
  expect(await verdict(world)).toBe('Runtime mismatch: EscrowVault');
});

it('C8 reads nothing from AtomCore or the registry when either is not the pinned code', async () => {
  for (const target of [a(1), a(2)]) {
    const { rpc, calls } = mock({ code: { [target]: '0x6001' } });
    const r = await inspectDeployment(rpc, deployment);
    expect(r.ok).toBe(false);
    expect(r.config).toBeUndefined();
    for (const kind of ['protocolVersion', 'registryLink', 'configId'])
      expect(row(r, kind)).toMatchObject({ status: 'unchecked', observed: null });
    expect(r.checks.filter((c) => c.kind === 'configBinding')).toHaveLength(6);
    expect(
      r.checks.filter((c) => c.kind === 'configBinding').every((c) => c.status === 'unchecked'),
    ).toBe(true);
    expect(calls.some((c) => c.method === 'eth_call')).toBe(false);
  }
  expect(await verdict({ code: { [a(1)]: '0x6001' } })).toBe('Runtime mismatch: AtomCore');
});

it('C8 separates version, registry link and configuration id', async () => {
  // An unsupported version has no configuration id domain label: the id and the bindings it
  // vouches for are unchecked rather than thrown, and verification fails on the version.
  const v = await inspectDeployment(mock({ version: '2.3.0' }).rpc, deployment);
  expect(v.ok).toBe(false);
  expect(v.protocolVersion).toBeUndefined();
  expect(row(v, 'protocolVersion')).toMatchObject({ status: 'mismatch', observed: '2.3.0' });
  expect(row(v, 'registryLink').status).toBe('match');
  expect(row(v, 'configId')).toMatchObject({ status: 'unchecked', observed: null });
  expect(
    v.checks.filter((x) => x.kind === 'configBinding').every((x) => x.status === 'unchecked'),
  ).toBe(true);

  const b = await inspectDeployment(mock({ backlink: a(99) }).rpc, deployment);
  expect(row(b, 'registryLink')).toMatchObject({ status: 'mismatch', observed: a(99) });
  expect(row(b, 'protocolVersion').status).toBe('match');

  // The lifecycle status is not part of the configuration id; an authority profile is.
  const stored = { ...config, authorityProfileHash: ('0x' + '02'.repeat(32)) as any };
  const c = await inspectDeployment(mock({ stored }).rpc, deployment);
  expect(row(c, 'configId')).toMatchObject({
    status: 'mismatch',
    observed: configId(97n, a(1), stored),
  });
  // A configuration that is not the pinned one says nothing about the pinned bindings.
  expect(
    c.checks.filter((x) => x.kind === 'configBinding').every((x) => x.status === 'unchecked'),
  ).toBe(true);

  for (const world of [{ version: '2.3.0' }, { backlink: a(99) }, { stored }])
    expect(await verdict(world)).toBe('Version, registry or config mismatch');
});

it('C8 a registry that does not hold the pinned id is a configuration mismatch', async () => {
  const world = { unknownConfig: true };
  const r = await inspectDeployment(mock(world).rpc, deployment);
  expect(r.ok).toBe(false);
  expect(r.config).toBeUndefined();
  expect(row(r, 'configId')).toMatchObject({ status: 'mismatch', observed: null });
  expect(row(r, 'protocolVersion').status).toBe('match');
  expect(row(r, 'registryLink').status).toBe('match');
  expect(
    r.checks.filter((c) => c.kind === 'configBinding').every((c) => c.status === 'unchecked'),
  ).toBe(true);
  // Verification still throws the revert itself, as it did before the inspection existed.
  await expect(verifyDeployment(mock(world).rpc, deployment)).rejects.toMatchObject({
    code: 'PROTOCOL_REVERT',
  });
});

it('C8 names the module the configuration binds to another address', async () => {
  const dep = {
    ...deployment,
    modules: { ...modules, SettlementEngine: { address: a(66), runtimeHash: HASH } },
  };
  const r = await inspectDeployment(mock().rpc, dep);
  expect(r.ok).toBe(false);
  expect(row(r, 'configBinding', 'SettlementEngine')).toMatchObject({
    status: 'mismatch',
    expected: a(66),
    observed: a(6),
  });
  expect(row(r, 'configBinding', 'EscrowVault').status).toBe('match');
  expect(await verdict({}, dep)).toBe('Config module mismatch: SettlementEngine');
});

it('C8 a configuration that only changed lifecycle status still matches its id', async () => {
  const r = await inspectDeployment(mock({ stored: { ...config, status: 3 } }).rpc, deployment);
  expect(r.ok).toBe(true);
  expect(r.config?.status).toBe(3);
});

it('C8 has no binding row for a module the record does not pin', async () => {
  const dep = {
    ...deployment,
    modules: { AtomCore: modules.AtomCore, ProtocolConfigRegistry: modules.ProtocolConfigRegistry },
  };
  const r = await inspectDeployment(mock().rpc, dep);
  expect(r.ok).toBe(true);
  expect(r.checks.filter((c) => c.kind === 'configBinding')).toHaveLength(0);
});

it('C8 checks a 2.5.0 deployment under its own configuration id label', async () => {
  const r = await inspectDeployment(mock({ version: '2.5.0' }).rpc, deployment25);
  expect(r.ok).toBe(true);
  expect(r.protocolVersion).toBe('2.5.0');
  expect(row(r, 'protocolVersion')).toMatchObject({ expected: '2.5.0', observed: '2.5.0' });
  expect(row(r, 'configId')).toMatchObject({ status: 'match', observed: deployment25.configId });
  expect(r.checks.every((c) => c.status === 'match')).toBe(true);
  const verified = await verifyDeployment(mock({ version: '2.5.0' }).rpc, deployment25);
  expect(verified.protocolVersion).toBe('2.5.0');
  // The same record without a version pin also matches.
  const { protocolVersion: _pin, ...unpinned } = deployment25;
  const u = await inspectDeployment(mock({ version: '2.5.0' }).rpc, unpinned);
  expect(u.ok).toBe(true);
  expect(row(u, 'protocolVersion').expected).toBe('2.4.0|2.5.0');
  // A 2.5.0 configuration is a different id from the one hashed under the 2.4 label.
  const legacyLabel = await inspectDeployment(mock({ version: '2.5.0' }).rpc, deployment);
  expect(row(legacyLabel, 'configId')).toMatchObject({
    status: 'mismatch',
    observed: deployment25.configId,
  });
  expect(await verdict({ version: '2.5.0' }, deployment)).toBe(
    'Version, registry or config mismatch',
  );
  expect((await verifyDeployment(mock().rpc, deployment)).protocolVersion).toBe('2.4.0');
});

it('C8 binds a 2.5.0 fee policy to the pinned SIN token and runtime', async () => {
  const sinRow = (r: any) => row(r, 'sinBinding', 'SIN');
  const ok = await inspectDeployment(mock({ version: '2.5.0' }).rpc, deployment25);
  expect(sinRow(ok)).toMatchObject({ status: 'match', expected: SIN, observed: SIN });
  expect(row(ok, 'runtime', 'SIN')).toMatchObject({ status: 'match', expected: HASH });

  // The fee policy names another token.
  const other = { version: '2.5.0', sinToken: a(33) };
  const wrongAddress = await inspectDeployment(mock(other).rpc, deployment25);
  expect(wrongAddress.ok).toBe(false);
  expect(sinRow(wrongAddress)).toMatchObject({ status: 'mismatch', observed: a(33) });
  expect(wrongAddress.checks.filter((c) => c.status !== 'match')).toHaveLength(1);
  expect(await verdict(other, deployment25)).toBe('SIN binding mismatch');

  // The pinned SIN address carries other code.
  const forged = { version: '2.5.0', code: { [SIN]: '0x6001' } };
  const wrongRuntime = await inspectDeployment(mock(forged).rpc, deployment25);
  expect(row(wrongRuntime, 'runtime', 'SIN')).toMatchObject({
    status: 'mismatch',
    observed: keccak256('0x6001'),
  });
  expect(sinRow(wrongRuntime).status).toBe('match');
  expect(await verdict(forged, deployment25)).toBe('Runtime mismatch: SIN');

  // Nothing is read from a fee policy that is not the pinned code.
  const { rpc, calls } = mock({ version: '2.5.0', code: { [a(5)]: '0x6001' } });
  const hiddenPolicy = await inspectDeployment(rpc, deployment25);
  expect(sinRow(hiddenPolicy)).toMatchObject({ status: 'unchecked', observed: null });
  expect(calls.some((c) => c.method === 'eth_call' && c.params[0].to === a(5))).toBe(false);

  // A 2.5.0 record that pins no SIN cannot pass verification.
  const unpinned = { ...deployment25, modules };
  const missing = await inspectDeployment(mock({ version: '2.5.0' }).rpc, unpinned);
  expect(sinRow(missing)).toMatchObject({ status: 'mismatch', expected: 'unpinned' });
  expect(await verdict({ version: '2.5.0' }, unpinned)).toBe('SIN binding mismatch');

  // A 2.4.0 record verifies exactly as before: no SIN row, and the policy is not asked.
  const legacy = { ...deployment, modules: deployment25.modules };
  const l = mock({ sinToken: a(33) });
  const r24 = await inspectDeployment(l.rpc, legacy);
  expect(r24.ok).toBe(true);
  expect(sinRow(r24)).toBeUndefined();
  expect(l.calls.some((c) => c.method === 'eth_call' && c.params[0].to === a(5))).toBe(false);
  expect(await verdict({ sinToken: a(33) }, legacy)).toBeNull();
});

it('C8 a fee policy whose sinToken reverts is a SIN binding mismatch, not a throw', async () => {
  const world = { version: '2.5.0', fail: { sinToken: 'revert' as const } };
  const r = await inspectDeployment(mock(world).rpc, deployment25);
  expect(r.ok).toBe(false);
  expect(row(r, 'sinBinding', 'SIN')).toMatchObject({
    status: 'mismatch',
    expected: SIN,
    observed: null,
  });
  expect(r.checks.filter((c) => c.status !== 'match')).toHaveLength(1);
  expect(await verdict(world, deployment25)).toBe('SIN binding mismatch');
  // A provider failure is still a failure to read, thrown by both.
  const down = { version: '2.5.0', fail: { sinToken: 'provider' as const } };
  await expect(inspectDeployment(mock(down).rpc, deployment25)).rejects.toMatchObject({
    code: 'RPC_ERROR',
  });
  await expect(verifyDeployment(mock(down).rpc, deployment25)).rejects.toMatchObject({
    code: 'RPC_ERROR',
  });
});

it('C8 requires the pinned 2.5.0 engine to collect through the configured fee policy', async () => {
  const engineRow = (r: any) => row(r, 'engineFeePolicy', 'SettlementEngine');
  const ok = await inspectDeployment(mock({ version: '2.5.0' }).rpc, deployment25);
  expect(engineRow(ok)).toMatchObject({ status: 'match', expected: a(5), observed: a(5) });

  // The engine's immutable fee policy is not the one the configuration names.
  const drifted = { version: '2.5.0', engineFeePolicy: a(55) };
  const r = await inspectDeployment(mock(drifted).rpc, deployment25);
  expect(engineRow(r)).toMatchObject({ status: 'mismatch', expected: a(5), observed: a(55) });
  expect(r.checks.filter((c) => c.status !== 'match')).toHaveLength(1);
  expect(await verdict(drifted, deployment25)).toBe('Engine fee policy mismatch');

  const reverted = { version: '2.5.0', fail: { feePolicy: 'revert' as const } };
  expect(engineRow(await inspectDeployment(mock(reverted).rpc, deployment25))).toMatchObject({
    status: 'mismatch',
    observed: null,
  });
  expect(await verdict(reverted, deployment25)).toBe('Engine fee policy mismatch');

  // Nothing is read from an engine that is not the pinned code.
  const { rpc, calls } = mock({ version: '2.5.0', code: { [a(6)]: '0x6001' } });
  expect(engineRow(await inspectDeployment(rpc, deployment25)).status).toBe('unchecked');
  expect(calls.some((c) => c.method === 'eth_call' && c.params[0].to === a(6))).toBe(false);

  // A 2.5.0 record must pin the engine; a 2.4.0 record has no such row.
  const { SettlementEngine: _engine, ...withoutEngine } = deployment25.modules;
  const unpinned = { ...deployment25, modules: withoutEngine };
  expect(
    engineRow(await inspectDeployment(mock({ version: '2.5.0' }).rpc, unpinned)),
  ).toMatchObject({ status: 'mismatch', observed: null });
  expect(await verdict({ version: '2.5.0' }, unpinned)).toBe('Engine fee policy mismatch');
  const legacy = await inspectDeployment(mock({ engineFeePolicy: a(55) }).rpc, deployment);
  expect(legacy.ok).toBe(true);
  expect(engineRow(legacy)).toBeUndefined();
});

it('C8 a 2.5.0 deployment pinned as 2.4.0 is a version mismatch', async () => {
  const pinned = { ...deployment25, protocolVersion: '2.4.0' as const };
  const r = await inspectDeployment(mock({ version: '2.5.0' }).rpc, pinned);
  expect(r.ok).toBe(false);
  expect(row(r, 'protocolVersion')).toMatchObject({
    status: 'mismatch',
    expected: '2.4.0',
    observed: '2.5.0',
  });
  // The id is still computed under the reported version's label, so only the pin differs.
  expect(row(r, 'configId').status).toBe('match');
  expect(r.checks.filter((c) => c.status !== 'match')).toHaveLength(1);
  expect(await verdict({ version: '2.5.0' }, pinned)).toBe('Version, registry or config mismatch');
  // The reverse pin fails the same way on a 2.4.0 chain.
  const reverse = { ...deployment, protocolVersion: '2.5.0' as const };
  expect(row(await inspectDeployment(mock().rpc, reverse), 'protocolVersion')).toMatchObject({
    status: 'mismatch',
    expected: '2.5.0',
    observed: '2.4.0',
  });
  expect(await verdict({}, reverse)).toBe('Version, registry or config mismatch');
});

it('C8 an unsupported version never throws from the configuration id', async () => {
  for (const [version, dep] of [
    ['2.3.0', deployment],
    ['9.9.9', deployment25],
    ['', deployment],
  ] as const) {
    const r = await inspectDeployment(mock({ version }).rpc, dep);
    expect(r.ok).toBe(false);
    expect(row(r, 'protocolVersion')).toMatchObject({ status: 'mismatch', observed: version });
    expect(row(r, 'configId')).toMatchObject({ status: 'unchecked', observed: null });
    expect(await verdict({ version }, dep)).toBe('Version, registry or config mismatch');
  }
  // With the registry reverting as well, the version row is still a row.
  const both = await inspectDeployment(
    mock({ version: '2.3.0', unknownConfig: true }).rpc,
    deployment,
  );
  expect(row(both, 'protocolVersion')).toMatchObject({ status: 'mismatch', observed: '2.3.0' });
  // An unchecked version row names what the record expects.
  const hidden = await inspectDeployment(mock({ code: { [a(1)]: '0x6001' } }).rpc, deployment25);
  expect(row(hidden, 'protocolVersion')).toMatchObject({
    status: 'unchecked',
    expected: '2.5.0',
    observed: null,
  });
});

it('C8 ok is true exactly when verification succeeds', async () => {
  const worlds: [World, any][] = [
    [{}, deployment],
    [{ code: { [a(9)]: '0x6001' } }, deployment],
    [{ code: { [a(1)]: '0x' } }, deployment],
    [{ code: { [a(2)]: '0x6001' } }, deployment],
    [{ version: '9.9.9' }, deployment],
    [{ backlink: a(77) }, deployment],
    [{ stored: { ...config, escrowVault: a(33) } }, deployment],
    [{ unknownConfig: true }, deployment],
    [{}, { ...deployment, configId: ('0x' + '02'.repeat(32)) as any }],
    [
      {},
      {
        ...deployment,
        modules: { ...modules, EscrowVault: { address: a(31), runtimeHash: HASH } },
      },
    ],
    [{}, { ...deployment, protocolVersion: '2.4.0' }],
    [{}, { ...deployment, protocolVersion: '2.5.0' }],
    [{ version: '2.5.0' }, deployment25],
    [{ version: '2.5.0' }, { ...deployment25, protocolVersion: '2.4.0' }],
    [{ version: '2.5.0' }, deployment],
    [{ version: '2.4.0' }, deployment25],
    [{ version: '2.3.0' }, deployment25],
    [{ version: '2.5.0', backlink: a(77) }, deployment25],
    [{ version: '2.5.0', unknownConfig: true }, deployment25],
    [{ version: '2.5.0', code: { [a(5)]: '0x6001' } }, deployment25],
    [{ version: '2.5.0', stored: { ...config, feePolicy: a(55) } }, deployment25],
    [{ version: '2.5.0', sinToken: a(33) }, deployment25],
    [{ version: '2.5.0', code: { [SIN]: '0x6001' } }, deployment25],
    [{ version: '2.5.0' }, { ...deployment25, modules }],
    [{ sinToken: a(33) }, { ...deployment, modules: deployment25.modules }],
    [{ version: '2.5.0', fail: { sinToken: 'revert' } }, deployment25],
    [{ version: '2.5.0', engineFeePolicy: a(55) }, deployment25],
    [{ version: '2.5.0', fail: { feePolicy: 'revert' } }, deployment25],
  ];
  for (const [world, dep] of worlds) {
    const r = await inspectDeployment(mock(world).rpc, dep);
    expect(r.ok).toBe((await verdict(world, dep)) === null);
    expect(r.ok).toBe(r.checks.every((c) => c.status === 'match'));
  }
});

it('C8 still throws when there is nothing to compare', async () => {
  await expect(inspectDeployment(mock({ chain: 98 }).rpc, deployment)).rejects.toMatchObject({
    code: 'CHAIN_MISMATCH',
  });
  await expect(inspectDeployment(mock({ reorg: true }).rpc, deployment)).rejects.toMatchObject({
    code: 'REORG',
  });
  await expect(inspectDeployment(mock({ broken: true }).rpc, deployment)).rejects.toThrow();
  await expect(
    inspectDeployment(mock().rpc, { ...deployment, deploymentBlock: 11n }),
  ).rejects.toMatchObject({ code: 'STALE_BLOCK' });
});

it('C8 the client exposes the inspection beside verification', async () => {
  const atp = createAtpClient({ publicClient: mock().rpc, deployment });
  const r = await atp.read.inspect();
  expect(r.ok).toBe(true);
  expect((await atp.read.verify()).observation.blockHash).toBe(r.observation.blockHash);
});
