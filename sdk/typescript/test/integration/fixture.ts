import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  createPublicClient,
  createWalletClient,
  http,
  keccak256,
  zeroHash,
  parseEther,
  stringToHex,
  hashTypedData,
} from 'viem';
import { mnemonicToAccount } from 'viem/accounts';
import { foundry } from 'viem/chains';
import { abis, delegationFields } from '../../src/generated.js';
import { configId, hashStruct, PROTOCOL_VERSION } from '../../src/hashing.js';
import {
  prepareCall,
  prepareCreation,
  simulate,
  write,
  waitAndReadback,
} from '../../src/transactions.js';

// Public, deterministic Anvil-only accounts. Never used for a remote network.
const mnemonic = 'test test test test test test test test test test test junk';
export const accounts = Array.from({ length: 10 }, (_, addressIndex) =>
  mnemonicToAccount(mnemonic, { addressIndex }),
);
const rpcUrl = process.env.ATP_ANVIL_URL ?? 'http://127.0.0.1:8545';
const rpcHost = new URL(rpcUrl).hostname;
if (!['127.0.0.1', 'localhost', '[::1]'].includes(rpcHost))
  throw new Error('Integration only accepts local Anvil URLs');
export const pc = createPublicClient({
  chain: foundry,
  transport: http(rpcUrl, { batch: true }),
  cacheTime: 0,
  pollingInterval: 10,
});
export const wallets = accounts.map((account) =>
  createWalletClient({ account, chain: foundry, transport: http(rpcUrl), pollingInterval: 10 }),
);
export const hash = (text: string) => keccak256(stringToHex(text));
export const artifact = (name: string) =>
  JSON.parse(readFileSync(resolve('../..', 'out', name + '.sol', name + '.json'), 'utf8'));
export const authorityAbi = JSON.parse(readFileSync('test/artifacts/TestAuthority.abi', 'utf8'));
export const stablecoinAbi = JSON.parse(readFileSync('test/artifacts/MockERC20.abi', 'utf8'));
export async function tx(
  address: any,
  abi: any,
  functionName: string,
  args: any[] = [],
  wallet: any = wallets[0],
) {
  const hash = await wallet.writeContract({ address, abi, functionName, args });
  const receipt = await pc.waitForTransactionReceipt({ hash });
  if (receipt.status !== 'success') throw new Error('Fixture tx reverted: ' + functionName);
  return receipt;
}
export async function deploy(name: string, args: any[] = []) {
  const art = artifact(name);
  const hash = await wallets[0]!.deployContract({
    abi: art.abi,
    bytecode: art.bytecode.object,
    args,
  });
  const receipt = await pc.waitForTransactionReceipt({ hash });
  if (!receipt.contractAddress) throw new Error('No deployment');
  return receipt.contractAddress;
}
export async function authority(owner = accounts[6]!.address) {
  const code = ('0x' + readFileSync('test/artifacts/TestAuthority.bin', 'utf8').trim()) as any;
  const hash = await wallets[0]!.deployContract({
    abi: authorityAbi,
    bytecode: code,
    args: [owner],
  });
  return (await pc.waitForTransactionReceipt({ hash })).contractAddress!;
}
export async function stablecoin(f: Fixture) {
  const bytecode = ('0x' +
    readFileSync('test/artifacts/MockERC20.bin', 'utf8').trim()) as `0x${string}`;
  const hash = await wallets[0]!.deployContract({
    abi: stablecoinAbi,
    bytecode,
    args: ['Test USD', 'TUSD'],
  });
  const token = (await pc.waitForTransactionReceipt({ hash })).contractAddress!;
  await tx(token, stablecoinAbi, 'mint', [accounts[1]!.address, 1000000n]);
  await tx(f.addr.SettlementFeePolicy, abis.SettlementFeePolicy, 'enableStablecoin', [token]);
  return token;
}
export async function setup() {
  if ((await pc.getChainId()) !== 31337) throw new Error('Integration refuses non-Anvil chain');
  const addr: any = {};
  addr.SIN = await deploy('SIN', [accounts[1]!.address, parseEther('1000000')]);
  addr.IntentValidator = await deploy('IntentValidator');
  addr.ProtocolConfigRegistry = await deploy('ProtocolConfigRegistry', [
    accounts[0]!.address,
    accounts[0]!.address,
  ]);
  addr.AtomCore = await deploy('AtomCore', [addr.ProtocolConfigRegistry, addr.IntentValidator]);
  await tx(addr.ProtocolConfigRegistry, abis.ProtocolConfigRegistry, 'bindAtomCore', [
    addr.AtomCore,
  ]);
  addr.EscrowVault = await deploy('EscrowVault', [accounts[0]!.address, addr.AtomCore]);
  addr.SettlementFeePolicy = await deploy('SettlementFeePolicy', [
    accounts[0]!.address,
    accounts[0]!.address,
    addr.EscrowVault,
    addr.SIN,
    accounts[7]!.address,
    accounts[8]!.address,
    accounts[9]!.address,
  ]);
  addr.AssetRegistry = await deploy('AssetRegistry', [accounts[0]!.address, addr.AtomCore]);
  addr.DelegationManager = await deploy('DelegationManager', [accounts[0]!.address, addr.AtomCore]);
  const approval = await authority(),
    execution = await authority(),
    caseAuthority = await authority();
  addr.ArbitrationAwardAuthority = await deploy(
    'ArbitrationAwardAuthority',
    accounts.slice(3, 6).map((x) => x.address),
  );
  addr.ArbitrationCaseManager = await deploy('ArbitrationCaseManager', [
    addr.AtomCore,
    approval,
    execution,
    caseAuthority,
    addr.ArbitrationAwardAuthority,
  ]);
  addr.SettlementEngine = await deploy('SettlementEngine', [
    accounts[0]!.address,
    addr.AtomCore,
    addr.EscrowVault,
    addr.AssetRegistry,
    addr.SettlementFeePolicy,
  ]);
  addr.TimeExecutor = await deploy('TimeExecutor', [addr.AtomCore]);
  addr.ATPMetadataRegistry = await deploy('ATPMetadataRegistry', [addr.AtomCore]);
  addr.ATPReceipt = await deploy('ATPReceipt', [addr.AtomCore, addr.ATPMetadataRegistry]);
  addr.SessionExecutorFactory = await deploy('SessionExecutorFactory', [
    addr.AtomCore,
    addr.DelegationManager,
  ]);
  addr.SessionExecutor = await pc.readContract({
    address: addr.SessionExecutorFactory,
    abi: abis.SessionExecutorFactory,
    functionName: 'implementation',
  });
  await tx(addr.EscrowVault, abis.EscrowVault, 'grantRole', [
    hash('DEPOSITOR_ROLE'),
    addr.AtomCore,
  ]);
  await tx(addr.AssetRegistry, abis.AssetRegistry, 'grantRole', [
    hash('RESERVER_ROLE'),
    addr.AtomCore,
  ]);
  await tx(addr.DelegationManager, abis.DelegationManager, 'grantRole', [
    hash('CONSUMER_ROLE'),
    addr.AtomCore,
  ]);
  const profile = await pc.readContract({
    address: addr.ArbitrationCaseManager,
    abi: abis.ArbitrationCaseManager,
    functionName: 'authorityProfileHash',
  });
  const cfg = {
    escrowVault: addr.EscrowVault,
    assetRegistry: addr.AssetRegistry,
    feePolicy: addr.SettlementFeePolicy,
    settlementEngine: addr.SettlementEngine,
    delegationManager: addr.DelegationManager,
    arbitrationCaseManager: addr.ArbitrationCaseManager,
    authorityProfileHash: profile,
  };
  const id = configId(31337n, addr.AtomCore, cfg, PROTOCOL_VERSION);
  await tx(addr.ProtocolConfigRegistry, abis.ProtocolConfigRegistry, 'registerConfig', [cfg]);
  await tx(addr.ProtocolConfigRegistry, abis.ProtocolConfigRegistry, 'activateConfig', [id]);
  const modules: any = {};
  for (const [name, address] of Object.entries(addr)) {
    const code = await pc.getCode({ address: address as any });
    if (!code) throw new Error('Missing runtime');
    modules[name] = { address, runtimeHash: keccak256(code) };
  }
  const block = await pc.getBlock();
  return {
    d: {
      chainId: 31337n,
      configId: id,
      protocolVersion: PROTOCOL_VERSION,
      modules,
      deploymentBlock: block.number!,
    },
    addr,
    cfg,
    profile,
    approval,
    execution,
    caseAuthority,
    salt: 0n,
  };
}
export type Fixture = Awaited<ReturnType<typeof setup>>;
export async function execute(
  f: Fixture,
  call: any,
  wallet: any = wallets[1],
  deployment: any = f.d,
) {
  const simulated = await simulate(pc, deployment, call);
  const submitted = await write(simulated, wallet);
  return waitAndReadback(pc, deployment, submitted, { timeout: 20000 });
}
export async function input(f: Fixture, options: any = {}) {
  const now = (await pc.getBlock()).timestamp;
  const settlementToken = options.intent?.settlementToken ?? f.addr.SIN;
  const time = {
    acceptanceWindow: 3600n,
    reacceptanceWindow: 3600n,
    executionDuration: 0n,
    challengeWindow: 3600n,
    ...options.time,
  };
  const asset = { assetId: zeroHash, releaseDisposition: 0, ...options.asset };
  const resolution = options.dispute
    ? {
        openingMode: 2,
        authorityProfileHash: f.profile,
        arbitrationAgreementHash: hash('agreement'),
        negotiationWindow: 3600n,
      }
    : {
        openingMode: 1,
        authorityProfileHash: zeroHash,
        arbitrationAgreementHash: zeroHash,
        negotiationWindow: 0n,
      };
  const fee = await pc.readContract({
    address: f.addr.SettlementFeePolicy,
    abi: abis.SettlementFeePolicy,
    functionName: 'snapshot',
    args: [settlementToken],
  });
  const intent = {
    profileId: hash('profile'),
    rootBuyer: accounts[1]!.address,
    rootSeller: accounts[2]!.address,
    payer: accounts[1]!.address,
    refundBeneficiary: accounts[1]!.address,
    objectRef: hash('object'),
    quantity: 0n,
    settlementToken,
    grossValue: 10001n,
    acceptanceMode: 1,
    completionMode: 1,
    timePolicyHash: hashStruct('TimePolicy', time),
    assetPolicyHash: hashStruct('AssetPolicy', asset),
    resolutionPolicyHash: hashStruct('ResolutionPolicy', resolution),
    expectedFeePolicyHash: hashStruct('FeeSnapshot', fee),
    commercialPolicyHash: hash('commercial'),
    configId: f.d.configId,
    intentDeadline: now + 86400n,
    intentSalt: ++f.salt,
    ...options.intent,
  };
  return { intent, timePolicy: time, assetPolicy: asset, resolutionPolicy: resolution };
}
export async function create(f: Fixture, options: any = {}) {
  const prepared = await prepareCreation(pc, f.d, await input(f, options), accounts[1]!.address);
  await execute(f, prepared.approval);
  await execute(f, prepared.call);
  return prepared.predictedAtomId;
}
export async function activate(f: Fixture, options: any = {}) {
  const id = await create(f, options);
  await execute(
    f,
    prepareCall(f.d, 'AtomCore', 'acceptOriginal', [id], accounts[2]!.address),
    wallets[2],
  );
  return id;
}
export async function disputed(f: Fixture, options: any = {}) {
  const id = await activate(f, { ...options, dispute: true });
  await execute(f, prepareCall(f.d, 'AtomCore', 'openDispute', [id], accounts[1]!.address));
  return id;
}
export async function warp(timestamp: bigint) {
  await pc.request({ method: 'evm_setNextBlockTimestamp', params: [Number(timestamp)] } as any);
  await pc.request({ method: 'evm_mine', params: [] } as any);
}
export function decision(pkg: any = {}) {
  return {
    outcome: 3,
    sellerShareBps: 6000,
    entitledToBuyer: 0n,
    consumedForBuyer: 0n,
    unlockedToSeller: 0n,
    burned: 0n,
    resolutionId: hash('decision'),
    ...pkg,
  };
}
export async function decisionPackage(id: any) {
  const now = (await pc.getBlock()).timestamp;
  return {
    decision: decision(),
    evidenceHash: hash('evidence'),
    contextHash: hash('context'),
    validUntil: now + 30n * 86400n,
  };
}
export function terms(f: Fixture, options: any = {}) {
  const t: any = Object.fromEntries(
    delegationFields.map((field) => [
      field.name,
      field.type === 'address'
        ? '0x0000000000000000000000000000000000000000'
        : field.type === 'bytes32'
          ? zeroHash
          : Number(field.type.slice(4)) > 48
            ? 0n
            : 0,
    ]),
  );
  return {
    ...t,
    root: accounts[1]!.address,
    delegate: accounts[6]!.address,
    configId: f.d.configId,
    settlementToken: f.addr.SIN,
    resolutionPolicyScope: hashStruct('ResolutionPolicy', {
      openingMode: 1,
      authorityProfileHash: zeroHash,
      arbitrationAgreementHash: zeroHash,
      negotiationWindow: 0n,
    }),
    completionModeMask: 7,
    minAcceptanceWindow: 1n,
    maxAcceptanceWindow: 7200n,
    minReacceptanceWindow: 1n,
    maxReacceptanceWindow: 7200n,
    minExecutionDuration: 0n,
    maxExecutionDuration: 7200n,
    minChallengeWindow: 1n,
    maxChallengeWindow: 7200n,
    actionMask: 1n,
    maxPerAtom: 20000n,
    ...options,
  };
}
