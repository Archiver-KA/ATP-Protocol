import { createAtpClient } from '../src/index.js';
import type { CreationInput, Deployment } from '../src/index.js';
import type { Address, PublicClient, WalletClient } from 'viem';

// The consumer explicitly invokes this function after reviewing the transaction.
export async function directPurchase(
  publicClient: PublicClient,
  deployment: Deployment,
  input: CreationInput,
  payer: Address,
  wallet: WalletClient,
) {
  const sdk = createAtpClient({ publicClient, deployment });
  const draft = await sdk.prepare.creation(input, payer);
  const approved = await sdk.write(await sdk.simulate(draft.approval), wallet);
  await sdk.waitAndReadback(approved);
  const submitted = await sdk.write(await sdk.simulate(draft.call), wallet);
  return sdk.waitAndReadback(submitted);
}
