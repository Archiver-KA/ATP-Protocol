# C4 preview

Add public session create/revoke/revokeAll and Core session actions with strict terms validation. Bind executor clones through factory implementation, clone runtime, root/operator/token/session and DelegationManager records before preparing execute/fund/sweep. A revoked session must still allow root sweep. No arbitrary executor selector or operator-as-payer shortcut. Tests first require public session ABI and valid zero-execution bounds, and reject unbounded/wrong seller and forbidden masks.
