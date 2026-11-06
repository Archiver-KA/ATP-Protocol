# F01 review/fix preview

Review found: generic readView had no runtime verification; simulation called unpinned latest after a pinned deployment read; receipt timeout lost typed unknown/hash context. Add three behavioral regressions first, record RED and a snapshot digest, then fix and run C2 plus real-stack integration. Fixture-only corrections use explicit latest on Anvil and compare Ethereum addresses by value; the SDK never silently downgrades finalized reads.
