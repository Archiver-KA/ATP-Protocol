import { createAtpClient } from '../src/index.js';
import type { AtomLocator, Deployment } from '../src/index.js';
import type { PublicClient } from 'viem';

// Inputs come from the consumer's explicitly selected trusted deployment/RPC.
export async function readExample(
  publicClient: PublicClient,
  deployment: Deployment,
  locator: AtomLocator,
) {
  const atp = createAtpClient({ publicClient, deployment });
  const observation = await atp.read.atom(locator, { blockTag: 'finalized', maxAgeSeconds: 120n });
  return {
    state: observation.state,
    outcome: observation.outcome,
    provenance: observation.observation,
  };
}
