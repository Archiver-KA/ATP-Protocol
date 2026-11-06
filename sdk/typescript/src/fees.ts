import type { FeeSnapshot } from './model.js';
import { hashStruct } from './hashing.js';
import { address, requireCondition, uint } from './validation.js';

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
