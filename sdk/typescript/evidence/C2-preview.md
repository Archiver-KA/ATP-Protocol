# C2 preview

Add manifest-pinned deployment identities, canonical block-hash RPC reads, module/config binding checks, typed errors and provenance-bearing Atom reads. Reads have no wallet, never fabricate deadlines, keep each historical locator/config and distinguish failure from absence. Tests use malformed/reorg/wrong-chain and historical-config fixtures before real Anvil conformance in C7.
