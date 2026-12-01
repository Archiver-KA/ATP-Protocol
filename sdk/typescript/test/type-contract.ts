import type { Address, PublicClient } from 'viem';
import { createAtpClient, hashStruct, prepareMetadataPublish } from '../src/index.js';
import type { Deployment, MetadataInput } from '../src/index.js';
declare const pc: PublicClient, d: Deployment, a: Address;
const sdk = createAtpClient({ publicClient: pc, deployment: d });
sdk.prepare.call('DelegationManager', 'revokeAll', [], a);
sdk.prepare.call('AtomCore', 'cancelPending', ['0x00'], a);
sdk.prepare.call('SettlementEngine', 'setSinFeeElection', ['0x00', 1n, 2n], a);
// @ts-expect-error Policy publisher administration is outside the public action facade.
sdk.prepare.call('SettlementFeePolicy', 'setSinRatePublisher', [a, a], a);
// @ts-expect-error Internal/admin mutation is outside the public action facade.
sdk.prepare.call('EscrowVault', 'settle', [], a);
// @ts-expect-error Removed protocol path must not appear as an SDK action.
sdk.prepare.call('AtomCore', 'settleMutually', [], a);
hashStruct('TimePolicy', {
  // @ts-expect-error uint64 fields require bigint, not floating-point numbers.
  acceptanceWindow: 1,
  reacceptanceWindow: 1n,
  executionDuration: 0n,
  challengeWindow: 1n,
});
// @ts-expect-error Exact ABI action arguments must be preserved by the bound facade.
sdk.prepare.call('AtomCore', 'cancelPending', [123n], a);
// @ts-expect-error Unknown method is not a typed view.
sdk.read.view('AtomCore', 'getAtom', ['0x00']);
declare const locator: Parameters<typeof sdk.prepare.sinFeeApproval>[0];
sdk.prepare.sinFeeApproval(locator, a, { increaseBy: 1n });
sdk.prepare.sinFeeApproval(locator, a, { revoke: true });
// @ts-expect-error A bare amount would replace the shared allowance; state the change instead.
sdk.prepare.sinFeeApproval(locator, a, 1n);
// @ts-expect-error Revocation is explicit and cannot be combined with an increase.
sdk.prepare.sinFeeApproval(locator, a, { increaseBy: 1n, revoke: true });
