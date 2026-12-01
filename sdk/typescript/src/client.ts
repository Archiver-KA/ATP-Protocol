import type {
  Address,
  ContractFunctionArgs,
  ContractFunctionName,
  Hex,
  PublicClient,
  WalletClient,
} from 'viem';
import { abis } from './generated.js';
import {
  inspectDeployment,
  readAtom,
  readCanonicalAssetId,
  readView,
  verifyAuthorityEndpoints,
  verifyDeployment,
} from './read.js';
import type { AtomLocator, Deployment, ModuleName, ReadOptions } from './read.js';
import {
  approvalCall,
  prepareCall,
  prepareCreation,
  simulate,
  waitAndReadback,
  write,
} from './transactions.js';
import type {
  ActionModule,
  ActionName,
  CreationInput,
  PreparedCall,
  Simulation,
  Submitted,
} from './transactions.js';
import { bindExecutor, prepareSession } from './delegation.js';
import type { DelegationTerms } from './model.js';
import { canonicalDecisionData } from './disputes.js';
import type { DecisionPackage } from './disputes.js';
import { prepareFeeClaim, prepareMetadataPublish, prepareReceiptClaim } from './metadata.js';
import type { MetadataInput } from './metadata.js';
import { prepareSinFeeApproval, prepareSinFeeElection, readSinSaleFee } from './sin-fees.js';
import type { SinAllowanceChange } from './sin-fees.js';

export function createAtpClient(options: { publicClient: PublicClient; deployment: Deployment }) {
  const client = options.publicClient,
    copy = structuredClone(options.deployment);
  for (const value of Object.values(copy.modules)) if (value) Object.freeze(value);
  Object.freeze(copy.modules);
  const deployment = Object.freeze(copy);
  return Object.freeze({
    deployment,
    read: Object.freeze({
      atom: (locator: AtomLocator, options?: ReadOptions) =>
        readAtom(client, deployment, locator, options),
      sinFee: (locator: AtomLocator, options?: ReadOptions) =>
        readSinSaleFee(client, deployment, locator, options),
      verify: (options?: ReadOptions) => verifyDeployment(client, deployment, options),
      inspect: (options?: ReadOptions) => inspectDeployment(client, deployment, options),
      authorityEndpoints: (options?: ReadOptions) =>
        verifyAuthorityEndpoints(client, deployment, options),
      canonicalAssetId: (rootSeller: Address, objectRef: Hex, options?: ReadOptions) =>
        readCanonicalAssetId(client, deployment, rootSeller, objectRef, options),
      view: <
        M extends ModuleName,
        F extends ContractFunctionName<(typeof abis)[M], 'view' | 'pure'>,
      >(
        module: M,
        name: F,
        args: ContractFunctionArgs<(typeof abis)[M], 'view' | 'pure', F>,
        options?: ReadOptions,
      ) => readView(client, deployment, module, name, args, options),
      decisionData: (id: Hex, pkg: DecisionPackage, route?: number) =>
        canonicalDecisionData(client, deployment, id, pkg, route),
      bindExecutor: (executor: Address) => bindExecutor(client, deployment, executor),
    }),
    prepare: Object.freeze({
      call: <M extends ActionModule, F extends ActionName<M>>(
        module: M,
        name: F,
        args: ContractFunctionArgs<(typeof abis)[M], 'nonpayable' | 'payable', F>,
        account: Address,
      ) => prepareCall(deployment, module, name, args, account),
      creation: (input: CreationInput, payer: Address, session?: Hex) =>
        prepareCreation(client, deployment, input, payer, session),
      approval: (token: Address, spender: Address, amount: bigint, owner: Address) =>
        approvalCall(deployment, token, spender, amount, owner),
      session: (terms: DelegationTerms, root: Address, now: bigint) =>
        prepareSession(deployment, terms, root, now),
      receiptClaim: (locator: AtomLocator, payer: Address) =>
        prepareReceiptClaim(client, deployment, locator, payer),
      feeClaim: (locator: AtomLocator, kind: number, payer: Address) =>
        prepareFeeClaim(client, deployment, locator, kind, payer),
      sinFeeElection: (
        locator: AtomLocator,
        seller: Address,
        maxSinFee: bigint,
        validUntil: bigint,
      ) => prepareSinFeeElection(client, deployment, locator, seller, maxSinFee, validUntil),
      sinFeeApproval: (locator: AtomLocator, seller: Address, change: SinAllowanceChange) =>
        prepareSinFeeApproval(client, deployment, locator, seller, change),
      metadata: (
        locator: AtomLocator,
        publisher: Address,
        revision: bigint,
        input: MetadataInput,
      ) => prepareMetadataPublish(client, deployment, locator, publisher, revision, input),
    }),
    simulate: (call: PreparedCall) => simulate(client, deployment, call),
    write: (simulation: Simulation, wallet: WalletClient) => write(simulation, wallet),
    waitAndReadback: (submitted: Submitted, options?: Parameters<typeof waitAndReadback>[3]) =>
      waitAndReadback(client, deployment, submitted, options),
  });
}
