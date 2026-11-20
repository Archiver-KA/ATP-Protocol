# ATP Protocol

ATP is the Sinera Commercial Atomic Execution Model implementation. The current
candidate uses protocol version `2.5.0` and EIP-712 wire version `2.4.0`.
The new deployment uses `ATP_CONFIG_ID_V2_5` and fresh verifying contract
addresses. Signed payloads remain bound to their exact deployment.

The Solidity contracts cover atomic transaction lifecycles, intent validation,
asset reservation, escrow, settlement, delegated execution, arbitration, receipts,
and metadata commitments.

## Seller-paid SIN on ordinary stablecoin release

The Buyer deposits the full gross amount in an eligible USDT or USDC contract.
The policy administrator configures a rate publisher for each reviewed stablecoin
address. The publisher sets a positive SIN-per-stablecoin ratio in token base
units and an expiry. The Seller root may call `setSinFeeElection` on the Atom's
SettlementEngine to set a SIN cap and expiry, and may approve that Engine to
spend SIN. Setting the election does not transfer or lock SIN. The approval is
one allowance shared by all of the Seller's Atoms on that Engine and is separate
from each Atom's cap: authorizing a further Atom adds to it rather than replacing
it, and the allowance funds elected Atoms until it is exhausted.

The normal confirmation and timeout paths attempt the 150 BPS-equivalent fee
in SIN when the election and rate are usable. Successful collection pays the
Seller all stablecoin escrow and funds fixed-recipient company and ecosystem
claims in SIN. An unusable election, rate or funding selects the 250 BPS
stablecoin fee. A custody or exact-delta failure reverts the settlement.
Disputes charge only their existing escrow-token fee.
Read the actual token and amount from fee claims and SIN settlement events.

See the [ATP 2.5.0 candidate integration summary](https://github.com/Archiver-KA/ATP-Protocol-Docs/blob/eba4587cf0a0f23adefff6bb39f245044db2ed4b/docs/ATP_V25_STABLECOIN_SIN_FEE_CANDIDATE.md).

## Build and test

The candidate TypeScript SDK lives in [sdk/typescript](sdk/typescript/README.md).
It provides typed ATP ABI/hash/signing helpers, verified reads and explicit
transaction preparation, simulation and readback. See its README for the
red/green checkpoint evidence, local Anvil journeys and package verification.
SDK checks do not change protocol release gates or authorize production use.

Requirements:

- Foundry (`forge` and `cast`).
- Solidity `0.8.24`, selected by `foundry.toml`.
- Python 3.10 or newer for the optional offchain metadata tools.

Dependency source is included under `lib/`: forge-std `1.14.0` and OpenZeppelin
Contracts `5.0.2`. No separate dependency installation is needed. Their license
notices are retained alongside the source.

```sh
git clone https://github.com/Archiver-KA/ATP-Protocol.git
cd ATP-Protocol
forge build --sizes --skip test --skip script
forge test
```

Additional local checks:

```sh
forge fmt --check
forge lint --severity high
python -m unittest discover -s scripts/offchain -p "test_*.py"
```

To use the stronger fuzz and invariant settings in PowerShell:

```powershell
$env:FOUNDRY_PROFILE = 'ci'
forge test
Remove-Item Env:FOUNDRY_PROFILE
```

The default profile runs 512 fuzz cases and 256 invariant runs at depth 128. The
`ci` profile uses 5,000 fuzz cases and 1,000 invariant runs at depth 500.

Seller delegation integration can be checked separately:

```sh
forge test --match-contract AtomCoreSellerDelegationTest -vv
```

This suite checks seller acceptance and revision through the real Core/module
stack, including session bounds, revocation, inventory and payment to the seller
Root. Seller spending counters are not sales quotas. These local EOA tests do
not demonstrate Privy gas sponsorship or real EIP-7702 execution.

## Repository map

| Path | Purpose |
|---|---|
| `src/core` | Atom lifecycle and intent validation |
| `src/config` | Append-only module configuration |
| `src/settlement` | Fee policy, custody and settlement coordination |
| `src/asset` | Inventory, reservation and terminal disposition accounting |
| `src/delegation` | Bounded root-created sessions and payer executors |
| `src/resolution` | Arbitration procedure and immutable 2-of-3 award authority |
| `src/automation` | Permissionless timeout adapter |
| `src/receipt` | Optional soulbound finality projection |
| `src/metadata` | Publisher commitments, RWA bindings and lineage |
| `src/token` | SIN token implementation |
| `src/interfaces`, `src/libraries`, `src/types` | Shared interfaces, helpers and types |
| `script` | Deployment implementation |
| `test` | Unit, integration, fuzz, invariant, soak and deployment tests |
| `scripts/offchain` | Metadata builder and Python tests |
| `lib` | Vendored Solidity dependencies and license notices |

`ResolutionManager.sol` and `IResolutionManager.sol` are retained as deprecated
compatibility and negative-test artifacts. The v2.4 registry rejects that module,
and the current deployment script does not use it.

## Offchain metadata

`scripts/offchain/build_atp_metadata.py` builds deterministic metadata from pinned,
read-only JSON-RPC evidence. It uses the Python standard library and Foundry
`cast`; it does not sign, publish or send transactions.

```sh
python scripts/offchain/build_atp_metadata.py --help
```

For a seller-funded SIN release, the builder reconciles the engine's
`SinSaleFeePaid` event with the vault claims. Metadata schema 3 records the
separate SIN amounts in `coreVerified.settlement.sellerPaidSin`; the
existing `settlement.amounts` stay denominated in the escrow token. Other
settlements retain schema 2 and their original deterministic encoding.

## Deployment

`script/DeployATP.s.sol` reads deployment settings from environment variables,
validates the chain and deployer, and creates a stack with creation paused.
Required configuration includes the dispute fee treasury and three distinct award
committee members. Consult the script for the complete set of environment inputs.

Do not commit private keys or `.env` files. A successful build or test run is not
production approval; deployment and release approval remain separate processes.

This repository contains implementation code and this README. Protocol documents,
audit reports, formal evidence, deployment records and generated artifacts are
maintained separately and excluded from version control here.
