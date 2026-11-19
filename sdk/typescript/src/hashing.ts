import {
  decodeAbiParameters,
  encodeAbiParameters,
  getCreate2Address,
  hashTypedData,
  keccak256,
  stringToHex,
} from 'viem';
import type { AbiParameter, Address, Hex } from 'viem';
import { schemas, typeStrings, delegationFields } from './generated.js';
import type { AtomIntent, DelegationTerms, StructModels } from './model.js';
import { address, hex, uint, equalAddress, requireCondition } from './validation.js';

export const LEGACY_PROTOCOL_VERSION = '2.4.0' as const;
export const PROTOCOL_VERSION = '2.5.0' as const;
export const SIGNING_VERSION = '2.4.0' as const;
export type ProtocolVersion = typeof LEGACY_PROTOCOL_VERSION | typeof PROTOCOL_VERSION;
export type DomainContext = { chainId: bigint; verifyingContract: Address };
const enumMax: Record<string, number> = {
  releaseDisposition: 4,
  openingMode: 2,
  outcome: 5,
  feeClass: 2,
  acceptanceMode: 1,
  completionMode: 2,
  lifetime: 2,
  route: 3,
};
function values(fields: readonly { name: string; type: string }[], input: unknown): unknown[] {
  requireCondition(typeof input === 'object' && input !== null, 'Expected struct object');
  const data = input as Record<string, unknown>;
  return fields.map((f) => {
    const value = data[f.name];
    if (f.type === 'address') address(value);
    else if (f.type.startsWith('bytes')) hex(value, Number(f.type.slice(5)));
    else if (f.type.startsWith('uint')) {
      uint(value, Number(f.type.slice(4)));
      const max = enumMax[f.name];
      if (max !== undefined) requireCondition(Number(value) <= max, 'Invalid enum ' + f.name);
    }
    return value;
  });
}
const hashEncoded = (fields: readonly AbiParameter[], args: readonly unknown[]) =>
  keccak256(encodeAbiParameters(fields, args));
const label = (s: string) => keccak256(stringToHex(s));
export function hashStruct<N extends keyof StructModels>(name: N, input: StructModels[N]): Hex {
  const fields = schemas[name];
  return hashEncoded(
    [{ type: 'bytes32' }, ...fields],
    [label(typeStrings[name]), ...values(fields, input)],
  );
}
export function typedData<N extends keyof StructModels>(
  name: N,
  input: StructModels[N],
  domain: DomainContext,
) {
  uint(domain.chainId);
  address(domain.verifyingContract, true);
  values(schemas[name], input);
  return {
    domain: { name: 'ATP', version: SIGNING_VERSION, ...domain },
    primaryType: name,
    types: { [name]: schemas[name] },
    message: input,
  } as const;
}
export function intentDigest(intent: AtomIntent, chainId: bigint, atomCore: Address): Hex {
  return hashTypedData(typedData('AtomIntent', intent, { chainId, verifyingContract: atomCore }));
}
export function atomId(chainId: bigint, atomCore: Address, rootBuyer: Address, salt: bigint): Hex {
  uint(chainId);
  address(atomCore);
  address(rootBuyer);
  uint(salt);
  return hashEncoded(
    [
      { type: 'bytes32' },
      { type: 'uint256' },
      { type: 'address' },
      { type: 'address' },
      { type: 'uint256' },
    ],
    [label('ATP_ATOM_ID_V1'), chainId, atomCore, rootBuyer, salt],
  );
}
export function atomKey(chainId: bigint, core: Address, id: Hex): Hex {
  uint(chainId);
  address(core);
  hex(id, 32);
  return hashEncoded(
    [{ type: 'uint256' }, { type: 'address' }, { type: 'bytes32' }],
    [chainId, core, id],
  );
}
export type ConfigModules = {
  escrowVault: Address;
  assetRegistry: Address;
  feePolicy: Address;
  settlementEngine: Address;
  delegationManager: Address;
  arbitrationCaseManager: Address;
  authorityProfileHash: Hex;
};
export function configId(
  chainId: bigint,
  core: Address,
  config: ConfigModules,
  version: ProtocolVersion = LEGACY_PROTOCOL_VERSION,
): Hex {
  uint(chainId);
  address(core);
  const modules = [
    config.escrowVault,
    config.assetRegistry,
    config.feePolicy,
    config.settlementEngine,
    config.delegationManager,
    config.arbitrationCaseManager,
  ];
  modules.forEach((x) => address(x, true));
  hex(config.authorityProfileHash, 32);
  requireCondition(
    version === LEGACY_PROTOCOL_VERSION || version === PROTOCOL_VERSION,
    'Unsupported protocol version',
  );
  return hashEncoded(
    [
      { type: 'bytes32' },
      { type: 'uint256' },
      ...Array.from({ length: 7 }, () => ({ type: 'address' })),
      { type: 'bytes32' },
    ],
    [
      label(version === PROTOCOL_VERSION ? 'ATP_CONFIG_ID_V2_5' : 'ATP_CONFIG_ID_V2_4'),
      chainId,
      core,
      ...modules,
      config.authorityProfileHash,
    ],
  );
}
export function assetId(chainId: bigint, registry: Address, seller: Address, objectRef: Hex): Hex {
  uint(chainId);
  address(registry);
  address(seller, true);
  hex(objectRef, 32);
  return hashEncoded(
    [
      { type: 'bytes32' },
      { type: 'uint256' },
      { type: 'address' },
      { type: 'address' },
      { type: 'bytes32' },
    ],
    [label('ATP_ASSET_ID_V1'), chainId, registry, seller, objectRef],
  );
}
export function hashTerms(terms: DelegationTerms): Hex {
  return hashEncoded(delegationFields, values(delegationFields, terms));
}
export function sessionId(
  chainId: bigint,
  manager: Address,
  terms: DelegationTerms,
  epoch: bigint,
  nonce: bigint,
): Hex {
  uint(chainId);
  address(manager);
  uint(epoch);
  uint(nonce);
  return hashEncoded(
    [
      { type: 'bytes32' },
      { type: 'uint256' },
      { type: 'address' },
      { type: 'bytes32' },
      { type: 'uint256' },
      { type: 'uint256' },
    ],
    [label('ATP_DELEGATION_SESSION_ID_V1'), chainId, manager, hashTerms(terms), epoch, nonce],
  );
}
export function executorSalt(root: Address, operator: Address, token: Address, salt: Hex): Hex {
  [root, operator, token].forEach((x) => address(x, true));
  hex(salt, 32);
  return hashEncoded(
    [
      { type: 'bytes32' },
      { type: 'address' },
      { type: 'address' },
      { type: 'address' },
      { type: 'bytes32' },
    ],
    [label('ATP_SESSION_EXECUTOR_V1'), root, operator, token, salt],
  );
}
export function predictExecutor(factory: Address, implementation: Address, salt: Hex): Address {
  address(factory, true);
  address(implementation, true);
  hex(salt, 32);
  const bytecode = ('0x3d602d80600a3d3981f3363d3d373d3d3d363d73' +
    implementation.slice(2) +
    '5af43d82803e903d91602b57fd5bf3') as Hex;
  return getCreate2Address({ from: factory, salt, bytecodeHash: keccak256(bytecode) });
}
export type SignerSignature = { readonly signer: Address; readonly signature: Hex };
const signatureTuple = {
  type: 'tuple',
  components: [
    { type: 'address', name: 'signer' },
    { type: 'bytes', name: 'signature' },
  ],
} as const;
export function encodeAwardProof(pair: readonly [SignerSignature, SignerSignature]): Hex {
  requireCondition(pair.length === 2, 'Exactly two signatures required');
  pair.forEach((p) => {
    address(p.signer, true);
    hex(p.signature);
  });
  requireCondition(!equalAddress(pair[0].signer, pair[1].signer), 'Duplicate signer');
  return encodeAbiParameters([signatureTuple, signatureTuple], pair);
}
export function decodeAwardProof(proof: Hex): readonly [SignerSignature, SignerSignature] {
  hex(proof);
  const pair = decodeAbiParameters([signatureTuple, signatureTuple], proof);
  requireCondition(
    encodeAwardProof(pair).toLowerCase() === proof.toLowerCase(),
    'Noncanonical award proof',
  );
  return pair;
}
