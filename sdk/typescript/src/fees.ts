import type { FeeSnapshot } from './model.js';
import { hashStruct } from './hashing.js';
import { address, requireCondition, uint } from './validation.js';
import { FeeClass } from './constants.js';

/** Converts the floored 150 bp stablecoin fee basis into SIN base units, rounding up. */
export function quoteSinSaleFee(gross: bigint, numerator: bigint, denominator: bigint) {
  uint(gross);
  uint(numerator, 64);
  uint(denominator, 64);
  requireCondition(numerator > 0n && denominator > 0n, 'SIN rate must be positive');
  const stableBasis = (gross * 150n) / 10000n;
  const amount = (stableBasis * numerator + denominator - 1n) / denominator;
  uint(amount);
  const companyFee = amount / 2n;
  return { stableBasis, amount, companyFee, ecosystemFee: amount - companyFee };
}

/**
 * Mirrors ATP creation admission (`IntentValidator._validateCommon`, BH-02): the fee snapshot must
 * have nonzero treasuries, fixed dispute/self-settlement rates and be exactly `SIN`/150 or
 * `SUPPORTED_STABLECOIN`/250. Anything else is rejected before escrow and could never settle.
 */
export function assertAdmittedFeeSnapshot(fee: FeeSnapshot): void {
  hashStruct('FeeSnapshot', fee);
  [fee.companyTreasury, fee.ecosystemTreasury, fee.disputeFeeTreasury].forEach((x) =>
    address(x, true),
  );
  requireCondition(
    fee.disputeFeeBps === 1500 && fee.selfSettlementFeeBps === 500,
    'Invalid dispute fees',
  );
  requireCondition(
    (fee.feeClass === FeeClass.SIN && fee.totalFeeBps === 150) ||
      (fee.feeClass === FeeClass.SUPPORTED_STABLECOIN && fee.totalFeeBps === 250),
    'Fee snapshot must be SIN/150 or SUPPORTED_STABLECOIN/250',
  );
}
export function quoteSettlement(
  amount: bigint,
  sellerShareBps: number,
  route: number,
  fee: FeeSnapshot,
) {
  uint(amount);
  uint(sellerShareBps, 16);
  uint(route, 8);
  hashStruct('FeeSnapshot', fee);
  [fee.companyTreasury, fee.ecosystemTreasury, fee.disputeFeeTreasury].forEach((x) =>
    address(x, true),
  );
  requireCondition(
    amount > 0n && sellerShareBps <= 10000 && route >= 1 && route <= 9,
    'Invalid settlement',
  );
  requireCondition(
    (fee.feeClass === 1 && fee.totalFeeBps === 150) ||
      (fee.feeClass === 2 && fee.totalFeeBps === 250),
    'Invalid ordinary fee',
  );
  requireCondition(
    fee.disputeFeeBps === 1500 && fee.selfSettlementFeeBps === 500,
    'Invalid dispute fees',
  );
  requireCondition(
    route >= 6 || (route <= 3 ? sellerShareBps === 10000 : sellerShareBps === 0),
    'Route/share mismatch',
  );
  const sellerGross = (amount * BigInt(sellerShareBps)) / 10000n;
  let buyerOut = amount - sellerGross,
    sellerOut = sellerGross,
    companyFee = 0n,
    ecosystemFee = 0n,
    heldDisputeFee = 0n;
  if (route >= 6) {
    const bps = BigInt(route === 6 ? fee.selfSettlementFeeBps : fee.disputeFeeBps);
    heldDisputeFee = (amount * bps) / 10000n;
    const sellerFee = (sellerGross * bps) / 10000n;
    sellerOut -= sellerFee;
    buyerOut -= heldDisputeFee - sellerFee;
  } else {
    const total = (sellerGross * BigInt(fee.totalFeeBps)) / 10000n;
    companyFee = total / 2n;
    ecosystemFee = total - companyFee;
    sellerOut -= total;
  }
  return { buyerOut, sellerOut, companyFee, ecosystemFee, heldDisputeFee };
}
