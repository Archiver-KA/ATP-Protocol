import { decodeAbiParameters, encodeFunctionData } from 'viem';
import type { Address, ContractFunctionReturnType, PublicClient } from 'viem';
import { addressFromWord } from './abi-words.js';
import { FeeKind } from './constants.js';
import { AtpError } from './errors.js';
import { quoteSinSaleFee } from './fees.js';
import { abis } from './generated.js';
import { PROTOCOL_VERSION } from './hashing.js';
import { binding, callAt, confirmObservation, rawRequest, readAtom } from './read.js';
import type { AtomLocator, Deployment, Observation, ReadOptions } from './read.js';
import { approvalCall, prepareCall } from './transactions.js';
import { equalAddress, hex, requireCondition, uint } from './validation.js';

function isContractRevert(error: unknown): boolean {
  if (!(error instanceof AtpError)) return false;
  if (error.code === 'PROTOCOL_REVERT') return true;
  let cause = error.cause;
  for (let depth = 0; depth < 12 && cause instanceof Error; depth++, cause = cause.cause) {
    if (('code' in cause && cause.code === 3) || /\bexecution reverted\b/i.test(cause.message))
      return true;
  }
  return false;
}

async function readOptionalPolicyWords(
  client: PublicClient,
  policy: Address,
  functionName: 'sinRates' | 'sinRatePublisher',
  token: Address,
  observation: Observation,
  words: number,
) {
  const data = encodeFunctionData({
    abi: abis.SettlementFeePolicy,
    functionName,
    args: [token],
  });
  try {
    const result = await rawRequest(client, 'eth_call', [
      { to: policy, data },
      { blockHash: observation.blockHash, requireCanonical: true },
    ]);
    hex(result);
    return result.length === 2 + words * 64 ? result : undefined;
  } catch (error) {
    if (isContractRevert(error)) return undefined;
    throw error;
  }
}

/** Reads election and rate at the same canonical observation as the Atom and escrow. */
export async function readSinSaleFee(
  client: PublicClient,
  deployment: Deployment,
  locator: AtomLocator,
  options?: ReadOptions,
) {
  const atom = await readAtom(client, deployment, locator, options);
  const { observation } = atom;
  if (atom.protocolVersion !== PROTOCOL_VERSION)
    return { status: 'unsupported' as const, observation };

  const engine = binding(deployment, 'SettlementEngine').address;
  const vault = binding(deployment, 'EscrowVault').address;
  const policy = binding(deployment, 'SettlementFeePolicy').address;
  const escrow = (await callAt(
    client,
    vault,
    abis.EscrowVault,
    'escrowOf',
    [locator.atomId],
    observation,
  )) as ContractFunctionReturnType<typeof abis.EscrowVault, 'view', 'escrowOf'>;
  requireCondition(
    escrow.configId === atom.configId && equalAddress(escrow.settlementEngine, engine),
    'Escrow is bound to a different config or engine',
  );
  const feeClaimAt = (kind: FeeKind) =>
    callAt(
      client,
      vault,
      abis.EscrowVault,
      'feeClaimOf',
      [locator.atomId, kind],
      observation,
    ) as Promise<ContractFunctionReturnType<typeof abis.EscrowVault, 'view', 'feeClaimOf'>>;
  const [election, rateWords, publisherWord, sinToken, companyClaim, ecosystemClaim] =
    await Promise.all([
      callAt(
        client,
        engine,
        abis.SettlementEngine,
        'sinFeeElections',
        [locator.atomId],
        observation,
      ) as Promise<
        ContractFunctionReturnType<typeof abis.SettlementEngine, 'view', 'sinFeeElections'>
      >,
      readOptionalPolicyWords(client, policy, 'sinRates', escrow.token, observation, 3),
      readOptionalPolicyWords(client, policy, 'sinRatePublisher', escrow.token, observation, 1),
      callAt(
        client,
        policy,
        abis.SettlementFeePolicy,
        'sinToken',
        [],
        observation,
      ) as Promise<Address>,
      feeClaimAt(FeeKind.COMPANY),
      feeClaimAt(FeeKind.ECOSYSTEM),
    ]);
  await confirmObservation(client, observation);
  const [maxSinFee, electionValidUntil] = election;
  const eligible = !equalAddress(escrow.token, sinToken);
  // An unset publisher reads back as the zero address; report it as no publisher.
  const publisher = addressFromWord(publisherWord);
  let rate:
    | { publisher: Address | undefined; numerator: bigint; denominator: bigint; validUntil: bigint }
    | undefined;
  if (rateWords) {
    const [numerator, denominator, validUntil] = decodeAbiParameters(
      [{ type: 'uint256' }, { type: 'uint256' }, { type: 'uint256' }],
      rateWords,
    );
    if ((numerator | denominator | validUntil) < 1n << 64n)
      rate = { publisher, numerator, denominator, validUntil };
  }
  let quote: ReturnType<typeof quoteSinSaleFee> | undefined;
  if (
    eligible &&
    rate &&
    rate.numerator > 0n &&
    rate.denominator > 0n &&
    rate.validUntil >= observation.timestamp
  ) {
    try {
      quote = quoteSinSaleFee(escrow.amount, rate.numerator, rate.denominator);
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
    }
  }
  return {
    status: 'available' as const,
    observation,
    atom,
    eligible,
    canElect: eligible && !escrow.settled && !atom.receipt.disputeOpened && !atom.receipt.finalized,
    settlementToken: escrow.token,
    sinToken,
    spender: escrow.settlementEngine,
    election: { maxSinFee, validUntil: electionValidUntil },
    rate,
    quote,
    ordinaryClaims: { company: companyClaim, ecosystem: ecosystemClaim },
  };
}

/** The root seller elects SIN with a cap/expiry, or clears the election with 0/0. */
export async function prepareSinFeeElection(
  client: PublicClient,
  deployment: Deployment,
  locator: AtomLocator,
  seller: Address,
  maxSinFee: bigint,
  validUntil: bigint,
) {
  uint(maxSinFee);
  uint(validUntil, 64);
  const terms = await readSinSaleFee(client, deployment, locator, { blockTag: 'latest' });
  requireCondition(terms.status === 'available', 'SIN fee election requires ATP 2.5');
  requireCondition(
    terms.canElect && equalAddress(terms.atom.receipt.rootSeller, seller),
    'SIN fee election requires the root seller of an open stablecoin Atom',
  );
  requireCondition(
    validUntil === 0n ? maxSinFee === 0n : validUntil > terms.observation.timestamp,
    'Invalid SIN fee cap or expiry',
  );
  return prepareCall(
    deployment,
    'SettlementEngine',
    'setSinFeeElection',
    [locator.atomId, maxSinFee, validUntil],
    seller,
  );
}

/** Prepares an exact, separate approval of the Atom's snapshotted engine, or revokes it with zero. */
export async function prepareSinFeeApproval(
  client: PublicClient,
  deployment: Deployment,
  locator: AtomLocator,
  seller: Address,
  amount: bigint,
) {
  uint(amount);
  const terms = await readSinSaleFee(client, deployment, locator, { blockTag: 'latest' });
  requireCondition(terms.status === 'available', 'SIN fee approval requires ATP 2.5');
  requireCondition(
    terms.eligible &&
      (terms.canElect || amount === 0n) &&
      equalAddress(terms.atom.receipt.rootSeller, seller),
    'SIN fee approval requires the root seller of an eligible stablecoin Atom',
  );
  return approvalCall(deployment, terms.sinToken, terms.spender, amount, seller);
}
