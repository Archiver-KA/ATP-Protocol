# C3 preview

Add a typed allowlist facade for public direct lifecycle, inventory and timeout actions, explicit ERC-20 approval to pinned Vault, prepared calldata previews, latest-state simulation, wallet/account/chain recheck and receipt reconciliation. No role-admin or internal consume/settle path is exposed. Creation helper reads config/fees, validates bound policy hashes and payer/refund, returns approval as separate action. Tests first assert exact decode, reject internal mutation/incorrect spender and distinguish timeout item success from finality.
