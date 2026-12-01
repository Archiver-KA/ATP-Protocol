# ATP TypeScript SDK

Typed consumer SDK for ATP Protocol **2.4.0** and the **2.5.0** candidate, with explicit
preparation, simulation, wallet submission and readback.
The package records the candidate Solidity commit and the signed schema reference in `provenance.json`.
The release status is **IMPLEMENTATION_CANDIDATE / PRODUCTION_PROMOTION_BLOCKED**.

## Development and verification

Requirements: Node 20+ (verified locally with Node 24), npm, Foundry 1.7.1,
Solidity 0.8.24 and Python 3.10+ for cross-builder parity tests.
Dependencies are exact in package-lock.json; viem is a 2.53.x
peer, verified with 2.53.1.

From the implementation repository:

    forge build --sizes --skip test --skip script
    cd sdk/typescript
    npm ci
    npm run verify
    npm run test:integration
    npm run check:package

The integration command compiles the test-only wallet and tokens and starts an
isolated Anvil on a free local port, then shuts it down. Set ATP_SOLC or
ATP_ANVIL_BIN only when those executables are not discoverable. It refuses
remote RPC URLs. All production modules are real repository artifacts.

Run protocol regressions separately at the repository root:

    forge test
    python3 -m unittest discover -s scripts/offchain -p 'test_*.py'

The generate command verifies pinned source hashes, compares type strings with
the normative reference, and regenerates concrete ABIs/models/provenance.
Verification checks reproducibility, source/API typings, acceptance tests and build.
The package tarball contains only dist, this README and provenance.json.

## Deployment identity

Pass a trusted, explicitly selected Deployment containing chain ID, config ID,
deployment block and every required module's address plus Keccak-256 of its
**complete actual deployed runtime bytes**. Core and registry are required.
Historical Atoms retain their original chain/Core/config binding; config
activation is prospective.

`read.verify()` reports the Core's verified `protocolVersion`. A deployment can declare
its expected version, which the SDK checks against the Core. For 2.5 config IDs, call
`configId(chainId, core, modules, PROTOCOL_VERSION)`. The three-argument call keeps the
2.4 config domain. EIP-712 typed data for both versions uses `SIGNING_VERSION`, set to `2.4.0`.

The provenance file records source/compiler/ABI and template bytecode digests.
Template runtimes contain unresolved immutable slots and **cannot** serve as
deployed-runtime identity hashes. No testnet/mainnet deployment is silently
selected or authorized.

Reads default to finalized, returning block number/hash and finality policy.
Providers must support EIP-1898 eth_call/eth_getCode with blockHash and
requireCanonical; unsupported providers fail. There is no silent latest fallback.
Choose { blockTag: 'latest' } explicitly on local Anvil. Set maxAgeSeconds when
freshness is required, or blockNumber for a deliberate historical snapshot.
The block hash is checked again before returning.

## Explicit transaction flow

    import { createAtpClient } from '@sinera/atp-sdk';
    import type { CreationInput, Deployment } from '@sinera/atp-sdk';

    const atp = createAtpClient({ publicClient, deployment });
    const observation = await atp.read.atom(locator);
    const draft = await atp.prepare.creation(input, payer);

    // Separate explicit ERC-20 approval to the pinned Vault:
    const approved = await atp.write(
      await atp.simulate(draft.approval), walletClient,
    );
    await atp.waitAndReadback(approved);

    const submitted = await atp.write(
      await atp.simulate(draft.call), walletClient,
    );
    const observed = await atp.waitAndReadback(submitted);

Preparation never signs, approves or broadcasts. The creation helper returns
typed data, predicted Atom ID, fee snapshot, approval and calldata. Input must
include exact intent/policies and required signatures/admission proofs.
To sign before preparing creation, use typedData('AtomIntent', intent,
{ chainId, verifyingContract: atomCore }). A direct Root Buyer caller may use
an empty Buyer signature. AcceptanceMode.NONE always needs Seller consent.

Write requires an SDK-created simulation, checks wallet chain/account, repeats
preflight and checks the wallet again before sending. Simulation uses the same
canonical snapshot as runtime/config verification. State may still change before
mining; contracts remain authoritative.

    const call = atp.prepare.call(
      'AtomCore', 'cancelPending', [locator.atomId], rootAddress,
    );
    const simulated = await atp.simulate(call);
    const submitted = await atp.write(simulated, walletClient);
    const result = await atp.waitAndReadback(submitted);

The typed facade exposes public lifecycle, inventory, sessions/factory/executor,
dispute procedure/finalizers, fee claim, receipt and metadata actions.
It excludes role-admin and module-only consumption/settlement paths and removed
actions such as settleMutually. Concrete ABIs remain available for separately
authorized tooling.

read.view(module, method, args) performs a verified typed view. read.atom returns
only available Core facts; private deadlines/policy history are explicitly
unavailable. It never derives ATP state from Orders, metadata or the UI clock.

read.verify() gates a read or a write: it throws on the first binding that does not
match the pinned deployment. It compares every module's runtime first and throws the
first mismatch, in the record's order, before it reads anything from a contract.
read.inspect() makes the same comparisons through the same code and returns all of
them instead of throwing: one check per module runtime
hash, the protocol version, the registry link, the configuration id, and one per
module the configuration binds, each with what was expected, what was observed and
whether it matched. A check is `unchecked` when a comparison it depends on did not
match, so nothing read from a contract that is not the pinned code is reported as a
fact. `ok` is true exactly when read.verify() succeeds for the same observation. Use
it to show which binding differs; it is not a substitute for read.verify().
The protocol version must be 2.4.0 or 2.5.0, and exactly the record's
`protocolVersion` when it pins one. The configuration id is hashed under the domain
label of the reported version, so it is `unchecked` when AtomCore reports any other
version. read.verify() returns the verified `protocolVersion`; read.inspect() reports
the version AtomCore gave whenever it is a supported one. A 2.5.0 deployment record must
also pin `SettlementEngine`, `SettlementFeePolicy` and `SIN`. The `engineFeePolicy`
check confirms that the pinned engine, which collects the SIN fee through its own
immutable fee policy, names the configured fee policy. The `sinBinding` check confirms
that this policy names the pinned SIN token; a policy whose `sinToken()` reverts is a
mismatch with nothing observed. The SIN code is checked by its `runtime` row like any
other module. A 2.4.0 record is verified exactly as before. The deployment record is the
root of trust here: the SDK compares the SIN code with the pinned runtime hash, not with a
canonical SIN template. Confirming that the pinned token is the canonical SIN asset is a
deployment readback obligation of the specification, outside the SDK.

## Optional SIN fee on stablecoin sales

In 2.5, the root Seller can elect to pay an ordinary stablecoin sale fee in SIN. The fee
uses a 150 basis point stablecoin basis, rounded down. The rate converts that basis to
SIN base units, rounded up. Manual confirmation and ordinary active timeout use SIN when
the election and rate are live, the amount is within the cap, and the Seller has sufficient
SIN and allowance. The Seller then receives the full stablecoin principal. Otherwise the
ordinary fee is deducted from that principal at 250 basis points. Pending expiry refunds
the principal in full. Disputed settlements use their dispute fee rules.

    const fee = await atp.read.sinFee(locator);
    if (fee.status === 'available' && fee.canElect && fee.quote) {
      const cap = fee.quote.amount;
      // Adds this Atom's cap to the Seller's shared allowance; it never lowers it.
      const approval = await atp.prepare.sinFeeApproval(locator, rootSeller, { increaseBy: cap });
      const election = await atp.prepare.sinFeeElection(locator, rootSeller, cap, expiresAt);
      // Simulate and submit each call separately with the root Seller's wallet.
    }

The SIN allowance is one ERC20 allowance from the Seller to the SettlementEngine. It is
shared by all of the Seller's Atoms on that engine and is separate from each Atom's cap,
which the election sets. `{ increaseBy }` adds to the allowance observed when the call is
prepared, so authorizing a further Atom leaves earlier elections and the allowance they
rely on unchanged. The shared allowance funds elected Atoms in settlement order until it
is exhausted. Confirm each approval before preparing the next, because each is computed
from the allowance observed when it was prepared.

`read.sinFee` returns `unsupported` for a verified 2.4 Atom. For 2.5 it returns the current
rate, election, indicative quote, and company and ecosystem claim records at the same
canonical block. If the fee policy omits the optional rate getter or returns malformed
data, the rate and quote are unavailable. The rate's `publisher` is `undefined` when no
publisher is appointed for the pair, when the getter is absent, or when its word is not a
canonical address. `quoteSinSaleFee` computes the conversion from raw bigint base units.
The quote reflects the observed rate. Election, funding and allowance are checked on-chain
at finalization. The `SIN` runtime binding is required to prepare an approval. The spender is
the Atom's snapshotted SettlementEngine, including after another config activates.

Use cap and expiry `0n, 0n` to clear an open election. Use `{ revoke: true }` to set the
engine's token allowance to zero. Within this SDK that is the only way to lower it:
`prepare.approval` accepts only the pinned Vault as spender and refuses the
SettlementEngine with `UNSAFE_APPROVAL`, and `simulate` and `write` refuse an engine
approval that does not follow from its recorded basis or would lower the current
allowance without `revoke`. The SDK cannot stop the Seller from calling the SIN token
directly. An increase is computed from the allowance at the block it was prepared at,
so confirm each increase before preparing the next: `simulate` and `write` refuse an
increase whose starting allowance has changed with `ALLOWANCE_CHANGED`, and preparing
it again resolves that. After settlement, `atp.prepare.feeClaim` reports the actual claim token,
amount and recipient. Anyone can submit the claim to pay the snapshotted recipient.

## Admission rules added at ba2491a (BH-01, BH-02, BH-03)

prepare.creation mirrors three contract admission rules before it returns a call:

- Nonzero quantity binds inventory (BH-01). `assetPolicy.assetId` must equal
  `AssetRegistry.assetIdFor(rootSeller, objectRef)` under the config's registry, so a
  buyer-chosen `objectRef` cannot select another inventory. The SDK reads it at the verified
  block. Resolve and show it before signing with
  `atp.read.canonicalAssetId(rootSeller, objectRef)`. Quantity zero still requires the zero asset id and `AssetDisposition.NONE`.
- Fee snapshots are exactly SIN/150 or SUPPORTED_STABLECOIN/250 (BH-02), with the fixed
  dispute/self-settlement rates and nonzero treasuries. A fee module that returns anything else
  is refused before escrow, because the SettlementEngine could never settle it.
  `assertAdmittedFeeSnapshot` is exported.
- Authority endpoints are deployed contracts (BH-03). For `EITHER_ROOT` resolution, the four
  ArbitrationCaseManager authority endpoints must have runtime code that is nonempty and does not
  start with the EIP-7702 designator `0xef0100`. `atp.read.authorityEndpoints()` performs the same
  verified readback on demand. A delegated EOA is not a contract authority even though it carries
  code. The SDK does not add stricter rules: distinctness and committee checks stay on-chain.

The contracts still revert with the generic `InvalidIntent` for an asset mismatch, so the SDK
check is the way to get a precise message. Contracts remain authoritative.

Config activation also checks fees. `ProtocolConfigRegistry.activateConfig` reads the fee
module's own `sinToken()` snapshot and reverts `ModuleBindingMismatch(feePolicy)` unless it is
exactly SIN/150. A fee module that would make every SIN creation fail admission therefore
cannot become active. This is a governance-only, on-chain rule; the SDK prepares no activation
calls and does not mirror it. The authority and fee-pair rules now live in the internal
libraries `ATPAuthority` and `ATPFeeRules`; behaviour and ABIs are unchanged.

## Delegation and contract wallets

prepareSession, sessionId, executorSalt and predictExecutor support predict →
root session creation → root clone creation → funding → execution. Session ID
depends on root epoch/nonce; reconcile SessionCreated if predictions race.

bindExecutor uses the original deployment to verify factory/clone runtime and
root/operator/Core/token/session/delegate bindings. It returns a deployment
context pinned to that clone. Use that context for simulation/write/readback
with fundExecutorCall, prepareExecutorCreation and sweepExecutorCall.
Funding is separate. Operator triggers the clone; the clone is delegate and
payer. Executor creation uses an internal exact transient Vault allowance;
do not send the direct-payer approval action for a clone.

Revocation prevents delegated actions; root sweep remains available. Refunds
return to Root Buyer and never restore spent counters. Seller acceptance/revision
spends zero new value; this is not a sales quota. Executor only proxies creation.

ERC-1271 roots/authorities receive the correct digest contexts; root eligibility
uses its separate ACM-domain proof. Contract signatures are not forced through
EOA address recovery.

An inner Core call can have a contract-wallet sender. The provider must execute
from that actual contract; an EOA cannot pretend to be its address. No AA,
EIP-7702, Privy or gas-sponsorship integration is implied.

## Disputes and reconciliation

canonicalDecisionData reads the actual case, compares its EIP-712 digest with
the ACM getter and preflights the complete decision with Core.
prepareConsensusCall checks the exact signer pair and mixed-route submitter.
prepareAwardCall requires the milestone and canonical two-signature proof.
Signature validity is evaluated onchain, including current ERC-1271 behavior.

Buyer+Seller remains relayable while a case is live; mixed routes close at Tn.
Awards become eligible at Tn + 14 days. Filing cannot veto an eligible award.
There is no terminal disputed timeout. First valid successful finalization wins.

quoteSettlement uses bigint and route-specific normative rounding. Held fees
and created claims are unpaid obligations until FeeClaimPaid, not cash collection.
Receipt and metadata remain optional post-final actions.

metadataDigest hashes exact bytes. canonicalMetadataBytes matches the Python
builder for the supported safe JSON subset, sorted Unicode keys, UTF-8 and
final LF. Floats, unsafe numbers, invalid surrogates and special objects fail.
stringifyWire converts bigint to decimal strings with these safe JSON rules;
structFromWire checks widths and canonical decimal encoding. Publisher assertions
are separate from Core facts, and metadata URIs are never automatically fetched.

waitAndReadback checks receipt status, actual payload/sender, canonical block,
trusted emitters and Core readback. It reports included; confirmations and ATP
FINALIZED are separate concepts. Timeout batches retain each item, partial failure
and nonterminal case advancement. OUTCOME_UNKNOWN keeps available hash/context.
Reconcile the transaction and consumedIntent before retry. The SDK never invents
a new salt or automatically resubmits a purchase.

## Review and commit gate

Actual checkpoint RED/GREEN logs and fix-loop review evidence are under evidence.
Implementation is prepared locally. Test success is not approval to commit,
push, merge, publish or promote production.
