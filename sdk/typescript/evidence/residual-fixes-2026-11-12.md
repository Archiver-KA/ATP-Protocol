# Residual reviewer fixes after BH-01/02/03 (2026-11-12)

Base: `9a0c40e` on `claude/jolly-meitner-6o0hao`. Nothing here was compiled or tested locally:
forge, solc and anvil are not on the authoring machine. CI is the first build and test run.
Line numbers refer to the working tree as written.

## 1. De-duplicate the authority and fee rules (behaviour change: no)

### 1a. `ATPAuthority.isValidAuthority`

- New `src/libraries/ATPAuthority.sol:8`, an `internal view` function. Its body is the former
  private `_isValidAuthority` byte for byte. Code length 0 is invalid. Code of 3 or more bytes
  that starts with `0xef0100` is invalid. Everything else is valid, including 1- and 2-byte code.
- The three private copies were byte-identical before the change (same sha256 of the function
  text in all three files). They are removed, and the call sites now use the library:
  - `src/resolution/ArbitrationCaseManager.sol:213-224` (constructor, still `ContractRequired`)
  - `src/config/ProtocolConfigRegistry.sol:298-301` (still `InvalidAuthorityProfile`)
  - `src/core/IntentValidator.sol:383-389` (`_isAuthoritySetValid`, still `InvalidIntent`;
    the `&&` operand order is unchanged, so short-circuit order is unchanged)
- Why: removes the risk that the three copies drift apart.

### 1b. `ATPFeeRules.isAdmittedFeeSnapshot`

- New `src/libraries/ATPFeeRules.sol:11`: `internal pure`, `(feeClass, totalFeeBps)` returns
  `(SIN && 150) || (SUPPORTED_STABLECOIN && 250)`. It takes the two fields instead of the struct,
  so the calldata call sites and the memory call site can all use it without a copy.
- Call sites, each with its surrounding checks and error unchanged:
  - `src/core/IntentValidator.sol:250`: `revert InvalidFeeSnapshot()`
  - `src/settlement/SettlementEngine.sol:224`: `revert InvalidFeeSnapshot(feeClass, totalFeeBps)`
- ABI: no external or public function, event or error was added or changed in any existing
  contract. Libraries with only internal functions add nothing to a contract's ABI.

## 2. Activation-time SIN fee check (behaviour change: yes, stricter)

- `src/config/ProtocolConfigRegistry.sol:246` calls `_validateSinFeeSnapshot(feePolicy)` from
  `_validateBindingsAndRoles`. The call comes after the existing fee-policy binding checks and
  before the role checks. The function is at `:256`.
- How the registry gets the snapshot: from the config's own fee module, the same way AtomCore
  does at creation (`ISettlementFeePolicy(config.feePolicy).snapshot(token)`, see
  `src/core/AtomCore.sol:616`). The SIN token address is `feePolicy.sinToken()`, which is
  already part of `ISettlementFeePolicy`. The production `SettlementFeePolicy` sets it as a
  constructor-checked immutable, and the module prices it as SIN/150. The registry keeps no
  SIN address of its own. No storage was added.
- The rule: `sinToken() != address(0)`, and the snapshot has `feeClass == SIN` and passes
  `ATPFeeRules.isAdmittedFeeSnapshot`. Together that means exactly SIN/150. The class pin is
  needed because SUPPORTED_STABLECOIN/250 would pass the library rule, but it is the wrong class
  for the SIN token. If `sinToken()` or `snapshot()` reverts or is missing, the try/catch fails
  closed with the same error.
- Error: the existing `ModuleBindingMismatch(address module)` with the fee policy address. It is
  the error the registry already uses for an inconsistent fee module (`:235-244`). No new
  error, so the registry ABI is unchanged.
- Why: before this, a fee module whose SIN snapshot was not canonical could still become ACTIVE.
  Every SIN creation would then fail admission (BH-02 observation 5). Activation now refuses it.
- What it does not do: it checks only the SIN token. Stablecoins are listed one by one and can
  change after activation, and admission already enforces the pair for each Atom.

## 3. Tests (test code only)

New activation tests (`test/config/PolicyConfigV21.t.sol`):

- `testConfigActivationRejectsNonCanonicalSinFeeSnapshot` (`:595`): SIN/250, SIN/100, SIN/0,
  STABLECOIN/150, STABLECOIN/250, NONE/150 and NONE/0 each revert
  `ModuleBindingMismatch(feePolicy)`, leaving `activeConfigId == 0` and the config SETTLE_ONLY.
  Restoring SIN/150 then lets the same config activate.
- `testConfigActivationAcceptsCanonicalSinFeeSnapshot` (`:615`).
- `testConfigActivationRejectsZeroOrUnreadableSinToken` (`:624`): a zero `sinToken`, a
  reverting `snapshot` and a reverting `sinToken` are all rejected.
- `testFailedSinSnapshotActivationLeavesPreviousActiveConfigUntouched` (`:648`): config A is
  active. Config B, whose fee module reports STABLECOIN/250 for SIN, fails to activate. After
  that, A is still `activeConfigId` and ACTIVE, and B is SETTLE_ONLY.

Library agreement:

- `test/libraries/ATPLibraries.t.sol` (new). A harness puts each library next to a verbatim copy
  of the code it replaced. The tests are edge cases (empty, 1 byte, a 23-byte designator,
  `ef0000`, `00ef0100`, a real contract), a fuzz test that the authority rule matches the legacy
  code for arbitrary etched code that does not start with `ef01`, a fuzz test that a 23-byte
  `ef0100` designator for any delegate is rejected, an exhaustive class-by-bps table for the fee
  rule, and a fuzz test of the fee rule. Foundry's `vm.etch` only accepts `ef01`-prefixed code
  when it is a well-formed 23-byte designator, so short or malformed `ef01` prefixes (for example
  the 2-byte `ef01` or `ef0101`) are not exercised.

## CI result

Run 43142188454 on `1c8fc15`: green. The first full run on this change (43139972972) passed 361
of 365 tests; the four failures were in the new tests only (a `testFail`-prefixed name, which
Foundry no longer allows, and three `vm.etch` calls with malformed `ef01` prefixes) and were
fixed without touching `src/`.

## Formatter pass (follow-up)

`forge fmt` (v1.7.1, as in CI) now passes and `forge fmt --check` is a gating step right after
the forge build. The tree needed changes in four test files only (`test/bughunter/BH01*`,
`BH02*`, `BH03AuthorityRejection`, `BH03CodeLengthAuthority`); nothing under `src/` or `lib/`
changed, so the SDK source pin stays `8782011` and no bytecode or manifest digest changed.
`test/` is not part of the pinned manifest.

`BH02FeeSnapshotLock.t.sol` needed a workaround: with the five `address public immutable
override` declarations of `BH02NonCanonicalFeePolicy`, forge fmt 1.7.1 indents the whole next
contract and never converges (each pass flips one statement back and forth). Those declarations
are wrapped in `// forgefmt: disable-start` / `disable-end`; the rest of the file is formatted by
the tool. Green run on the formatter commit: 43226657187 (commit 5cc0b2b).
- Authority call sites: already covered by `test/bughunter/BH03AuthorityRejection.t.sol`. It
  covers the designator, empty code and a positive control at all three sites, in every role.
- Fee sites: `testValidatorAdmitsOnlyCanonicalFeeClassBpsPairs` (`PolicyConfigV21.t.sol:702`)
  covers IntentValidator. Before this, only STABLECOIN/300 (BH-02) and the dispute fields were
  covered. `test_NonAdmittedFeePairRevertsAtSettlement` (`test/settlement/SettlementEngine.t.sol:305`)
  covers SettlementEngine. That site had no negative test before. It expects the exact
  `InvalidFeeSnapshot(feeClass, totalFeeBps)` for five pairs, then settles with the canonical
  snapshot.

BH-01 rewrite (`test/bughunter/BH01ObjectScopeInventory.t.sol`). The two tests had identical
bodies, and neither created a session.

- `testObjectScopedSellerSessionRejectedAtAdmission` (`:114`) now creates the objectScope-only
  UNTIL_TIMESTAMP Seller session (with `minUnitPrice`). It asserts that the substitution is
  rejected at admission (`InvalidIntent`), that the session is still active, and that the
  premium inventory is untouched.
- `testNoExpiryObjectOnlySessionRejectedAtAdmission` (`:130`) now creates a NO_EXPIRY Seller
  session bounded only by profile and objectScope, with no `minUnitPrice` (accept and revise
  actions). It is accepted at creation. The substitution is rejected at admission. For a
  canonical quantity-10 Atom, `acceptOriginalWithSession` and `proposeRevisionWithSession`
  revert `MissingUnitPriceBound(SELL_ACCEPT_ORIGINAL)` and
  `MissingUnitPriceBound(SELL_PROPOSE_REVISION)`. A zero-quantity Atom under the same session
  is accepted and becomes ACTIVE.
- The helper `_createPendingWith(objectRef, assetId, quantity)` was added. `_createPending`
  delegates to it, and the salt now also includes the quantity. The other two BH-01 tests assert
  what they asserted before.

Mocks updated so existing activations still pass (the rule was not weakened):

- `test/config/PolicyConfigV21.t.sol` `ConfigModuleV21Mock`: added `sinToken`,
  `setSinToken`, `setSinSnapshot` and `snapshot`. The default is SIN/150.
- `test/bughunter/BH03AuthorityRejection.t.sol` `BH03Module`: added `sinToken` and a SIN/150
  `snapshot`.
- `test/bughunter/BH02FeeSnapshotLock.t.sol` `BH02NonCanonicalFeePolicy`: SIN/150 for its SIN
  token, STABLECOIN/300 for every other token. The PoC still activates and is still rejected at
  admission. The comment was updated.
- Every other `activateConfig` caller (deployment, lifecycle, seller delegation, settlement
  integration, fund exit, soak, BH-01, deploy script, SDK integration fixture) uses the real
  `SettlementFeePolicy`. Its SIN snapshot is SIN/150 by construction, so those callers need no
  change.

## 4. Formatting

- Lines added or touched are wrapped by hand to the fmt settings (line_length 100). This
  includes the lines from ba2491a that were too long: the four ACM constructor `if`s, the
  IntentValidator BH-02 comment and the `_isAuthoritySetValid` chain. The trailing blank line
  ba2491a added to ACM was removed.
- `.github/workflows/atp-sdk.yml`: a `forge fmt --check` step runs after the build, with
  `continue-on-error: true`. It becomes gating once the tree is confirmed clean.
- Lines over 100 characters that were already there and were left alone: two 101-character
  lines from before this change (`IntentValidator.sol` `IAuthorityProfileReadback manager = ...`
  and `SettlementEngine.sol` `result.heldDisputeFee = ...`), long string literals, the
  4-space-indented contracts in `PolicyConfigV21.t.sol`, and a few ba2491a test lines. The CI
  step shows whatever `forge fmt` would still change.

## 5. SDK pin

- `reference/source-sha256.json`: 293 entries (was 291). Four entries were re-hashed
  (ProtocolConfigRegistry, IntentValidator, ArbitrationCaseManager, SettlementEngine), and
  `src/libraries/ATPAuthority.sol` and `src/libraries/ATPFeeRules.sol` were added. All of `src/`
  is pinned, so the new libraries must be in the manifest. The file stays sorted and keeps its
  original serialization.
- `provenance.json`: `pinnedSourceFileCount` is 293 and `sourceManifestSHA256` is
  `9675d321c183401a17c73d02425934e830c847fd3194d17e9f2457b2dae31a79`. `generate.mjs` computes
  both from the manifest, so no script change is needed for them.
- `sourceCommit` still names `ba2491a` until the change is committed.
- Bytecode digests: only these four modules have a changed or added file in their import
  closure: IntentValidator, ProtocolConfigRegistry, ArbitrationCaseManager, SettlementEngine.
  Their `creationBytecodeSHA256` and `templateRuntimeSHA256` are stale until CI regenerates.
  The other 12 modules are expected to be unchanged.
- ABI: all 16 `abiSHA256` values, `src/generated.ts` and `src/model.ts` are expected to come out
  byte-identical, because no ABI changed.
- SDK mirrors: `src/fees.ts` `assertAdmittedFeeSnapshot` and `quoteSettlement` already enforce
  the same pair, and `src/validation.ts` `isContractAuthorityCode` already mirrors the authority
  rule. Neither needs a change. No SDK mirror of the activation check was added:
  `activateConfig` is governance-only, the SDK prepares no activation calls, and the contract is
  authoritative.

## 6. Observations deliberately not changed

- Seller objectScope sessions without `minUnitPrice` are still accepted by
  `DelegationManager._validateTerms`. This fails closed: every non-zero-quantity Seller action
  reverts `MissingUnitPriceBound`. Such a session is legitimate for zero-quantity (service)
  Atoms. The rewritten BH-01 test now demonstrates both outcomes.
- Contract-root detection by `code.length != 0` (IntentValidator root eligibility, ACM) still
  treats an EIP-7702 delegated EOA as a contract root. That is the stricter path (ERC-1271
  rather than ECDSA), roots are end users, and the spec limits the designator exclusion to
  authority endpoints.
- `ContractRequired` is kept for the designator case in the ACM constructor. A dedicated error
  would be clearer, but it would change the ACM ABI and `generated.ts`, for diagnostics only.
