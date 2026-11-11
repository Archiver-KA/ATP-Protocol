# BH-01/02/03 pin sync: SDK pin bc2891f to ba2491a

Scope: SDK only. No file under `src/`, `test/*.sol` or `lib/` was changed. Logs are in `evidence/bh-pin-sync/`.

## What changed

Pin (computed locally, deterministic):

- `reference/source-sha256.json`: re-hashed all 291 pinned files from the `ba2491a` tree. Exactly four changed: `src/config/ProtocolConfigRegistry.sol`, `src/core/IntentValidator.sol`, `src/interfaces/IAssetRegistry.sol`, `src/resolution/ArbitrationCaseManager.sol`. No file was added or removed.
- `reference/documentation-sha256.json`: re-hashed the 11 pinned doc files from Docs commit `96103c0da36fd27225a9aaa57913718ec4d676d9` (main HEAD). Six changed (specification, stage machine, release security gates, wallet funding guide, conformance matrix, threat model; verified by hashing the blobs from `git show 96103c0:<path>`). Nothing in the repo verifies these hashes against the Docs checkout; they are recorded evidence only.
- `provenance.json`: `sourceCommit` (`ba2491a246ebcd70ff83d2f8a580d13d3fe5fc07`), `documentationCommit`, `sourceManifestSHA256`, `documentationManifestSHA256`. `pinnedSourceFileCount` stays 291. `normativeTypeStringsSHA256` and `normativeEnumsSHA256` are unchanged (files untouched).
- `scripts/generate.mjs`: the two commit constants. README "Source/Normative docs" lines.
- `.github/workflows/atp-sdk.yml`: a non-gating regeneration step after `npm ci`, plus an upload of artifact `sdk-regenerated`. See "CI regeneration" below.

SDK behaviour (public API additive only):

- `src/validation.ts`: `isDelegationDesignator`, `isContractAuthorityCode`, `EIP7702_DESIGNATOR_PREFIX`. Mirror of `_isValidAuthority`: code length 0 is invalid; length >= 3 and first three bytes `ef0100` is invalid; everything else valid.
- `src/fees.ts`: `assertAdmittedFeeSnapshot` (SIN/150 or SUPPORTED_STABLECOIN/250, dispute 1500, self-settlement 500, nonzero treasuries).
- `src/read.ts`: `authorityEndpointsAt`, `verifyAuthorityEndpoints`, `readCanonicalAssetId`, `canonicalAssetIdAt`.
- `src/transactions.ts` `prepareCreation`: now also (1) rejects a fee snapshot outside the two admitted pairs, (2) for `quantity > 0` reads `AssetRegistry.assetIdFor(rootSeller, objectRef)` from the config-bound registry at the verified block and requires `assetPolicy.assetId` to equal it, (3) for `EITHER_ROOT` resolution reads the four ACM authority endpoints at the verified block, checks profile hash against the config, and rejects empty code or an `0xef0100` designator.
- `src/client.ts`: `read.authorityEndpoints(options?)`, `read.canonicalAssetId(rootSeller, objectRef, options?)`.
- `src/errors.ts`: no change needed. ba2491a adds no custom errors; the reverts involved (`InvalidFeeSnapshot`, `InvalidIntent`, `ContractRequired`, `InvalidAuthorityProfile`) already exist in the generated ABIs and decode (tested).
- Tests: `test/bh-admission.test.ts` (15 tests). Ablating the three `prepareCreation` checks makes exactly the three corresponding creation tests fail.
- README: pin lines and a new "Admission rules added at ba2491a" section.

Breaking changes: none to exported names or signatures. Behavioural tightening: `prepareCreation` now throws for inputs the contracts now reject (substituted asset id, non-canonical fee snapshot, delegated/empty authority endpoint on EITHER_ROOT) and performs extra RPC reads (one `assetIdFor` call when quantity > 0; six ACM getter calls plus four `eth_getCode` when EITHER_ROOT). Callers with hand-rolled mocks of `PublicClient` for `prepareCreation` need to answer those calls.

## ABI impact analysis (from `git diff bc2891f ba2491a -- src`)

- No external function, event or error was added, removed or retyped in any of the 16 modules the SDK pins. `IAssetRegistry.assetIdFor` is a new interface declaration, but `AssetRegistry.assetIdFor` was already `public` and is already in the committed ABI (`generated.ts` line ~3829). `_isValidAuthority` is private in all three contracts. ba2491a reuses existing errors `InvalidFeeSnapshot`, `InvalidIntent`, `ContractRequired`, `InvalidAuthorityProfile`.
- Therefore expected: all 16 `abiSHA256` values, `src/generated.ts` and `src/model.ts` regenerate byte-identical. This is a prediction; CI regeneration confirms it.
- Bytecode digests do change. solc metadata (ipfs CBOR tail) hashes every transitively imported source, and `IAssetRegistry.sol` changed. Transitive-import analysis (relative imports of each module's source file) shows which modules import a changed file:

| Module | Changed source in import closure | Digest change |
|---|---|---|
| IntentValidator | itself, IAssetRegistry | code + metadata |
| ProtocolConfigRegistry | itself, IAssetRegistry | code + metadata |
| ArbitrationCaseManager | itself | code + metadata |
| AtomCore | IAssetRegistry | metadata only |
| AssetRegistry | IAssetRegistry | metadata only |
| SettlementEngine | IAssetRegistry | metadata only |
| the other 10 | none | none expected |

## Verified locally

Environment: Node 22.23.4, no forge/solc/anvil, `npm ci` from the lockfile (log `npm-ci.log`).

| Command | Result | Log |
|---|---|---|
| `npm ci` | exit 0 | `npm-ci.log` |
| `npm run typecheck` | exit 0 | `typecheck.log` |
| `npm run typecheck:api` | exit 0 | `typecheck-api.log` |
| `npm run format:check` | exit 0 | `format-check.log` |
| `npm run build` | exit 0 | `build.log` |
| `npm test` | 60 passed, 16 failed (F03 x16) and `f04-build` suite fails to load; all because `../../out/*.sol/*.json` does not exist (no forge). Not caused by the pin. | `test-full.log` |
| `vitest run` excluding f03, f04, integration | 11 files, 60 passed, 0 failed | `test-excluding-forge-out.log` |
| `npm run check:generated` | fails with `Run forge build first: .../out/AtomCore.sol/AtomCore.json`. It got past the "Pinned source changed" loop, so the source manifest now matches the tree. | `check-generated.log` |
| independent recompute | 291 manifest entries, 0 mismatches against working tree; both manifest digests in provenance.json match the files | `pin-recompute.log` |

Not runnable here: `npm run test:replay`, `test:integration`, `check:package` (needs the same artifacts or anvil/solc), and the Solidity suites (intentionally not run).

## Awaiting CI regeneration (stale until `npm run generate` runs with forge `out/`)

Only `provenance.json` `artifacts.<name>.creationBytecodeSHA256` and `.templateRuntimeSHA256` for these six modules are known stale:

1. IntentValidator
2. ProtocolConfigRegistry
3. ArbitrationCaseManager
4. AtomCore
5. AssetRegistry
6. SettlementEngine

Everything else is predicted unchanged but unconfirmed until CI: all 16 `abiSHA256`, the other 10 modules' bytecode digests, `src/generated.ts` (ABIs, `typeStrings`, `schemas`, `delegationFields`) and `src/model.ts`. The CI step prints the patch; any diff beyond the twelve digest lines is a surprise to examine. `evidence/F0*`, `evidence/replay/*` and the `docs/*.vi.md` files are historical records of the bc2891f baseline and were left as written.

Until the digests are applied, `test/f03-provenance.test.ts` (16 tests) and `npm run verify` fail in CI at `check:generated` (provenance mismatch) and F03, and the replay/integration steps are skipped by job failure.

## CI regeneration step

After `npm ci`, "Regenerate SDK artifacts (non-gating, no write-back)":

- `continue-on-error: true`, `set +e`, `exit 0` at the end: it cannot fail the job.
- Runs `npm run generate`, then prints between `===== BEGIN SDK REGENERATION PATCH =====` and `===== END SDK REGENERATION PATCH =====`: `git diff --stat`, the diff of `sdk/typescript` without `generated.ts`, then the `generated.ts` diff.
- Copies `provenance.json`, `reference/*.json`, `src/generated.ts`, `src/model.ts` and `regeneration.patch` to `$RUNNER_TEMP/sdk-regenerated` and prints their sha256.
- Then runs `git checkout -- sdk/typescript`, so the committed bytes are restored and the later `npm run verify` still gates the commit rather than the regeneration. Without this restore the gate would pass trivially.
- `actions/upload-artifact@v4` (`if: always()`) publishes artifact `sdk-regenerated`, 14 days retention.
- No write-back: no push, no commit, workflow `permissions: contents: read` unchanged.

## BH closure table

| Finding | Contract fix in ba2491a | Solidity regression test | SDK change | Status |
|---|---|---|---|---|
| BH-01 (Medium) objectScope does not bind inventory | `IntentValidator._validateCommon`: when `quantity > 0`, `assetPolicy.assetId == IAssetRegistry(config.assetRegistry).assetIdFor(rootSeller, objectRef)` else `InvalidIntent`; `IAssetRegistry.assetIdFor` declared | `test/bughunter/BH01ObjectScopeInventory.t.sol` (4 tests; `SettlementCoreIntegration.t.sol` updated to canonical objectRef) | `prepareCreation` binding check; `read.canonicalAssetId`; tests in `bh-admission.test.ts` (BH-01 block) | Closed on SDK side; contract caveats below |
| BH-02 (Low) admission/settlement fee mismatch | `IntentValidator._validateCommon`: only `SIN/150` and `SUPPORTED_STABLECOIN/250` pass, else `InvalidFeeSnapshot` | `test/bughunter/BH02FeeSnapshotLock.t.sol` (`testNonCanonicalSnapshotRejectedAtAdmission`; `PolicyConfigV21.t.sol` fixture moved 100 to 150) | `assertAdmittedFeeSnapshot` used in `prepareCreation` (`quoteSettlement` already enforced the pair) | Closed on SDK side |
| BH-03 (Low) code-length authority check vs EIP-7702 EOAs | `_isValidAuthority` (reject empty code or `0xef0100` prefix) in `ArbitrationCaseManager` constructor (`ContractRequired`), `ProtocolConfigRegistry._validateAuthorityProfile` (`InvalidAuthorityProfile`), `IntentValidator._isAuthoritySetValid` (`InvalidIntent`) | `test/bughunter/BH03CodeLengthAuthority.t.sol` (see caveat: does not assert any revert) | `isContractAuthorityCode`, `authorityEndpointsAt`, `verifyAuthorityEndpoints`, check in `prepareCreation` for EITHER_ROOT | Closed on SDK side; Solidity test coverage incomplete |

## Observations on the contract fix (report only, Solidity untouched)

1. `BH03CodeLengthAuthority.t.sol` never asserts a revert. `testEIP7702DelegatedEOArejectedByIsValidAuthority` builds the ACM with five valid contracts, and the etched delegated address is only checked for its own bytes. Its comments admit this. None of the three rejection sites (ACM constructor, registry activation, IntentValidator creation) is exercised with a designator, so the BH-03 fix has no regression test.
2. `_isValidAuthority` is copy-pasted into three contracts (and the BH-02 rule is duplicated again, as ATP-C56 already notes). Drift risk; a shared library would remove it.
3. The ACM constructor reuses `ContractRequired` for the delegated-EOA case, which is misleading for diagnostics.
4. BH-01 was closed with recommendation (a) only. Seller sessions with `objectScope` and no `minUnitPrice` still pass `_validateTerms` (the docs now say such a session admits only zero-quantity actions). `testObjectScopedSellerSessionRejectedAtAdmission` and `testNoExpiryObjectOnlySessionRejectedAtAdmission` have identical bodies and neither creates the session they describe.
5. Registry activation still does not check fee snapshot values (the BH-02 root cause was the admission gap, which is closed, but a non-canonical fee module still activates and then rejects every creation).
6. `IntentValidator._validateRootEligibility` and `ArbitrationCaseManager` (about line 570) still treat any root with `code.length != 0` as a contract root, so a delegated-EOA root is handled as an ERC-1271 contract root. Consistent with the spec text, which restricts the designator exclusion to authority endpoints, but worth a conscious decision.
7. Cosmetic: new lines exceed the repo's formatting width and ACM gained a trailing blank line, so `forge fmt --check` may flag them.
