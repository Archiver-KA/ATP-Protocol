// Generated from pinned Solidity artifacts; npm run generate. Do not edit.
export const abis = {
  "AtomCore": [
    {
      "type": "constructor",
      "inputs": [
        {
          "name": "configRegistry_",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "intentValidator_",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "SETTLEMENT_DECISION_TYPEHASH",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "acceptOriginal",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "acceptOriginalWithSession",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "sessionId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "acceptRevision",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "acceptRevisionWithSession",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "sessionId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "activeAtomsForConfig",
      "inputs": [
        {
          "name": "configId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "count",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "atomStatus",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "state",
          "type": "uint8",
          "internalType": "enum ATPTypes.AtomState"
        },
        {
          "name": "outcome",
          "type": "uint8",
          "internalType": "enum ATPTypes.TerminalOutcome"
        },
        {
          "name": "configId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "completionMode",
          "type": "uint8",
          "internalType": "enum ATPTypes.CompletionMode"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "cancelPending",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "configRegistry",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "address",
          "internalType": "contract IProtocolConfigRegistry"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "confirmCompletion",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "confirmCompletionWithSession",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "sessionId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "consumedIntent",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "consumed",
          "type": "bool",
          "internalType": "bool"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "createAndEscrow",
      "inputs": [
        {
          "name": "intent",
          "type": "tuple",
          "internalType": "struct ATPTypes.AtomIntent",
          "components": [
            {
              "name": "profileId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "rootBuyer",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "rootSeller",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "payer",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "refundBeneficiary",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "objectRef",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "quantity",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "settlementToken",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "grossValue",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "acceptanceMode",
              "type": "uint8",
              "internalType": "enum ATPTypes.AcceptanceMode"
            },
            {
              "name": "completionMode",
              "type": "uint8",
              "internalType": "enum ATPTypes.CompletionMode"
            },
            {
              "name": "timePolicyHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "assetPolicyHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "resolutionPolicyHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "expectedFeePolicyHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "commercialPolicyHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "configId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "intentDeadline",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "intentSalt",
              "type": "uint256",
              "internalType": "uint256"
            }
          ]
        },
        {
          "name": "timePolicy",
          "type": "tuple",
          "internalType": "struct ATPTypes.TimePolicy",
          "components": [
            {
              "name": "acceptanceWindow",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "reacceptanceWindow",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "executionDuration",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "challengeWindow",
              "type": "uint64",
              "internalType": "uint64"
            }
          ]
        },
        {
          "name": "assetPolicy",
          "type": "tuple",
          "internalType": "struct ATPTypes.AssetPolicy",
          "components": [
            {
              "name": "assetId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "releaseDisposition",
              "type": "uint8",
              "internalType": "enum ATPTypes.AssetDisposition"
            }
          ]
        },
        {
          "name": "resolutionPolicy",
          "type": "tuple",
          "internalType": "struct ATPTypes.ResolutionPolicy",
          "components": [
            {
              "name": "openingMode",
              "type": "uint8",
              "internalType": "enum ATPTypes.DisputeOpeningMode"
            },
            {
              "name": "authorityProfileHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "arbitrationAgreementHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "negotiationWindow",
              "type": "uint64",
              "internalType": "uint64"
            }
          ]
        },
        {
          "name": "buyerSignature",
          "type": "bytes",
          "internalType": "bytes"
        },
        {
          "name": "sellerSignature",
          "type": "bytes",
          "internalType": "bytes"
        },
        {
          "name": "buyerRootProof",
          "type": "bytes",
          "internalType": "bytes"
        },
        {
          "name": "sellerRootProof",
          "type": "bytes",
          "internalType": "bytes"
        }
      ],
      "outputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "createAndEscrowWithSession",
      "inputs": [
        {
          "name": "sessionId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "intent",
          "type": "tuple",
          "internalType": "struct ATPTypes.AtomIntent",
          "components": [
            {
              "name": "profileId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "rootBuyer",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "rootSeller",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "payer",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "refundBeneficiary",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "objectRef",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "quantity",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "settlementToken",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "grossValue",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "acceptanceMode",
              "type": "uint8",
              "internalType": "enum ATPTypes.AcceptanceMode"
            },
            {
              "name": "completionMode",
              "type": "uint8",
              "internalType": "enum ATPTypes.CompletionMode"
            },
            {
              "name": "timePolicyHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "assetPolicyHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "resolutionPolicyHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "expectedFeePolicyHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "commercialPolicyHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "configId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "intentDeadline",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "intentSalt",
              "type": "uint256",
              "internalType": "uint256"
            }
          ]
        },
        {
          "name": "timePolicy",
          "type": "tuple",
          "internalType": "struct ATPTypes.TimePolicy",
          "components": [
            {
              "name": "acceptanceWindow",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "reacceptanceWindow",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "executionDuration",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "challengeWindow",
              "type": "uint64",
              "internalType": "uint64"
            }
          ]
        },
        {
          "name": "assetPolicy",
          "type": "tuple",
          "internalType": "struct ATPTypes.AssetPolicy",
          "components": [
            {
              "name": "assetId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "releaseDisposition",
              "type": "uint8",
              "internalType": "enum ATPTypes.AssetDisposition"
            }
          ]
        },
        {
          "name": "resolutionPolicy",
          "type": "tuple",
          "internalType": "struct ATPTypes.ResolutionPolicy",
          "components": [
            {
              "name": "openingMode",
              "type": "uint8",
              "internalType": "enum ATPTypes.DisputeOpeningMode"
            },
            {
              "name": "authorityProfileHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "arbitrationAgreementHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "negotiationWindow",
              "type": "uint64",
              "internalType": "uint64"
            }
          ]
        },
        {
          "name": "sellerSignature",
          "type": "bytes",
          "internalType": "bytes"
        },
        {
          "name": "buyerRootProof",
          "type": "bytes",
          "internalType": "bytes"
        },
        {
          "name": "sellerRootProof",
          "type": "bytes",
          "internalType": "bytes"
        }
      ],
      "outputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "executeTimeout",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "finalized",
          "type": "bool",
          "internalType": "bool"
        }
      ],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "finalizeDisputeByAward",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "decision",
          "type": "tuple",
          "internalType": "struct ATPTypes.SettlementDecision",
          "components": [
            {
              "name": "outcome",
              "type": "uint8",
              "internalType": "enum ATPTypes.TerminalOutcome"
            },
            {
              "name": "sellerShareBps",
              "type": "uint16",
              "internalType": "uint16"
            },
            {
              "name": "entitledToBuyer",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "consumedForBuyer",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "unlockedToSeller",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "burned",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "resolutionId",
              "type": "bytes32",
              "internalType": "bytes32"
            }
          ]
        },
        {
          "name": "evidenceHash",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "contextHash",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "validUntil",
          "type": "uint64",
          "internalType": "uint64"
        },
        {
          "name": "authorityProof",
          "type": "bytes",
          "internalType": "bytes"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "finalizeDisputeByConsensus",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "route",
          "type": "uint8",
          "internalType": "enum IArbitrationCaseManager.ConsensusRoute"
        },
        {
          "name": "decision",
          "type": "tuple",
          "internalType": "struct ATPTypes.SettlementDecision",
          "components": [
            {
              "name": "outcome",
              "type": "uint8",
              "internalType": "enum ATPTypes.TerminalOutcome"
            },
            {
              "name": "sellerShareBps",
              "type": "uint16",
              "internalType": "uint16"
            },
            {
              "name": "entitledToBuyer",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "consumedForBuyer",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "unlockedToSeller",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "burned",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "resolutionId",
              "type": "bytes32",
              "internalType": "bytes32"
            }
          ]
        },
        {
          "name": "evidenceHash",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "contextHash",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "validUntil",
          "type": "uint64",
          "internalType": "uint64"
        },
        {
          "name": "first",
          "type": "tuple",
          "internalType": "struct IArbitrationCaseManager.SignerSignature",
          "components": [
            {
              "name": "signer",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "signature",
              "type": "bytes",
              "internalType": "bytes"
            }
          ]
        },
        {
          "name": "second",
          "type": "tuple",
          "internalType": "struct IArbitrationCaseManager.SignerSignature",
          "components": [
            {
              "name": "signer",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "signature",
              "type": "bytes",
              "internalType": "bytes"
            }
          ]
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "hashSettlementDecision",
      "inputs": [
        {
          "name": "decision",
          "type": "tuple",
          "internalType": "struct ATPTypes.SettlementDecision",
          "components": [
            {
              "name": "outcome",
              "type": "uint8",
              "internalType": "enum ATPTypes.TerminalOutcome"
            },
            {
              "name": "sellerShareBps",
              "type": "uint16",
              "internalType": "uint16"
            },
            {
              "name": "entitledToBuyer",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "consumedForBuyer",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "unlockedToSeller",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "burned",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "resolutionId",
              "type": "bytes32",
              "internalType": "bytes32"
            }
          ]
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "pure"
    },
    {
      "type": "function",
      "name": "intentValidator",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "address",
          "internalType": "contract IIntentValidator"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "isValidResolutionDecision",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "decision",
          "type": "tuple",
          "internalType": "struct ATPTypes.SettlementDecision",
          "components": [
            {
              "name": "outcome",
              "type": "uint8",
              "internalType": "enum ATPTypes.TerminalOutcome"
            },
            {
              "name": "sellerShareBps",
              "type": "uint16",
              "internalType": "uint16"
            },
            {
              "name": "entitledToBuyer",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "consumedForBuyer",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "unlockedToSeller",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "burned",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "resolutionId",
              "type": "bytes32",
              "internalType": "bytes32"
            }
          ]
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bool",
          "internalType": "bool"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "openDispute",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "pauseCreation",
      "inputs": [],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "paused",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bool",
          "internalType": "bool"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "proposeRevision",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "terms",
          "type": "tuple",
          "internalType": "struct ATPTypes.RevisionTerms",
          "components": [
            {
              "name": "completionMode",
              "type": "uint8",
              "internalType": "enum ATPTypes.CompletionMode"
            },
            {
              "name": "executionDuration",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "challengeWindow",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "proposalDeadline",
              "type": "uint64",
              "internalType": "uint64"
            }
          ]
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "proposeRevisionWithSession",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "sessionId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "terms",
          "type": "tuple",
          "internalType": "struct ATPTypes.RevisionTerms",
          "components": [
            {
              "name": "completionMode",
              "type": "uint8",
              "internalType": "enum ATPTypes.CompletionMode"
            },
            {
              "name": "executionDuration",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "challengeWindow",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "proposalDeadline",
              "type": "uint64",
              "internalType": "uint64"
            }
          ]
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "protocolVersion",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "string",
          "internalType": "string"
        }
      ],
      "stateMutability": "pure"
    },
    {
      "type": "function",
      "name": "receiptData",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "data",
          "type": "tuple",
          "internalType": "struct IAtomCore.ReceiptData",
          "components": [
            {
              "name": "atomId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "configId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "rootBuyer",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "rootSeller",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "objectRef",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "assetId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "quantity",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "openingMode",
              "type": "uint8",
              "internalType": "enum ATPTypes.DisputeOpeningMode"
            },
            {
              "name": "disputeOpened",
              "type": "bool",
              "internalType": "bool"
            },
            {
              "name": "openedBy",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "route",
              "type": "uint8",
              "internalType": "enum IAtomCore.FinalizationRoute"
            },
            {
              "name": "finalizedBy",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "outcome",
              "type": "uint8",
              "internalType": "enum ATPTypes.TerminalOutcome"
            },
            {
              "name": "sellerShareBps",
              "type": "uint16",
              "internalType": "uint16"
            },
            {
              "name": "decisionHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "evidenceHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "resolutionId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "caseNonce",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "finalizedAt",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "caseTraceSequence",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "caseTraceRoot",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "finalized",
              "type": "bool",
              "internalType": "bool"
            }
          ]
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "unpauseCreation",
      "inputs": [],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "event",
      "name": "AtomCreated",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "configId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "profileId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "rootBuyer",
          "type": "address",
          "indexed": false,
          "internalType": "address"
        },
        {
          "name": "rootSeller",
          "type": "address",
          "indexed": false,
          "internalType": "address"
        },
        {
          "name": "payer",
          "type": "address",
          "indexed": false,
          "internalType": "address"
        },
        {
          "name": "settlementToken",
          "type": "address",
          "indexed": false,
          "internalType": "address"
        },
        {
          "name": "grossValue",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        },
        {
          "name": "state",
          "type": "uint8",
          "indexed": false,
          "internalType": "enum ATPTypes.AtomState"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "AtomFinalized",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "outcome",
          "type": "uint8",
          "indexed": true,
          "internalType": "enum ATPTypes.TerminalOutcome"
        },
        {
          "name": "resolutionId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "route",
          "type": "uint8",
          "indexed": false,
          "internalType": "enum IAtomCore.FinalizationRoute"
        },
        {
          "name": "finalizedBy",
          "type": "address",
          "indexed": false,
          "internalType": "address"
        },
        {
          "name": "decisionHash",
          "type": "bytes32",
          "indexed": false,
          "internalType": "bytes32"
        },
        {
          "name": "buyerOut",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        },
        {
          "name": "sellerOut",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        },
        {
          "name": "companyFee",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        },
        {
          "name": "ecosystemFee",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        },
        {
          "name": "heldDisputeFee",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "AtomPolicySnapshot",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "objectRef",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "quantity",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        },
        {
          "name": "timePolicyHash",
          "type": "bytes32",
          "indexed": false,
          "internalType": "bytes32"
        },
        {
          "name": "assetPolicyHash",
          "type": "bytes32",
          "indexed": false,
          "internalType": "bytes32"
        },
        {
          "name": "resolutionPolicyHash",
          "type": "bytes32",
          "indexed": false,
          "internalType": "bytes32"
        },
        {
          "name": "feePolicyHash",
          "type": "bytes32",
          "indexed": false,
          "internalType": "bytes32"
        },
        {
          "name": "commercialPolicyHash",
          "type": "bytes32",
          "indexed": false,
          "internalType": "bytes32"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "DisputeOpened",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "openedBy",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "openingMode",
          "type": "uint8",
          "indexed": false,
          "internalType": "enum ATPTypes.DisputeOpeningMode"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "OriginalTermsAccepted",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "actor",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "Paused",
      "inputs": [
        {
          "name": "account",
          "type": "address",
          "indexed": false,
          "internalType": "address"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "RevisionAccepted",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "revisionHash",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "actor",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "RevisionProposed",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "revisionHash",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "actor",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "reacceptanceDeadline",
          "type": "uint64",
          "indexed": false,
          "internalType": "uint64"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "Unpaused",
      "inputs": [
        {
          "name": "account",
          "type": "address",
          "indexed": false,
          "internalType": "address"
        }
      ],
      "anonymous": false
    },
    {
      "type": "error",
      "name": "AtomNotFound",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "CaseProjectionMismatch",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "ConfigNotActive",
      "inputs": [
        {
          "name": "configId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "DeadlineNotReached",
      "inputs": [
        {
          "name": "deadline",
          "type": "uint64",
          "internalType": "uint64"
        }
      ]
    },
    {
      "type": "error",
      "name": "DeadlinePassed",
      "inputs": [
        {
          "name": "deadline",
          "type": "uint64",
          "internalType": "uint64"
        }
      ]
    },
    {
      "type": "error",
      "name": "DurationOverflow",
      "inputs": []
    },
    {
      "type": "error",
      "name": "EnforcedPause",
      "inputs": []
    },
    {
      "type": "error",
      "name": "ExpectedPause",
      "inputs": []
    },
    {
      "type": "error",
      "name": "IntentAlreadyConsumed",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "InvalidConsensusRoute",
      "inputs": [
        {
          "name": "route",
          "type": "uint8",
          "internalType": "enum IArbitrationCaseManager.ConsensusRoute"
        }
      ]
    },
    {
      "type": "error",
      "name": "InvalidDecision",
      "inputs": []
    },
    {
      "type": "error",
      "name": "InvalidDecisionSource",
      "inputs": [
        {
          "name": "source",
          "type": "uint8",
          "internalType": "enum IArbitrationCaseManager.DecisionSource"
        }
      ]
    },
    {
      "type": "error",
      "name": "InvalidFeeSnapshot",
      "inputs": []
    },
    {
      "type": "error",
      "name": "InvalidIntent",
      "inputs": []
    },
    {
      "type": "error",
      "name": "InvalidRevision",
      "inputs": []
    },
    {
      "type": "error",
      "name": "InvalidState",
      "inputs": [
        {
          "name": "current",
          "type": "uint8",
          "internalType": "enum ATPTypes.AtomState"
        }
      ]
    },
    {
      "type": "error",
      "name": "ReentrancyGuardReentrantCall",
      "inputs": []
    },
    {
      "type": "error",
      "name": "UnauthorizedPauseAuthority",
      "inputs": [
        {
          "name": "caller",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "UnauthorizedRoot",
      "inputs": [
        {
          "name": "expected",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "caller",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "UnauthorizedSubmitter",
      "inputs": [
        {
          "name": "expected",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "supplied",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "UnsupportedTimeoutState",
      "inputs": [
        {
          "name": "state",
          "type": "uint8",
          "internalType": "enum ATPTypes.AtomState"
        }
      ]
    },
    {
      "type": "error",
      "name": "ZeroAddress",
      "inputs": []
    }
  ],
  "IntentValidator": [
    {
      "type": "function",
      "name": "atomIdFor",
      "inputs": [
        {
          "name": "atomCore",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "authorizingRoot",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "intentSalt",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "domainSeparator",
      "inputs": [
        {
          "name": "atomCore",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "hashAssetPolicy",
      "inputs": [
        {
          "name": "policy",
          "type": "tuple",
          "internalType": "struct ATPTypes.AssetPolicy",
          "components": [
            {
              "name": "assetId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "releaseDisposition",
              "type": "uint8",
              "internalType": "enum ATPTypes.AssetDisposition"
            }
          ]
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "pure"
    },
    {
      "type": "function",
      "name": "hashAuthorityProfile",
      "inputs": [
        {
          "name": "profile",
          "type": "tuple",
          "internalType": "struct ATPTypes.AuthorityProfile",
          "components": [
            {
              "name": "sineraApprovalAuthority",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "sineraExecutionAuthority",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "caseAuthority",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "awardAuthority",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "awardCommitteeHash",
              "type": "bytes32",
              "internalType": "bytes32"
            }
          ]
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "pure"
    },
    {
      "type": "function",
      "name": "hashAuthoritySet",
      "inputs": [
        {
          "name": "authoritySet",
          "type": "tuple",
          "internalType": "struct ATPTypes.AuthoritySet",
          "components": [
            {
              "name": "rootBuyer",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "rootSeller",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "sineraApprovalAuthority",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "sineraExecutionAuthority",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "caseAuthority",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "awardAuthority",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "awardCommitteeHash",
              "type": "bytes32",
              "internalType": "bytes32"
            }
          ]
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "pure"
    },
    {
      "type": "function",
      "name": "hashFeeSnapshot",
      "inputs": [
        {
          "name": "fee",
          "type": "tuple",
          "internalType": "struct ATPTypes.FeeSnapshot",
          "components": [
            {
              "name": "feeClass",
              "type": "uint8",
              "internalType": "enum ATPTypes.FeeClass"
            },
            {
              "name": "totalFeeBps",
              "type": "uint16",
              "internalType": "uint16"
            },
            {
              "name": "companyTreasury",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "ecosystemTreasury",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "disputeFeeBps",
              "type": "uint16",
              "internalType": "uint16"
            },
            {
              "name": "selfSettlementFeeBps",
              "type": "uint16",
              "internalType": "uint16"
            },
            {
              "name": "disputeFeeTreasury",
              "type": "address",
              "internalType": "address"
            }
          ]
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "pure"
    },
    {
      "type": "function",
      "name": "hashIntentDigest",
      "inputs": [
        {
          "name": "atomCore",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "intent",
          "type": "tuple",
          "internalType": "struct ATPTypes.AtomIntent",
          "components": [
            {
              "name": "profileId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "rootBuyer",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "rootSeller",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "payer",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "refundBeneficiary",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "objectRef",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "quantity",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "settlementToken",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "grossValue",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "acceptanceMode",
              "type": "uint8",
              "internalType": "enum ATPTypes.AcceptanceMode"
            },
            {
              "name": "completionMode",
              "type": "uint8",
              "internalType": "enum ATPTypes.CompletionMode"
            },
            {
              "name": "timePolicyHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "assetPolicyHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "resolutionPolicyHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "expectedFeePolicyHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "commercialPolicyHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "configId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "intentDeadline",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "intentSalt",
              "type": "uint256",
              "internalType": "uint256"
            }
          ]
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "hashResolutionPolicy",
      "inputs": [
        {
          "name": "policy",
          "type": "tuple",
          "internalType": "struct ATPTypes.ResolutionPolicy",
          "components": [
            {
              "name": "openingMode",
              "type": "uint8",
              "internalType": "enum ATPTypes.DisputeOpeningMode"
            },
            {
              "name": "authorityProfileHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "arbitrationAgreementHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "negotiationWindow",
              "type": "uint64",
              "internalType": "uint64"
            }
          ]
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "pure"
    },
    {
      "type": "function",
      "name": "hashSettlementDecision",
      "inputs": [
        {
          "name": "decision",
          "type": "tuple",
          "internalType": "struct ATPTypes.SettlementDecision",
          "components": [
            {
              "name": "outcome",
              "type": "uint8",
              "internalType": "enum ATPTypes.TerminalOutcome"
            },
            {
              "name": "sellerShareBps",
              "type": "uint16",
              "internalType": "uint16"
            },
            {
              "name": "entitledToBuyer",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "consumedForBuyer",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "unlockedToSeller",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "burned",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "resolutionId",
              "type": "bytes32",
              "internalType": "bytes32"
            }
          ]
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "pure"
    },
    {
      "type": "function",
      "name": "hashTimePolicy",
      "inputs": [
        {
          "name": "policy",
          "type": "tuple",
          "internalType": "struct ATPTypes.TimePolicy",
          "components": [
            {
              "name": "acceptanceWindow",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "reacceptanceWindow",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "executionDuration",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "challengeWindow",
              "type": "uint64",
              "internalType": "uint64"
            }
          ]
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "pure"
    },
    {
      "type": "function",
      "name": "projectDisputeReceipt",
      "inputs": [
        {
          "name": "data",
          "type": "tuple",
          "internalType": "struct IIntentValidator.DisputeReceiptInput",
          "components": [
            {
              "name": "atomId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "configId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "rootBuyer",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "rootSeller",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "openedBy",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "route",
              "type": "uint8",
              "internalType": "enum IAtomCore.FinalizationRoute"
            },
            {
              "name": "decisionHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "finalizedBy",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "finalizedAt",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "finalized",
              "type": "bool",
              "internalType": "bool"
            }
          ]
        },
        {
          "name": "managerAddress",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [
        {
          "name": "evidenceHash",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "caseNonce",
          "type": "uint64",
          "internalType": "uint64"
        },
        {
          "name": "traceSequence",
          "type": "uint64",
          "internalType": "uint64"
        },
        {
          "name": "traceRoot",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "protocolVersion",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "string",
          "internalType": "string"
        }
      ],
      "stateMutability": "pure"
    },
    {
      "type": "function",
      "name": "validateDelegated",
      "inputs": [
        {
          "name": "intent",
          "type": "tuple",
          "internalType": "struct ATPTypes.AtomIntent",
          "components": [
            {
              "name": "profileId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "rootBuyer",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "rootSeller",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "payer",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "refundBeneficiary",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "objectRef",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "quantity",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "settlementToken",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "grossValue",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "acceptanceMode",
              "type": "uint8",
              "internalType": "enum ATPTypes.AcceptanceMode"
            },
            {
              "name": "completionMode",
              "type": "uint8",
              "internalType": "enum ATPTypes.CompletionMode"
            },
            {
              "name": "timePolicyHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "assetPolicyHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "resolutionPolicyHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "expectedFeePolicyHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "commercialPolicyHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "configId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "intentDeadline",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "intentSalt",
              "type": "uint256",
              "internalType": "uint256"
            }
          ]
        },
        {
          "name": "timePolicy",
          "type": "tuple",
          "internalType": "struct ATPTypes.TimePolicy",
          "components": [
            {
              "name": "acceptanceWindow",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "reacceptanceWindow",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "executionDuration",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "challengeWindow",
              "type": "uint64",
              "internalType": "uint64"
            }
          ]
        },
        {
          "name": "assetPolicy",
          "type": "tuple",
          "internalType": "struct ATPTypes.AssetPolicy",
          "components": [
            {
              "name": "assetId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "releaseDisposition",
              "type": "uint8",
              "internalType": "enum ATPTypes.AssetDisposition"
            }
          ]
        },
        {
          "name": "resolutionPolicy",
          "type": "tuple",
          "internalType": "struct ATPTypes.ResolutionPolicy",
          "components": [
            {
              "name": "openingMode",
              "type": "uint8",
              "internalType": "enum ATPTypes.DisputeOpeningMode"
            },
            {
              "name": "authorityProfileHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "arbitrationAgreementHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "negotiationWindow",
              "type": "uint64",
              "internalType": "uint64"
            }
          ]
        },
        {
          "name": "fee",
          "type": "tuple",
          "internalType": "struct ATPTypes.FeeSnapshot",
          "components": [
            {
              "name": "feeClass",
              "type": "uint8",
              "internalType": "enum ATPTypes.FeeClass"
            },
            {
              "name": "totalFeeBps",
              "type": "uint16",
              "internalType": "uint16"
            },
            {
              "name": "companyTreasury",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "ecosystemTreasury",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "disputeFeeBps",
              "type": "uint16",
              "internalType": "uint16"
            },
            {
              "name": "selfSettlementFeeBps",
              "type": "uint16",
              "internalType": "uint16"
            },
            {
              "name": "disputeFeeTreasury",
              "type": "address",
              "internalType": "address"
            }
          ]
        },
        {
          "name": "actor",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "sellerSignature",
          "type": "bytes",
          "internalType": "bytes"
        },
        {
          "name": "buyerRootProof",
          "type": "bytes",
          "internalType": "bytes"
        },
        {
          "name": "sellerRootProof",
          "type": "bytes",
          "internalType": "bytes"
        }
      ],
      "outputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "validateDirect",
      "inputs": [
        {
          "name": "intent",
          "type": "tuple",
          "internalType": "struct ATPTypes.AtomIntent",
          "components": [
            {
              "name": "profileId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "rootBuyer",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "rootSeller",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "payer",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "refundBeneficiary",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "objectRef",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "quantity",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "settlementToken",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "grossValue",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "acceptanceMode",
              "type": "uint8",
              "internalType": "enum ATPTypes.AcceptanceMode"
            },
            {
              "name": "completionMode",
              "type": "uint8",
              "internalType": "enum ATPTypes.CompletionMode"
            },
            {
              "name": "timePolicyHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "assetPolicyHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "resolutionPolicyHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "expectedFeePolicyHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "commercialPolicyHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "configId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "intentDeadline",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "intentSalt",
              "type": "uint256",
              "internalType": "uint256"
            }
          ]
        },
        {
          "name": "timePolicy",
          "type": "tuple",
          "internalType": "struct ATPTypes.TimePolicy",
          "components": [
            {
              "name": "acceptanceWindow",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "reacceptanceWindow",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "executionDuration",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "challengeWindow",
              "type": "uint64",
              "internalType": "uint64"
            }
          ]
        },
        {
          "name": "assetPolicy",
          "type": "tuple",
          "internalType": "struct ATPTypes.AssetPolicy",
          "components": [
            {
              "name": "assetId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "releaseDisposition",
              "type": "uint8",
              "internalType": "enum ATPTypes.AssetDisposition"
            }
          ]
        },
        {
          "name": "resolutionPolicy",
          "type": "tuple",
          "internalType": "struct ATPTypes.ResolutionPolicy",
          "components": [
            {
              "name": "openingMode",
              "type": "uint8",
              "internalType": "enum ATPTypes.DisputeOpeningMode"
            },
            {
              "name": "authorityProfileHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "arbitrationAgreementHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "negotiationWindow",
              "type": "uint64",
              "internalType": "uint64"
            }
          ]
        },
        {
          "name": "fee",
          "type": "tuple",
          "internalType": "struct ATPTypes.FeeSnapshot",
          "components": [
            {
              "name": "feeClass",
              "type": "uint8",
              "internalType": "enum ATPTypes.FeeClass"
            },
            {
              "name": "totalFeeBps",
              "type": "uint16",
              "internalType": "uint16"
            },
            {
              "name": "companyTreasury",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "ecosystemTreasury",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "disputeFeeBps",
              "type": "uint16",
              "internalType": "uint16"
            },
            {
              "name": "selfSettlementFeeBps",
              "type": "uint16",
              "internalType": "uint16"
            },
            {
              "name": "disputeFeeTreasury",
              "type": "address",
              "internalType": "address"
            }
          ]
        },
        {
          "name": "actor",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "buyerSignature",
          "type": "bytes",
          "internalType": "bytes"
        },
        {
          "name": "sellerSignature",
          "type": "bytes",
          "internalType": "bytes"
        },
        {
          "name": "buyerRootProof",
          "type": "bytes",
          "internalType": "bytes"
        },
        {
          "name": "sellerRootProof",
          "type": "bytes",
          "internalType": "bytes"
        }
      ],
      "outputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "error",
      "name": "CaseProjectionMismatch",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "IntentExpired",
      "inputs": [
        {
          "name": "deadline",
          "type": "uint64",
          "internalType": "uint64"
        }
      ]
    },
    {
      "type": "error",
      "name": "InvalidFeeSnapshot",
      "inputs": []
    },
    {
      "type": "error",
      "name": "InvalidIntent",
      "inputs": []
    },
    {
      "type": "error",
      "name": "InvalidPolicyHash",
      "inputs": []
    },
    {
      "type": "error",
      "name": "InvalidRootSignature",
      "inputs": [
        {
          "name": "root",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "RootRefundRequired",
      "inputs": []
    },
    {
      "type": "error",
      "name": "UnauthorizedPayer",
      "inputs": [
        {
          "name": "expected",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "actor",
          "type": "address",
          "internalType": "address"
        }
      ]
    }
  ],
  "ProtocolConfigRegistry": [
    {
      "type": "constructor",
      "inputs": [
        {
          "name": "admin",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "governance",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "CONFIG_ID_DOMAIN",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "DEFAULT_ADMIN_ROLE",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "GOVERNANCE_ROLE",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "PAUSER_ROLE",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "activateConfig",
      "inputs": [
        {
          "name": "configId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "activeConfigId",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "atomCore",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "bindAtomCore",
      "inputs": [
        {
          "name": "atomCore_",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "canPauseCreation",
      "inputs": [
        {
          "name": "account",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bool",
          "internalType": "bool"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "canUnpauseCreation",
      "inputs": [
        {
          "name": "account",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bool",
          "internalType": "bool"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "computeConfigId",
      "inputs": [
        {
          "name": "input",
          "type": "tuple",
          "internalType": "struct ProtocolConfigRegistry.ConfigInput",
          "components": [
            {
              "name": "escrowVault",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "assetRegistry",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "feePolicy",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "settlementEngine",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "delegationManager",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "arbitrationCaseManager",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "authorityProfileHash",
              "type": "bytes32",
              "internalType": "bytes32"
            }
          ]
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "getConfig",
      "inputs": [
        {
          "name": "configId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "config",
          "type": "tuple",
          "internalType": "struct IProtocolConfigRegistry.ModuleConfig",
          "components": [
            {
              "name": "escrowVault",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "assetRegistry",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "feePolicy",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "settlementEngine",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "delegationManager",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "arbitrationCaseManager",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "authorityProfileHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "status",
              "type": "uint8",
              "internalType": "enum ATPTypes.ConfigStatus"
            }
          ]
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "getRoleAdmin",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "grantRole",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "account",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "hasRole",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "account",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bool",
          "internalType": "bool"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "protocolVersion",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "string",
          "internalType": "string"
        }
      ],
      "stateMutability": "pure"
    },
    {
      "type": "function",
      "name": "registerConfig",
      "inputs": [
        {
          "name": "input",
          "type": "tuple",
          "internalType": "struct ProtocolConfigRegistry.ConfigInput",
          "components": [
            {
              "name": "escrowVault",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "assetRegistry",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "feePolicy",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "settlementEngine",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "delegationManager",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "arbitrationCaseManager",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "authorityProfileHash",
              "type": "bytes32",
              "internalType": "bytes32"
            }
          ]
        }
      ],
      "outputs": [
        {
          "name": "configId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "renounceRole",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "callerConfirmation",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "retireConfig",
      "inputs": [
        {
          "name": "configId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "revokeRole",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "account",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "supportsInterface",
      "inputs": [
        {
          "name": "interfaceId",
          "type": "bytes4",
          "internalType": "bytes4"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bool",
          "internalType": "bool"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "event",
      "name": "AtomCoreBound",
      "inputs": [
        {
          "name": "atomCore",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "ConfigActivated",
      "inputs": [
        {
          "name": "configId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "previousConfigId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "ConfigRegistered",
      "inputs": [
        {
          "name": "configId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "modules",
          "type": "tuple",
          "indexed": false,
          "internalType": "struct ProtocolConfigRegistry.ConfigInput",
          "components": [
            {
              "name": "escrowVault",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "assetRegistry",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "feePolicy",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "settlementEngine",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "delegationManager",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "arbitrationCaseManager",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "authorityProfileHash",
              "type": "bytes32",
              "internalType": "bytes32"
            }
          ]
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "ConfigRetired",
      "inputs": [
        {
          "name": "configId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "RoleAdminChanged",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "previousAdminRole",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "newAdminRole",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "RoleGranted",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "account",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "sender",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "RoleRevoked",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "account",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "sender",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        }
      ],
      "anonymous": false
    },
    {
      "type": "error",
      "name": "AccessControlBadConfirmation",
      "inputs": []
    },
    {
      "type": "error",
      "name": "AccessControlUnauthorizedAccount",
      "inputs": [
        {
          "name": "account",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "neededRole",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "AtomCoreAlreadySet",
      "inputs": []
    },
    {
      "type": "error",
      "name": "ConfigAlreadyExists",
      "inputs": [
        {
          "name": "configId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "ConfigNotFound",
      "inputs": [
        {
          "name": "configId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "ConfigNotSettleOnly",
      "inputs": [
        {
          "name": "configId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "ConfigStillInUse",
      "inputs": [
        {
          "name": "configId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "activeAtoms",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "escrows",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "locks",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "feeClaims",
          "type": "uint256",
          "internalType": "uint256"
        }
      ]
    },
    {
      "type": "error",
      "name": "InvalidAuthorityProfile",
      "inputs": [
        {
          "name": "authorityProfileHash",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "InvalidModule",
      "inputs": [
        {
          "name": "module",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "ModuleBindingMismatch",
      "inputs": [
        {
          "name": "module",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "ModuleVersionMismatch",
      "inputs": [
        {
          "name": "module",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "RoleWiringMissing",
      "inputs": [
        {
          "name": "module",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "role",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "account",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "ZeroAddress",
      "inputs": []
    }
  ],
  "AssetRegistry": [
    {
      "type": "constructor",
      "inputs": [
        {
          "name": "admin",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "atomCore_",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "DEFAULT_ADMIN_ROLE",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "ISSUER_ROLE",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "RESERVER_ROLE",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "SETTLER_ROLE",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "activeLocksForConfig",
      "inputs": [
        {
          "name": "configId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "activeCount",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "assetIdFor",
      "inputs": [
        {
          "name": "seller",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "objectRef",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "assetOf",
      "inputs": [
        {
          "name": "assetId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "tuple",
          "internalType": "struct AssetRegistry.AssetView",
          "components": [
            {
              "name": "seller",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "totalMinted",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "available",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "locked",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "entitled",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "consumed",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "burned",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "minimumQuantity",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "quantityStep",
              "type": "uint256",
              "internalType": "uint256"
            }
          ]
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "atomCore",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "conservationHolds",
      "inputs": [
        {
          "name": "assetId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bool",
          "internalType": "bool"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "consumedFor",
      "inputs": [
        {
          "name": "assetId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "beneficiary",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [
        {
          "name": "quantity",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "createAsset",
      "inputs": [
        {
          "name": "objectRef",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "initialQuantity",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "minimumQuantity",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "quantityStep",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "outputs": [
        {
          "name": "assetId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "createAssetFor",
      "inputs": [
        {
          "name": "seller",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "objectRef",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "initialQuantity",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "minimumQuantity",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "quantityStep",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "outputs": [
        {
          "name": "assetId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "entitlementOf",
      "inputs": [
        {
          "name": "assetId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "beneficiary",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [
        {
          "name": "quantity",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "getRoleAdmin",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "grantRole",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "account",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "hasRole",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "account",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bool",
          "internalType": "bool"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "increaseInventory",
      "inputs": [
        {
          "name": "assetId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "quantity",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "increaseInventoryFor",
      "inputs": [
        {
          "name": "assetId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "quantity",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "isValidSettlementDecision",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "decision",
          "type": "tuple",
          "internalType": "struct ATPTypes.SettlementDecision",
          "components": [
            {
              "name": "outcome",
              "type": "uint8",
              "internalType": "enum ATPTypes.TerminalOutcome"
            },
            {
              "name": "sellerShareBps",
              "type": "uint16",
              "internalType": "uint16"
            },
            {
              "name": "entitledToBuyer",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "consumedForBuyer",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "unlockedToSeller",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "burned",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "resolutionId",
              "type": "bytes32",
              "internalType": "bytes32"
            }
          ]
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bool",
          "internalType": "bool"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "lockOf",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "tuple",
          "internalType": "struct AssetRegistry.LockView",
          "components": [
            {
              "name": "configId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "assetId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "settlementEngine",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "seller",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "quantity",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "settled",
              "type": "bool",
              "internalType": "bool"
            }
          ]
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "lockedQuantity",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "protocolVersion",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "string",
          "internalType": "string"
        }
      ],
      "stateMutability": "pure"
    },
    {
      "type": "function",
      "name": "renounceRole",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "callerConfirmation",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "reserve",
      "inputs": [
        {
          "name": "configId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "assetId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "settlementEngine",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "seller",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "quantity",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "revokeRole",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "account",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "settle",
      "inputs": [
        {
          "name": "configId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "buyer",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "decision",
          "type": "tuple",
          "internalType": "struct ATPTypes.SettlementDecision",
          "components": [
            {
              "name": "outcome",
              "type": "uint8",
              "internalType": "enum ATPTypes.TerminalOutcome"
            },
            {
              "name": "sellerShareBps",
              "type": "uint16",
              "internalType": "uint16"
            },
            {
              "name": "entitledToBuyer",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "consumedForBuyer",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "unlockedToSeller",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "burned",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "resolutionId",
              "type": "bytes32",
              "internalType": "bytes32"
            }
          ]
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "supportsInterface",
      "inputs": [
        {
          "name": "interfaceId",
          "type": "bytes4",
          "internalType": "bytes4"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bool",
          "internalType": "bool"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "event",
      "name": "AssetCreated",
      "inputs": [
        {
          "name": "assetId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "seller",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "initialQuantity",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        },
        {
          "name": "minimumQuantity",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        },
        {
          "name": "quantityStep",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "AssetReserved",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "configId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "assetId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "settlementEngine",
          "type": "address",
          "indexed": false,
          "internalType": "address"
        },
        {
          "name": "seller",
          "type": "address",
          "indexed": false,
          "internalType": "address"
        },
        {
          "name": "quantity",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "AssetSettled",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "assetId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "buyer",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "entitledToBuyer",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        },
        {
          "name": "consumedForBuyer",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        },
        {
          "name": "unlockedToSeller",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        },
        {
          "name": "burned",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "InventoryIncreased",
      "inputs": [
        {
          "name": "assetId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "seller",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "quantity",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        },
        {
          "name": "totalMinted",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "RoleAdminChanged",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "previousAdminRole",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "newAdminRole",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "RoleGranted",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "account",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "sender",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "RoleRevoked",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "account",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "sender",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        }
      ],
      "anonymous": false
    },
    {
      "type": "error",
      "name": "AccessControlBadConfirmation",
      "inputs": []
    },
    {
      "type": "error",
      "name": "AccessControlUnauthorizedAccount",
      "inputs": [
        {
          "name": "account",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "neededRole",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "AssetAlreadyExists",
      "inputs": [
        {
          "name": "assetId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "AssetConservationViolation",
      "inputs": [
        {
          "name": "locked",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "distributed",
          "type": "uint256",
          "internalType": "uint256"
        }
      ]
    },
    {
      "type": "error",
      "name": "AssetNotFound",
      "inputs": [
        {
          "name": "assetId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "ConfigMismatch",
      "inputs": [
        {
          "name": "expected",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "supplied",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "InsufficientAvailable",
      "inputs": [
        {
          "name": "assetId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "requested",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "available",
          "type": "uint256",
          "internalType": "uint256"
        }
      ]
    },
    {
      "type": "error",
      "name": "InvalidBeneficiary",
      "inputs": []
    },
    {
      "type": "error",
      "name": "InvalidIdentifier",
      "inputs": []
    },
    {
      "type": "error",
      "name": "InvalidQuantity",
      "inputs": [
        {
          "name": "quantity",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "minimumQuantity",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "quantityStep",
          "type": "uint256",
          "internalType": "uint256"
        }
      ]
    },
    {
      "type": "error",
      "name": "InvalidUnit",
      "inputs": [
        {
          "name": "minimumQuantity",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "quantityStep",
          "type": "uint256",
          "internalType": "uint256"
        }
      ]
    },
    {
      "type": "error",
      "name": "LockAlreadyExists",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "LockAlreadySettled",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "LockNotFound",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "NotAssetSeller",
      "inputs": [
        {
          "name": "assetId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "caller",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "SellerMismatch",
      "inputs": [
        {
          "name": "assetId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "expected",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "supplied",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "UnauthorizedAtomCore",
      "inputs": [
        {
          "name": "caller",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "UnauthorizedSettlementEngine",
      "inputs": [
        {
          "name": "expected",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "caller",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "ZeroAddress",
      "inputs": []
    }
  ],
  "EscrowVault": [
    {
      "type": "constructor",
      "inputs": [
        {
          "name": "admin",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "atomCore_",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "DEFAULT_ADMIN_ROLE",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "DEPOSITOR_ROLE",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "EMERGENCY_ROLE",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "SETTLER_ROLE",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "activeEscrowsForConfig",
      "inputs": [
        {
          "name": "configId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "activeCount",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "activeFeeClaimsForConfig",
      "inputs": [
        {
          "name": "configId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "activeCount",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "atomCore",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "claimFee",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "kind",
          "type": "uint8",
          "internalType": "enum IEscrowVault.FeeKind"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "collectSinSaleFee",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "seller",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "sinToken",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "total",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "companyTreasury",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "ecosystemTreasury",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "deposit",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "configId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "settlementEngine",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "token",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "rootBuyer",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "payer",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "refundBeneficiary",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "amount",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "emergencyWithdrawExcess",
      "inputs": [
        {
          "name": "token",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "recipient",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "amount",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "escrowOf",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "tuple",
          "internalType": "struct IEscrowVault.EscrowView",
          "components": [
            {
              "name": "configId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "settlementEngine",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "token",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "rootBuyer",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "payer",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "refundBeneficiary",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "amount",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "settled",
              "type": "bool",
              "internalType": "bool"
            }
          ]
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "excessBalance",
      "inputs": [
        {
          "name": "token",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "feeClaimOf",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "kind",
          "type": "uint8",
          "internalType": "enum IEscrowVault.FeeKind"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "tuple",
          "internalType": "struct IEscrowVault.FeeClaimView",
          "components": [
            {
              "name": "configId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "token",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "recipient",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "amount",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "claimed",
              "type": "bool",
              "internalType": "bool"
            }
          ]
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "feeClaimsForRecipient",
      "inputs": [
        {
          "name": "configId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "token",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "recipient",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [
        {
          "name": "amount",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "getRoleAdmin",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "grantRole",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "account",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "hasRole",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "account",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bool",
          "internalType": "bool"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "isSolvent",
      "inputs": [
        {
          "name": "token",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bool",
          "internalType": "bool"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "protocolVersion",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "string",
          "internalType": "string"
        }
      ],
      "stateMutability": "pure"
    },
    {
      "type": "function",
      "name": "renounceRole",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "callerConfirmation",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "revokeRole",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "account",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "settle",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "buyerRecipient",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "buyerOut",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "sellerRecipient",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "sellerOut",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "companyTreasury",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "companyFee",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "ecosystemTreasury",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "ecosystemFee",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "disputeFeeTreasury",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "heldDisputeFee",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "supportsInterface",
      "inputs": [
        {
          "name": "interfaceId",
          "type": "bytes4",
          "internalType": "bytes4"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bool",
          "internalType": "bool"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "totalAccounted",
      "inputs": [
        {
          "name": "token",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [
        {
          "name": "amount",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "totalFeeClaims",
      "inputs": [
        {
          "name": "token",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [
        {
          "name": "amount",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "event",
      "name": "DisputeFeeHeld",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "token",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "feeTreasury",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "amount",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "EscrowDeposited",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "configId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "token",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "settlementEngine",
          "type": "address",
          "indexed": false,
          "internalType": "address"
        },
        {
          "name": "rootBuyer",
          "type": "address",
          "indexed": false,
          "internalType": "address"
        },
        {
          "name": "payer",
          "type": "address",
          "indexed": false,
          "internalType": "address"
        },
        {
          "name": "refundBeneficiary",
          "type": "address",
          "indexed": false,
          "internalType": "address"
        },
        {
          "name": "amount",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "EscrowSettled",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "token",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "buyerOut",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        },
        {
          "name": "sellerOut",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        },
        {
          "name": "companyFee",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        },
        {
          "name": "ecosystemFee",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        },
        {
          "name": "heldDisputeFee",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "ExcessWithdrawn",
      "inputs": [
        {
          "name": "token",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "recipient",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "amount",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "FeeClaimCreated",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "configId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "token",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "kind",
          "type": "uint8",
          "indexed": false,
          "internalType": "enum IEscrowVault.FeeKind"
        },
        {
          "name": "recipient",
          "type": "address",
          "indexed": false,
          "internalType": "address"
        },
        {
          "name": "amount",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "FeeClaimPaid",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "configId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "token",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "kind",
          "type": "uint8",
          "indexed": false,
          "internalType": "enum IEscrowVault.FeeKind"
        },
        {
          "name": "recipient",
          "type": "address",
          "indexed": false,
          "internalType": "address"
        },
        {
          "name": "amount",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "RoleAdminChanged",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "previousAdminRole",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "newAdminRole",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "RoleGranted",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "account",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "sender",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "RoleRevoked",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "account",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "sender",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        }
      ],
      "anonymous": false
    },
    {
      "type": "error",
      "name": "AccessControlBadConfirmation",
      "inputs": []
    },
    {
      "type": "error",
      "name": "AccessControlUnauthorizedAccount",
      "inputs": [
        {
          "name": "account",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "neededRole",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "AddressEmptyCode",
      "inputs": [
        {
          "name": "target",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "AddressInsufficientBalance",
      "inputs": [
        {
          "name": "account",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "DistributionMismatch",
      "inputs": [
        {
          "name": "escrowed",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "distributed",
          "type": "uint256",
          "internalType": "uint256"
        }
      ]
    },
    {
      "type": "error",
      "name": "EscrowAlreadyExists",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "EscrowAlreadySettled",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "EscrowNotFound",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "ExactDepositRequired",
      "inputs": [
        {
          "name": "expected",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "received",
          "type": "uint256",
          "internalType": "uint256"
        }
      ]
    },
    {
      "type": "error",
      "name": "ExactPayerDebitRequired",
      "inputs": [
        {
          "name": "expected",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "debited",
          "type": "uint256",
          "internalType": "uint256"
        }
      ]
    },
    {
      "type": "error",
      "name": "ExactPayoutRequired",
      "inputs": [
        {
          "name": "recipient",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "expected",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "vaultDebited",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "recipientCredited",
          "type": "uint256",
          "internalType": "uint256"
        }
      ]
    },
    {
      "type": "error",
      "name": "FailedInnerCall",
      "inputs": []
    },
    {
      "type": "error",
      "name": "FeeClaimAlreadyPaid",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "kind",
          "type": "uint8",
          "internalType": "enum IEscrowVault.FeeKind"
        }
      ]
    },
    {
      "type": "error",
      "name": "FeeClaimNotFound",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "kind",
          "type": "uint8",
          "internalType": "enum IEscrowVault.FeeKind"
        }
      ]
    },
    {
      "type": "error",
      "name": "InsolventToken",
      "inputs": [
        {
          "name": "token",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "balance",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "accounted",
          "type": "uint256",
          "internalType": "uint256"
        }
      ]
    },
    {
      "type": "error",
      "name": "InsufficientExcess",
      "inputs": [
        {
          "name": "requested",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "available",
          "type": "uint256",
          "internalType": "uint256"
        }
      ]
    },
    {
      "type": "error",
      "name": "InvalidIdentifier",
      "inputs": []
    },
    {
      "type": "error",
      "name": "InvalidRecipient",
      "inputs": [
        {
          "name": "recipient",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "ReentrancyGuardReentrantCall",
      "inputs": []
    },
    {
      "type": "error",
      "name": "SafeERC20FailedOperation",
      "inputs": [
        {
          "name": "token",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "UnauthorizedAtomCore",
      "inputs": [
        {
          "name": "caller",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "UnauthorizedSettlementEngine",
      "inputs": [
        {
          "name": "expected",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "caller",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "ZeroAddress",
      "inputs": []
    },
    {
      "type": "error",
      "name": "ZeroAmount",
      "inputs": []
    }
  ],
  "SettlementFeePolicy": [
    {
      "type": "constructor",
      "inputs": [
        {
          "name": "admin",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "tokenGuardian",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "escrowVault_",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "sinToken_",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "companyTreasury_",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "ecosystemTreasury_",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "disputeFeeTreasury_",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "DEFAULT_ADMIN_ROLE",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "DISPUTE_FEE_BPS",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "uint16",
          "internalType": "uint16"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "POLICY_ADMIN_ROLE",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "SELF_SETTLEMENT_FEE_BPS",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "uint16",
          "internalType": "uint16"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "SIN_TOTAL_FEE_BPS",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "uint16",
          "internalType": "uint16"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "STABLECOIN_TOTAL_FEE_BPS",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "uint16",
          "internalType": "uint16"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "TOKEN_GUARDIAN_ROLE",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "companyTreasury",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "disableStablecoin",
      "inputs": [
        {
          "name": "token",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "disputeFeeTreasury",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "ecosystemTreasury",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "enableStablecoin",
      "inputs": [
        {
          "name": "token",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "escrowVault",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "getRoleAdmin",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "grantRole",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "account",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "hasRole",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "account",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bool",
          "internalType": "bool"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "protocolVersion",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "string",
          "internalType": "string"
        }
      ],
      "stateMutability": "pure"
    },
    {
      "type": "function",
      "name": "publishSinRate",
      "inputs": [
        {
          "name": "stablecoin",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "numerator",
          "type": "uint64",
          "internalType": "uint64"
        },
        {
          "name": "denominator",
          "type": "uint64",
          "internalType": "uint64"
        },
        {
          "name": "validUntil",
          "type": "uint64",
          "internalType": "uint64"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "renounceRole",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "callerConfirmation",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "revokeRole",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "account",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "setSinRatePublisher",
      "inputs": [
        {
          "name": "stablecoin",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "publisher",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "sinRatePublisher",
      "inputs": [
        {
          "name": "stablecoin",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [
        {
          "name": "publisher",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "sinRates",
      "inputs": [
        {
          "name": "stablecoin",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [
        {
          "name": "numerator",
          "type": "uint64",
          "internalType": "uint64"
        },
        {
          "name": "denominator",
          "type": "uint64",
          "internalType": "uint64"
        },
        {
          "name": "validUntil",
          "type": "uint64",
          "internalType": "uint64"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "sinToken",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "snapshot",
      "inputs": [
        {
          "name": "token",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [
        {
          "name": "feeSnapshot",
          "type": "tuple",
          "internalType": "struct ATPTypes.FeeSnapshot",
          "components": [
            {
              "name": "feeClass",
              "type": "uint8",
              "internalType": "enum ATPTypes.FeeClass"
            },
            {
              "name": "totalFeeBps",
              "type": "uint16",
              "internalType": "uint16"
            },
            {
              "name": "companyTreasury",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "ecosystemTreasury",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "disputeFeeBps",
              "type": "uint16",
              "internalType": "uint16"
            },
            {
              "name": "selfSettlementFeeBps",
              "type": "uint16",
              "internalType": "uint16"
            },
            {
              "name": "disputeFeeTreasury",
              "type": "address",
              "internalType": "address"
            }
          ]
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "snapshotHash",
      "inputs": [
        {
          "name": "token",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "supportsInterface",
      "inputs": [
        {
          "name": "interfaceId",
          "type": "bytes4",
          "internalType": "bytes4"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bool",
          "internalType": "bool"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "tokenStatus",
      "inputs": [
        {
          "name": "token",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [
        {
          "name": "status",
          "type": "uint8",
          "internalType": "enum ISettlementFeePolicy.TokenStatus"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "event",
      "name": "RoleAdminChanged",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "previousAdminRole",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "newAdminRole",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "RoleGranted",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "account",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "sender",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "RoleRevoked",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "account",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "sender",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "SinRatePublished",
      "inputs": [
        {
          "name": "stablecoin",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "numerator",
          "type": "uint64",
          "indexed": false,
          "internalType": "uint64"
        },
        {
          "name": "denominator",
          "type": "uint64",
          "indexed": false,
          "internalType": "uint64"
        },
        {
          "name": "validUntil",
          "type": "uint64",
          "indexed": false,
          "internalType": "uint64"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "SinRatePublisherSet",
      "inputs": [
        {
          "name": "stablecoin",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "publisher",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "StablecoinStatusUpdated",
      "inputs": [
        {
          "name": "token",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "previousStatus",
          "type": "uint8",
          "indexed": false,
          "internalType": "enum ISettlementFeePolicy.TokenStatus"
        },
        {
          "name": "newStatus",
          "type": "uint8",
          "indexed": false,
          "internalType": "enum ISettlementFeePolicy.TokenStatus"
        },
        {
          "name": "actor",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        }
      ],
      "anonymous": false
    },
    {
      "type": "error",
      "name": "AccessControlBadConfirmation",
      "inputs": []
    },
    {
      "type": "error",
      "name": "AccessControlUnauthorizedAccount",
      "inputs": [
        {
          "name": "account",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "neededRole",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "InvalidEscrowVault",
      "inputs": [
        {
          "name": "escrowVault",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "InvalidSinRate",
      "inputs": []
    },
    {
      "type": "error",
      "name": "InvalidToken",
      "inputs": [
        {
          "name": "token",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "SINCannotBeStablecoin",
      "inputs": []
    },
    {
      "type": "error",
      "name": "StablecoinNotEnabled",
      "inputs": [
        {
          "name": "token",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "status",
          "type": "uint8",
          "internalType": "enum ISettlementFeePolicy.TokenStatus"
        }
      ]
    },
    {
      "type": "error",
      "name": "TreasuryCannotBeEscrowVault",
      "inputs": [
        {
          "name": "treasury",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "UnauthorizedRatePublisher",
      "inputs": [
        {
          "name": "stablecoin",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "caller",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "UnauthorizedTokenDisabler",
      "inputs": [
        {
          "name": "caller",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "UnsupportedSettlementToken",
      "inputs": [
        {
          "name": "token",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "ZeroAddress",
      "inputs": []
    }
  ],
  "SettlementEngine": [
    {
      "type": "constructor",
      "inputs": [
        {
          "name": "admin",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "atomCore_",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "escrowVault_",
          "type": "address",
          "internalType": "contract IEscrowVault"
        },
        {
          "name": "assetRegistry_",
          "type": "address",
          "internalType": "contract IAssetRegistry"
        },
        {
          "name": "feePolicy_",
          "type": "address",
          "internalType": "contract ISettlementFeePolicy"
        }
      ],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "ATOM_CORE_ROLE",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "DEFAULT_ADMIN_ROLE",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "assetRegistry",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "address",
          "internalType": "contract IAssetRegistry"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "atomCore",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "escrowVault",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "address",
          "internalType": "contract IEscrowVault"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "feePolicy",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "address",
          "internalType": "contract ISettlementFeePolicy"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "getRoleAdmin",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "grantRole",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "account",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "hasRole",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "account",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bool",
          "internalType": "bool"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "isValidDecision",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "decision",
          "type": "tuple",
          "internalType": "struct ATPTypes.SettlementDecision",
          "components": [
            {
              "name": "outcome",
              "type": "uint8",
              "internalType": "enum ATPTypes.TerminalOutcome"
            },
            {
              "name": "sellerShareBps",
              "type": "uint16",
              "internalType": "uint16"
            },
            {
              "name": "entitledToBuyer",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "consumedForBuyer",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "unlockedToSeller",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "burned",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "resolutionId",
              "type": "bytes32",
              "internalType": "bytes32"
            }
          ]
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bool",
          "internalType": "bool"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "protocolVersion",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "string",
          "internalType": "string"
        }
      ],
      "stateMutability": "pure"
    },
    {
      "type": "function",
      "name": "renounceRole",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "callerConfirmation",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "revokeRole",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "account",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "setSinFeeElection",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "maxSinFee",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "validUntil",
          "type": "uint64",
          "internalType": "uint64"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "settle",
      "inputs": [
        {
          "name": "configId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "rootBuyer",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "rootSeller",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "fee",
          "type": "tuple",
          "internalType": "struct ATPTypes.FeeSnapshot",
          "components": [
            {
              "name": "feeClass",
              "type": "uint8",
              "internalType": "enum ATPTypes.FeeClass"
            },
            {
              "name": "totalFeeBps",
              "type": "uint16",
              "internalType": "uint16"
            },
            {
              "name": "companyTreasury",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "ecosystemTreasury",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "disputeFeeBps",
              "type": "uint16",
              "internalType": "uint16"
            },
            {
              "name": "selfSettlementFeeBps",
              "type": "uint16",
              "internalType": "uint16"
            },
            {
              "name": "disputeFeeTreasury",
              "type": "address",
              "internalType": "address"
            }
          ]
        },
        {
          "name": "decision",
          "type": "tuple",
          "internalType": "struct ATPTypes.SettlementDecision",
          "components": [
            {
              "name": "outcome",
              "type": "uint8",
              "internalType": "enum ATPTypes.TerminalOutcome"
            },
            {
              "name": "sellerShareBps",
              "type": "uint16",
              "internalType": "uint16"
            },
            {
              "name": "entitledToBuyer",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "consumedForBuyer",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "unlockedToSeller",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "burned",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "resolutionId",
              "type": "bytes32",
              "internalType": "bytes32"
            }
          ]
        },
        {
          "name": "route",
          "type": "uint8",
          "internalType": "enum IAtomCore.FinalizationRoute"
        }
      ],
      "outputs": [
        {
          "name": "result",
          "type": "tuple",
          "internalType": "struct ATPTypes.SettlementResult",
          "components": [
            {
              "name": "buyerOut",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "sellerOut",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "companyFee",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "ecosystemFee",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "heldDisputeFee",
              "type": "uint256",
              "internalType": "uint256"
            }
          ]
        }
      ],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "settled",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "settled",
          "type": "bool",
          "internalType": "bool"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "sinFeeElections",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "maxSinFee",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "validUntil",
          "type": "uint64",
          "internalType": "uint64"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "supportsInterface",
      "inputs": [
        {
          "name": "interfaceId",
          "type": "bytes4",
          "internalType": "bytes4"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bool",
          "internalType": "bool"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "transferSinSaleFee",
      "inputs": [
        {
          "name": "seller",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "amount",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "event",
      "name": "RoleAdminChanged",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "previousAdminRole",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "newAdminRole",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "RoleGranted",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "account",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "sender",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "RoleRevoked",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "account",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "sender",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "SettlementExecuted",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "configId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "outcome",
          "type": "uint8",
          "indexed": true,
          "internalType": "enum ATPTypes.TerminalOutcome"
        },
        {
          "name": "buyerOut",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        },
        {
          "name": "sellerOut",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        },
        {
          "name": "companyFee",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        },
        {
          "name": "ecosystemFee",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        },
        {
          "name": "heldDisputeFee",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        },
        {
          "name": "resolutionId",
          "type": "bytes32",
          "indexed": false,
          "internalType": "bytes32"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "SinFeeElectionSet",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "seller",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "maxSinFee",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        },
        {
          "name": "validUntil",
          "type": "uint64",
          "indexed": false,
          "internalType": "uint64"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "SinSaleFeeFallback",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "SinSaleFeePaid",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "seller",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "sinToken",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "companyFee",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        },
        {
          "name": "ecosystemFee",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        }
      ],
      "anonymous": false
    },
    {
      "type": "error",
      "name": "AccessControlBadConfirmation",
      "inputs": []
    },
    {
      "type": "error",
      "name": "AccessControlUnauthorizedAccount",
      "inputs": [
        {
          "name": "account",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "neededRole",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "AddressEmptyCode",
      "inputs": [
        {
          "name": "target",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "AddressInsufficientBalance",
      "inputs": [
        {
          "name": "account",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "AlreadySettled",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "AssetConservationViolation",
      "inputs": [
        {
          "name": "locked",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "distributed",
          "type": "uint256",
          "internalType": "uint256"
        }
      ]
    },
    {
      "type": "error",
      "name": "ConfigMismatch",
      "inputs": [
        {
          "name": "expected",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "supplied",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "EscrowNotFound",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "FailedInnerCall",
      "inputs": []
    },
    {
      "type": "error",
      "name": "IneligibleSinFeeElection",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "InvalidDisputeFeeSnapshot",
      "inputs": [
        {
          "name": "disputeFeeBps",
          "type": "uint16",
          "internalType": "uint16"
        },
        {
          "name": "selfSettlementFeeBps",
          "type": "uint16",
          "internalType": "uint16"
        }
      ]
    },
    {
      "type": "error",
      "name": "InvalidElectionDeadline",
      "inputs": []
    },
    {
      "type": "error",
      "name": "InvalidFeeRecipient",
      "inputs": []
    },
    {
      "type": "error",
      "name": "InvalidFeeSnapshot",
      "inputs": [
        {
          "name": "feeClass",
          "type": "uint8",
          "internalType": "enum ATPTypes.FeeClass"
        },
        {
          "name": "totalFeeBps",
          "type": "uint16",
          "internalType": "uint16"
        }
      ]
    },
    {
      "type": "error",
      "name": "InvalidFinalizationRoute",
      "inputs": [
        {
          "name": "route",
          "type": "uint8",
          "internalType": "enum IAtomCore.FinalizationRoute"
        },
        {
          "name": "outcome",
          "type": "uint8",
          "internalType": "enum ATPTypes.TerminalOutcome"
        }
      ]
    },
    {
      "type": "error",
      "name": "InvalidIdentifier",
      "inputs": []
    },
    {
      "type": "error",
      "name": "InvalidModule",
      "inputs": [
        {
          "name": "module",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "InvalidOutcome",
      "inputs": [
        {
          "name": "outcome",
          "type": "uint8",
          "internalType": "enum ATPTypes.TerminalOutcome"
        },
        {
          "name": "sellerShareBps",
          "type": "uint16",
          "internalType": "uint16"
        }
      ]
    },
    {
      "type": "error",
      "name": "InvalidSeller",
      "inputs": []
    },
    {
      "type": "error",
      "name": "MathOverflowedMulDiv",
      "inputs": []
    },
    {
      "type": "error",
      "name": "ReentrancyGuardReentrantCall",
      "inputs": []
    },
    {
      "type": "error",
      "name": "RootBuyerMismatch",
      "inputs": [
        {
          "name": "expected",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "supplied",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "SafeERC20FailedOperation",
      "inputs": [
        {
          "name": "token",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "UnauthorizedAtomCore",
      "inputs": [
        {
          "name": "caller",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "UnauthorizedSeller",
      "inputs": [
        {
          "name": "caller",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "UnauthorizedVault",
      "inputs": [
        {
          "name": "caller",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "ZeroAddress",
      "inputs": []
    }
  ],
  "DelegationManager": [
    {
      "type": "constructor",
      "inputs": [
        {
          "name": "admin",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "atomCore_",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "ALL_DELEGATED_ACTIONS",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "CONSUMER_ROLE",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "DEFAULT_ADMIN_ROLE",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "SESSION_ID_V1",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "atomCore",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "computeSessionId",
      "inputs": [
        {
          "name": "terms",
          "type": "tuple",
          "internalType": "struct ATPTypes.DelegationTerms",
          "components": [
            {
              "name": "root",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "delegate",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "configId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "profileScope",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "settlementToken",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "counterpartyScope",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "objectScope",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "assetScope",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "commercialPolicyScope",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "assetPolicyScope",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "resolutionPolicyScope",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "completionModeMask",
              "type": "uint8",
              "internalType": "uint8"
            },
            {
              "name": "minAcceptanceWindow",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "maxAcceptanceWindow",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "minReacceptanceWindow",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "maxReacceptanceWindow",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "minExecutionDuration",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "maxExecutionDuration",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "minChallengeWindow",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "maxChallengeWindow",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "actionMask",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "lifetime",
              "type": "uint8",
              "internalType": "enum ATPTypes.DelegationLifetime"
            },
            {
              "name": "validUntil",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "periodSeconds",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "maxPerAtom",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "maxPerPeriod",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "lifetimeCap",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "maxQuantity",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "minGrossValue",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "minUnitPrice",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "maxUnitPrice",
              "type": "uint256",
              "internalType": "uint256"
            }
          ]
        },
        {
          "name": "epoch",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "nonce",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "createSession",
      "inputs": [
        {
          "name": "terms",
          "type": "tuple",
          "internalType": "struct ATPTypes.DelegationTerms",
          "components": [
            {
              "name": "root",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "delegate",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "configId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "profileScope",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "settlementToken",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "counterpartyScope",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "objectScope",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "assetScope",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "commercialPolicyScope",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "assetPolicyScope",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "resolutionPolicyScope",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "completionModeMask",
              "type": "uint8",
              "internalType": "uint8"
            },
            {
              "name": "minAcceptanceWindow",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "maxAcceptanceWindow",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "minReacceptanceWindow",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "maxReacceptanceWindow",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "minExecutionDuration",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "maxExecutionDuration",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "minChallengeWindow",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "maxChallengeWindow",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "actionMask",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "lifetime",
              "type": "uint8",
              "internalType": "enum ATPTypes.DelegationLifetime"
            },
            {
              "name": "validUntil",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "periodSeconds",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "maxPerAtom",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "maxPerPeriod",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "lifetimeCap",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "maxQuantity",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "minGrossValue",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "minUnitPrice",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "maxUnitPrice",
              "type": "uint256",
              "internalType": "uint256"
            }
          ]
        }
      ],
      "outputs": [
        {
          "name": "sessionId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "getRoleAdmin",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "grantRole",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "account",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "hasRole",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "account",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bool",
          "internalType": "bool"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "hashTerms",
      "inputs": [
        {
          "name": "terms",
          "type": "tuple",
          "internalType": "struct ATPTypes.DelegationTerms",
          "components": [
            {
              "name": "root",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "delegate",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "configId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "profileScope",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "settlementToken",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "counterpartyScope",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "objectScope",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "assetScope",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "commercialPolicyScope",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "assetPolicyScope",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "resolutionPolicyScope",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "completionModeMask",
              "type": "uint8",
              "internalType": "uint8"
            },
            {
              "name": "minAcceptanceWindow",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "maxAcceptanceWindow",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "minReacceptanceWindow",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "maxReacceptanceWindow",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "minExecutionDuration",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "maxExecutionDuration",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "minChallengeWindow",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "maxChallengeWindow",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "actionMask",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "lifetime",
              "type": "uint8",
              "internalType": "enum ATPTypes.DelegationLifetime"
            },
            {
              "name": "validUntil",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "periodSeconds",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "maxPerAtom",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "maxPerPeriod",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "lifetimeCap",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "maxQuantity",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "minGrossValue",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "minUnitPrice",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "maxUnitPrice",
              "type": "uint256",
              "internalType": "uint256"
            }
          ]
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "pure"
    },
    {
      "type": "function",
      "name": "isSessionActive",
      "inputs": [
        {
          "name": "sessionId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bool",
          "internalType": "bool"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "lifetimeSpent",
      "inputs": [
        {
          "name": "sessionId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "value",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "nextSessionNonce",
      "inputs": [
        {
          "name": "root",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [
        {
          "name": "nonce",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "protocolVersion",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "string",
          "internalType": "string"
        }
      ],
      "stateMutability": "pure"
    },
    {
      "type": "function",
      "name": "renounceRole",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "callerConfirmation",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "revokeAll",
      "inputs": [],
      "outputs": [
        {
          "name": "newEpoch",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "revokeRole",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "account",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "revokeSession",
      "inputs": [
        {
          "name": "sessionId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "rootEpoch",
      "inputs": [
        {
          "name": "root",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [
        {
          "name": "epoch",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "sessionConfig",
      "inputs": [
        {
          "name": "sessionId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "sessionDelegate",
      "inputs": [
        {
          "name": "sessionId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "sessionEpoch",
      "inputs": [
        {
          "name": "sessionId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "sessionNonce",
      "inputs": [
        {
          "name": "sessionId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "sessionRoot",
      "inputs": [
        {
          "name": "sessionId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "sessionSettlementToken",
      "inputs": [
        {
          "name": "sessionId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "sessionTerms",
      "inputs": [
        {
          "name": "sessionId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "tuple",
          "internalType": "struct ATPTypes.DelegationTerms",
          "components": [
            {
              "name": "root",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "delegate",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "configId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "profileScope",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "settlementToken",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "counterpartyScope",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "objectScope",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "assetScope",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "commercialPolicyScope",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "assetPolicyScope",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "resolutionPolicyScope",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "completionModeMask",
              "type": "uint8",
              "internalType": "uint8"
            },
            {
              "name": "minAcceptanceWindow",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "maxAcceptanceWindow",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "minReacceptanceWindow",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "maxReacceptanceWindow",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "minExecutionDuration",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "maxExecutionDuration",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "minChallengeWindow",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "maxChallengeWindow",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "actionMask",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "lifetime",
              "type": "uint8",
              "internalType": "enum ATPTypes.DelegationLifetime"
            },
            {
              "name": "validUntil",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "periodSeconds",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "maxPerAtom",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "maxPerPeriod",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "lifetimeCap",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "maxQuantity",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "minGrossValue",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "minUnitPrice",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "maxUnitPrice",
              "type": "uint256",
              "internalType": "uint256"
            }
          ]
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "spentByPeriod",
      "inputs": [
        {
          "name": "sessionId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "periodIndex",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "outputs": [
        {
          "name": "value",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "supportsInterface",
      "inputs": [
        {
          "name": "interfaceId",
          "type": "bytes4",
          "internalType": "bytes4"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bool",
          "internalType": "bool"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "validateAndConsume",
      "inputs": [
        {
          "name": "sessionId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "expectedRoot",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "actor",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "action",
          "type": "tuple",
          "internalType": "struct ATPTypes.DelegatedAction",
          "components": [
            {
              "name": "configId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "profileId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "settlementToken",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "counterparty",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "objectRef",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "assetId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "commercialPolicyHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "assetPolicyHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "resolutionPolicyHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "completionMode",
              "type": "uint8",
              "internalType": "enum ATPTypes.CompletionMode"
            },
            {
              "name": "acceptanceWindow",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "reacceptanceWindow",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "executionDuration",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "challengeWindow",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "action",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "value",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "spendValue",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "quantity",
              "type": "uint256",
              "internalType": "uint256"
            }
          ]
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "event",
      "name": "RoleAdminChanged",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "previousAdminRole",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "newAdminRole",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "RoleGranted",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "account",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "sender",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "RoleRevoked",
      "inputs": [
        {
          "name": "role",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "account",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "sender",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "RootEpochAdvanced",
      "inputs": [
        {
          "name": "root",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "previousEpoch",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        },
        {
          "name": "newEpoch",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "SessionConsumed",
      "inputs": [
        {
          "name": "sessionId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "consumer",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "actor",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "action",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        },
        {
          "name": "riskValue",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        },
        {
          "name": "spendValue",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        },
        {
          "name": "quantity",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        },
        {
          "name": "periodIndex",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        },
        {
          "name": "periodSpend",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        },
        {
          "name": "lifetimeSpend",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        },
        {
          "name": "oneShotConsumed",
          "type": "bool",
          "indexed": false,
          "internalType": "bool"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "SessionCreated",
      "inputs": [
        {
          "name": "sessionId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "root",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "delegate",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "epoch",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        },
        {
          "name": "nonce",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        },
        {
          "name": "termsHash",
          "type": "bytes32",
          "indexed": false,
          "internalType": "bytes32"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "SessionRevoked",
      "inputs": [
        {
          "name": "sessionId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "root",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        }
      ],
      "anonymous": false
    },
    {
      "type": "error",
      "name": "AcceptanceWindowOutOfBounds",
      "inputs": [
        {
          "name": "supplied",
          "type": "uint64",
          "internalType": "uint64"
        },
        {
          "name": "minimum",
          "type": "uint64",
          "internalType": "uint64"
        },
        {
          "name": "maximum",
          "type": "uint64",
          "internalType": "uint64"
        }
      ]
    },
    {
      "type": "error",
      "name": "AccessControlBadConfirmation",
      "inputs": []
    },
    {
      "type": "error",
      "name": "AccessControlUnauthorizedAccount",
      "inputs": [
        {
          "name": "account",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "neededRole",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "ActionNotAllowed",
      "inputs": [
        {
          "name": "action",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "actionMask",
          "type": "uint256",
          "internalType": "uint256"
        }
      ]
    },
    {
      "type": "error",
      "name": "ActorMismatch",
      "inputs": [
        {
          "name": "expected",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "actual",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "AssetMismatch",
      "inputs": [
        {
          "name": "expected",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "actual",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "AssetPolicyMismatch",
      "inputs": [
        {
          "name": "expected",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "actual",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "ChallengeWindowOutOfBounds",
      "inputs": [
        {
          "name": "supplied",
          "type": "uint64",
          "internalType": "uint64"
        },
        {
          "name": "minimum",
          "type": "uint64",
          "internalType": "uint64"
        },
        {
          "name": "maximum",
          "type": "uint64",
          "internalType": "uint64"
        }
      ]
    },
    {
      "type": "error",
      "name": "CommercialPolicyMismatch",
      "inputs": [
        {
          "name": "expected",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "actual",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "CompletionModeNotAllowed",
      "inputs": [
        {
          "name": "mode",
          "type": "uint8",
          "internalType": "enum ATPTypes.CompletionMode"
        },
        {
          "name": "mask",
          "type": "uint8",
          "internalType": "uint8"
        }
      ]
    },
    {
      "type": "error",
      "name": "ConfigMismatch",
      "inputs": [
        {
          "name": "expected",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "actual",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "CounterpartyMismatch",
      "inputs": [
        {
          "name": "expected",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "actual",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "ExecutionDurationOutOfBounds",
      "inputs": [
        {
          "name": "supplied",
          "type": "uint64",
          "internalType": "uint64"
        },
        {
          "name": "minimum",
          "type": "uint64",
          "internalType": "uint64"
        },
        {
          "name": "maximum",
          "type": "uint64",
          "internalType": "uint64"
        }
      ]
    },
    {
      "type": "error",
      "name": "GrossValueBelowMinimum",
      "inputs": [
        {
          "name": "attempted",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "minimum",
          "type": "uint256",
          "internalType": "uint256"
        }
      ]
    },
    {
      "type": "error",
      "name": "InvalidAction",
      "inputs": [
        {
          "name": "action",
          "type": "uint256",
          "internalType": "uint256"
        }
      ]
    },
    {
      "type": "error",
      "name": "InvalidActionMask",
      "inputs": [
        {
          "name": "actionMask",
          "type": "uint256",
          "internalType": "uint256"
        }
      ]
    },
    {
      "type": "error",
      "name": "InvalidConfigId",
      "inputs": []
    },
    {
      "type": "error",
      "name": "InvalidDelegationPolicy",
      "inputs": []
    },
    {
      "type": "error",
      "name": "InvalidExpiry",
      "inputs": [
        {
          "name": "lifetime",
          "type": "uint8",
          "internalType": "enum ATPTypes.DelegationLifetime"
        },
        {
          "name": "validUntil",
          "type": "uint64",
          "internalType": "uint64"
        }
      ]
    },
    {
      "type": "error",
      "name": "InvalidPeriodPolicy",
      "inputs": [
        {
          "name": "maxPerPeriod",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "periodSeconds",
          "type": "uint64",
          "internalType": "uint64"
        }
      ]
    },
    {
      "type": "error",
      "name": "InvalidSpendValue",
      "inputs": [
        {
          "name": "riskValue",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "spendValue",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "action",
          "type": "uint256",
          "internalType": "uint256"
        }
      ]
    },
    {
      "type": "error",
      "name": "LifetimeLimitExceeded",
      "inputs": [
        {
          "name": "attempted",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "remaining",
          "type": "uint256",
          "internalType": "uint256"
        }
      ]
    },
    {
      "type": "error",
      "name": "MissingUnitPriceBound",
      "inputs": [
        {
          "name": "action",
          "type": "uint256",
          "internalType": "uint256"
        }
      ]
    },
    {
      "type": "error",
      "name": "ObjectMismatch",
      "inputs": [
        {
          "name": "expected",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "actual",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "PerAtomLimitExceeded",
      "inputs": [
        {
          "name": "attempted",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "limit",
          "type": "uint256",
          "internalType": "uint256"
        }
      ]
    },
    {
      "type": "error",
      "name": "PeriodLimitExceeded",
      "inputs": [
        {
          "name": "attempted",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "remaining",
          "type": "uint256",
          "internalType": "uint256"
        }
      ]
    },
    {
      "type": "error",
      "name": "ProfileMismatch",
      "inputs": [
        {
          "name": "expected",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "actual",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "QuantityLimitExceeded",
      "inputs": [
        {
          "name": "attempted",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "limit",
          "type": "uint256",
          "internalType": "uint256"
        }
      ]
    },
    {
      "type": "error",
      "name": "ReacceptanceWindowOutOfBounds",
      "inputs": [
        {
          "name": "supplied",
          "type": "uint64",
          "internalType": "uint64"
        },
        {
          "name": "minimum",
          "type": "uint64",
          "internalType": "uint64"
        },
        {
          "name": "maximum",
          "type": "uint64",
          "internalType": "uint64"
        }
      ]
    },
    {
      "type": "error",
      "name": "ResolutionPolicyMismatch",
      "inputs": [
        {
          "name": "expected",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "actual",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "RootMismatch",
      "inputs": [
        {
          "name": "expected",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "actual",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "RootMustCreateSession",
      "inputs": [
        {
          "name": "caller",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "declaredRoot",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "SessionAlreadyExists",
      "inputs": [
        {
          "name": "sessionId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "SessionInactive",
      "inputs": [
        {
          "name": "sessionId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "SessionUnknown",
      "inputs": [
        {
          "name": "sessionId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "TokenMismatch",
      "inputs": [
        {
          "name": "expected",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "actual",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "UnauthorizedConsumer",
      "inputs": [
        {
          "name": "caller",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "UnauthorizedRoot",
      "inputs": [
        {
          "name": "caller",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "root",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "UnitPriceAboveMaximum",
      "inputs": [
        {
          "name": "value",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "quantity",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "maximum",
          "type": "uint256",
          "internalType": "uint256"
        }
      ]
    },
    {
      "type": "error",
      "name": "UnitPriceBelowMinimum",
      "inputs": [
        {
          "name": "value",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "quantity",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "minimum",
          "type": "uint256",
          "internalType": "uint256"
        }
      ]
    },
    {
      "type": "error",
      "name": "UnsafeNoExpiry",
      "inputs": []
    },
    {
      "type": "error",
      "name": "UnsafeSellerDelegation",
      "inputs": []
    },
    {
      "type": "error",
      "name": "ZeroAddress",
      "inputs": [
        {
          "name": "field",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    }
  ],
  "SessionExecutor": [
    {
      "type": "constructor",
      "inputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "CREATE_AND_ESCROW_WITH_SESSION_SELECTOR",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes4",
          "internalType": "bytes4"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "core",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "executeCreate",
      "inputs": [
        {
          "name": "coreCall",
          "type": "bytes",
          "internalType": "bytes"
        },
        {
          "name": "approvalAmount",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "outputs": [
        {
          "name": "returnData",
          "type": "bytes",
          "internalType": "bytes"
        }
      ],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "initialize",
      "inputs": [
        {
          "name": "root_",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "operator_",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "core_",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "settlementToken_",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "sessionId_",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "operator",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "root",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "sessionId",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "settlementToken",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "address",
          "internalType": "contract IERC20"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "sweepToRoot",
      "inputs": [],
      "outputs": [
        {
          "name": "amount",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "stateMutability": "nonpayable"
    },
    {
      "type": "event",
      "name": "CreateExecuted",
      "inputs": [
        {
          "name": "sessionId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "amount",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        },
        {
          "name": "returnData",
          "type": "bytes",
          "indexed": false,
          "internalType": "bytes"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "Initialized",
      "inputs": [
        {
          "name": "root",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "operator",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "core",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "settlementToken",
          "type": "address",
          "indexed": false,
          "internalType": "address"
        },
        {
          "name": "sessionId",
          "type": "bytes32",
          "indexed": false,
          "internalType": "bytes32"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "SweptToRoot",
      "inputs": [
        {
          "name": "token",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "root",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "amount",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        }
      ],
      "anonymous": false
    },
    {
      "type": "error",
      "name": "AddressEmptyCode",
      "inputs": [
        {
          "name": "target",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "AddressInsufficientBalance",
      "inputs": [
        {
          "name": "account",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "AlreadyInitialized",
      "inputs": []
    },
    {
      "type": "error",
      "name": "ApprovalAmountMismatch",
      "inputs": [
        {
          "name": "approvedAmount",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "grossValue",
          "type": "uint256",
          "internalType": "uint256"
        }
      ]
    },
    {
      "type": "error",
      "name": "EscrowVaultUnavailable",
      "inputs": [
        {
          "name": "configId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "FailedInnerCall",
      "inputs": []
    },
    {
      "type": "error",
      "name": "IntentPayerMismatch",
      "inputs": [
        {
          "name": "expected",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "actual",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "IntentRootMismatch",
      "inputs": [
        {
          "name": "expected",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "actual",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "InvalidCoreSelector",
      "inputs": [
        {
          "name": "selector",
          "type": "bytes4",
          "internalType": "bytes4"
        }
      ]
    },
    {
      "type": "error",
      "name": "ReentrancyGuardReentrantCall",
      "inputs": []
    },
    {
      "type": "error",
      "name": "RefundBeneficiaryMismatch",
      "inputs": [
        {
          "name": "expected",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "actual",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "SafeERC20FailedOperation",
      "inputs": [
        {
          "name": "token",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "SessionIdMismatch",
      "inputs": [
        {
          "name": "expected",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "actual",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "SettlementTokenMismatch",
      "inputs": [
        {
          "name": "expected",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "actual",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "TokenSpendMismatch",
      "inputs": [
        {
          "name": "expected",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "actual",
          "type": "uint256",
          "internalType": "uint256"
        }
      ]
    },
    {
      "type": "error",
      "name": "UnauthorizedOperator",
      "inputs": [
        {
          "name": "caller",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "UnauthorizedRoot",
      "inputs": [
        {
          "name": "caller",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "ZeroAddress",
      "inputs": [
        {
          "name": "field",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    }
  ],
  "SessionExecutorFactory": [
    {
      "type": "constructor",
      "inputs": [
        {
          "name": "core_",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "delegationManager_",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "core",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "createExecutor",
      "inputs": [
        {
          "name": "sessionId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "operator",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "settlementToken",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "userSalt",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "executor",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "delegationManager",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "address",
          "internalType": "contract IDelegationSessionView"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "executorForSession",
      "inputs": [
        {
          "name": "sessionId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "executor",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "executorSalt",
      "inputs": [
        {
          "name": "root",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "operator",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "settlementToken",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "userSalt",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "pure"
    },
    {
      "type": "function",
      "name": "implementation",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "predictExecutor",
      "inputs": [
        {
          "name": "root",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "operator",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "settlementToken",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "userSalt",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "event",
      "name": "ExecutorCreated",
      "inputs": [
        {
          "name": "sessionId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "root",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "executor",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "operator",
          "type": "address",
          "indexed": false,
          "internalType": "address"
        },
        {
          "name": "settlementToken",
          "type": "address",
          "indexed": false,
          "internalType": "address"
        },
        {
          "name": "userSalt",
          "type": "bytes32",
          "indexed": false,
          "internalType": "bytes32"
        }
      ],
      "anonymous": false
    },
    {
      "type": "error",
      "name": "ERC1167FailedCreateClone",
      "inputs": []
    },
    {
      "type": "error",
      "name": "ExecutorAlreadyExists",
      "inputs": [
        {
          "name": "sessionId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "executor",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "ExecutorBindingMismatch",
      "inputs": [
        {
          "name": "predicted",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "sessionDelegate",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "TokenBindingMismatch",
      "inputs": [
        {
          "name": "supplied",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "sessionToken",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "UnauthorizedRoot",
      "inputs": [
        {
          "name": "caller",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "root",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "UnknownOrInactiveSession",
      "inputs": [
        {
          "name": "sessionId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "ZeroAddress",
      "inputs": [
        {
          "name": "field",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    }
  ],
  "ArbitrationCaseManager": [
    {
      "type": "constructor",
      "inputs": [
        {
          "name": "atomCore_",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "sineraApprovalAuthority_",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "sineraExecutionAuthority_",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "caseAuthority_",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "awardAuthority_",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "AUTHORITY_PROFILE_TYPEHASH",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "AUTHORITY_SET_TYPEHASH",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "AWARD_COMMITTEE_TYPEHASH",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "AWARD_CONSUMED_TRACE_TYPEHASH",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "CASE_OPENED_TRACE_TYPEHASH",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "CASE_PHASE_TRACE_TYPEHASH",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "CASE_TRACE_DOMAIN",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "CASE_TRACE_STEP_TYPEHASH",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "CONSENSUS_CONSUMED_TRACE_TYPEHASH",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "DISPUTE_AWARD_TYPEHASH",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "DISPUTE_CONSENSUS_APPROVAL_TYPEHASH",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "FILING_ATTESTED_TRACE_TYPEHASH",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "FILING_TRACE_TYPEHASH",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "FILING_WINDOW",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "uint64",
          "internalType": "uint64"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "ROOT_ELIGIBILITY_TYPEHASH",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "advanceCase",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "resultingPhase",
          "type": "uint8",
          "internalType": "enum IArbitrationCaseManager.CasePhase"
        }
      ],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "atomCore",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "attestFiling",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "filingHash",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "proceedingHash",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "authorityProfileHash",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "awardAuthority",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "awardCommitteeHash",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "caseAuthority",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "caseSummary",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "summary",
          "type": "tuple",
          "internalType": "struct IArbitrationCaseManager.CaseSummary",
          "components": [
            {
              "name": "atomId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "configId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "resolutionPolicyHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "authorityProfileHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "authoritySetHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "caseGenesisHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "arbitrationAgreementHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "caseNonce",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "phase",
              "type": "uint8",
              "internalType": "enum IArbitrationCaseManager.CasePhase"
            },
            {
              "name": "source",
              "type": "uint8",
              "internalType": "enum IArbitrationCaseManager.DecisionSource"
            },
            {
              "name": "openedBy",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "rootBuyer",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "rootSeller",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "sineraApprovalAuthority",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "sineraExecutionAuthority",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "caseAuthority",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "openedAt",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "negotiationDeadline",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "awardEligibleAt",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "buyerFilingHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "sellerFilingHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "proceedingHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "decisionHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "evidenceHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "contextHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "firstSigner",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "secondSigner",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "submitter",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "consumedAt",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "traceSequence",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "caseTraceRoot",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "awardAuthority",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "awardCommitteeHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "awardProofHash",
              "type": "bytes32",
              "internalType": "bytes32"
            }
          ]
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "consumeAwardDecision",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "decision",
          "type": "tuple",
          "internalType": "struct ATPTypes.SettlementDecision",
          "components": [
            {
              "name": "outcome",
              "type": "uint8",
              "internalType": "enum ATPTypes.TerminalOutcome"
            },
            {
              "name": "sellerShareBps",
              "type": "uint16",
              "internalType": "uint16"
            },
            {
              "name": "entitledToBuyer",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "consumedForBuyer",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "unlockedToSeller",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "burned",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "resolutionId",
              "type": "bytes32",
              "internalType": "bytes32"
            }
          ]
        },
        {
          "name": "evidenceHash",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "contextHash",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "validUntil",
          "type": "uint64",
          "internalType": "uint64"
        },
        {
          "name": "authorityProof",
          "type": "bytes",
          "internalType": "bytes"
        },
        {
          "name": "submitter",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [
        {
          "name": "source",
          "type": "uint8",
          "internalType": "enum IArbitrationCaseManager.DecisionSource"
        }
      ],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "consumeConsensusDecision",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "route",
          "type": "uint8",
          "internalType": "enum IArbitrationCaseManager.ConsensusRoute"
        },
        {
          "name": "decision",
          "type": "tuple",
          "internalType": "struct ATPTypes.SettlementDecision",
          "components": [
            {
              "name": "outcome",
              "type": "uint8",
              "internalType": "enum ATPTypes.TerminalOutcome"
            },
            {
              "name": "sellerShareBps",
              "type": "uint16",
              "internalType": "uint16"
            },
            {
              "name": "entitledToBuyer",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "consumedForBuyer",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "unlockedToSeller",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "burned",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "resolutionId",
              "type": "bytes32",
              "internalType": "bytes32"
            }
          ]
        },
        {
          "name": "evidenceHash",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "contextHash",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "validUntil",
          "type": "uint64",
          "internalType": "uint64"
        },
        {
          "name": "first",
          "type": "tuple",
          "internalType": "struct IArbitrationCaseManager.SignerSignature",
          "components": [
            {
              "name": "signer",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "signature",
              "type": "bytes",
              "internalType": "bytes"
            }
          ]
        },
        {
          "name": "second",
          "type": "tuple",
          "internalType": "struct IArbitrationCaseManager.SignerSignature",
          "components": [
            {
              "name": "signer",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "signature",
              "type": "bytes",
              "internalType": "bytes"
            }
          ]
        },
        {
          "name": "submitter",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [
        {
          "name": "source",
          "type": "uint8",
          "internalType": "enum IArbitrationCaseManager.DecisionSource"
        }
      ],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "eip712Domain",
      "inputs": [],
      "outputs": [
        {
          "name": "fields",
          "type": "bytes1",
          "internalType": "bytes1"
        },
        {
          "name": "name",
          "type": "string",
          "internalType": "string"
        },
        {
          "name": "version",
          "type": "string",
          "internalType": "string"
        },
        {
          "name": "chainId",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "verifyingContract",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "salt",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "extensions",
          "type": "uint256[]",
          "internalType": "uint256[]"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "hashAwardApproval",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "decisionHash",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "evidenceHash",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "contextHash",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "validUntil",
          "type": "uint64",
          "internalType": "uint64"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "hashConsensusApproval",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "route",
          "type": "uint8",
          "internalType": "enum IArbitrationCaseManager.ConsensusRoute"
        },
        {
          "name": "decisionHash",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "evidenceHash",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "contextHash",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "validUntil",
          "type": "uint64",
          "internalType": "uint64"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "hashDecision",
      "inputs": [
        {
          "name": "decision",
          "type": "tuple",
          "internalType": "struct ATPTypes.SettlementDecision",
          "components": [
            {
              "name": "outcome",
              "type": "uint8",
              "internalType": "enum ATPTypes.TerminalOutcome"
            },
            {
              "name": "sellerShareBps",
              "type": "uint16",
              "internalType": "uint16"
            },
            {
              "name": "entitledToBuyer",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "consumedForBuyer",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "unlockedToSeller",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "burned",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "resolutionId",
              "type": "bytes32",
              "internalType": "bytes32"
            }
          ]
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "pure"
    },
    {
      "type": "function",
      "name": "hashRootEligibility",
      "inputs": [
        {
          "name": "intent",
          "type": "tuple",
          "internalType": "struct ATPTypes.AtomIntent",
          "components": [
            {
              "name": "profileId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "rootBuyer",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "rootSeller",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "payer",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "refundBeneficiary",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "objectRef",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "quantity",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "settlementToken",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "grossValue",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "acceptanceMode",
              "type": "uint8",
              "internalType": "enum ATPTypes.AcceptanceMode"
            },
            {
              "name": "completionMode",
              "type": "uint8",
              "internalType": "enum ATPTypes.CompletionMode"
            },
            {
              "name": "timePolicyHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "assetPolicyHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "resolutionPolicyHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "expectedFeePolicyHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "commercialPolicyHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "configId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "intentDeadline",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "intentSalt",
              "type": "uint256",
              "internalType": "uint256"
            }
          ]
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "openCase",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "configId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "openedBy",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "rootBuyer",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "rootSeller",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "policy",
          "type": "tuple",
          "internalType": "struct ATPTypes.ResolutionPolicy",
          "components": [
            {
              "name": "openingMode",
              "type": "uint8",
              "internalType": "enum ATPTypes.DisputeOpeningMode"
            },
            {
              "name": "authorityProfileHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "arbitrationAgreementHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "negotiationWindow",
              "type": "uint64",
              "internalType": "uint64"
            }
          ]
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "phaseOf",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "uint8",
          "internalType": "enum IArbitrationCaseManager.CasePhase"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "protocolVersion",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "string",
          "internalType": "string"
        }
      ],
      "stateMutability": "pure"
    },
    {
      "type": "function",
      "name": "sineraApprovalAuthority",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "sineraExecutionAuthority",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "submitFilingNotice",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "filingHash",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "validateRootEligibility",
      "inputs": [
        {
          "name": "intent",
          "type": "tuple",
          "internalType": "struct ATPTypes.AtomIntent",
          "components": [
            {
              "name": "profileId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "rootBuyer",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "rootSeller",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "payer",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "refundBeneficiary",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "objectRef",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "quantity",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "settlementToken",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "grossValue",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "acceptanceMode",
              "type": "uint8",
              "internalType": "enum ATPTypes.AcceptanceMode"
            },
            {
              "name": "completionMode",
              "type": "uint8",
              "internalType": "enum ATPTypes.CompletionMode"
            },
            {
              "name": "timePolicyHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "assetPolicyHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "resolutionPolicyHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "expectedFeePolicyHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "commercialPolicyHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "configId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "intentDeadline",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "intentSalt",
              "type": "uint256",
              "internalType": "uint256"
            }
          ]
        },
        {
          "name": "buyerRootProof",
          "type": "bytes",
          "internalType": "bytes"
        },
        {
          "name": "sellerRootProof",
          "type": "bytes",
          "internalType": "bytes"
        }
      ],
      "outputs": [],
      "stateMutability": "view"
    },
    {
      "type": "event",
      "name": "AwardDecisionConsumed",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "awardAuthority",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "decisionHash",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "authorityProofHash",
          "type": "bytes32",
          "indexed": false,
          "internalType": "bytes32"
        },
        {
          "name": "evidenceHash",
          "type": "bytes32",
          "indexed": false,
          "internalType": "bytes32"
        },
        {
          "name": "contextHash",
          "type": "bytes32",
          "indexed": false,
          "internalType": "bytes32"
        },
        {
          "name": "submitter",
          "type": "address",
          "indexed": false,
          "internalType": "address"
        },
        {
          "name": "consumedAt",
          "type": "uint64",
          "indexed": false,
          "internalType": "uint64"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "CaseOpened",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "configId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "openedBy",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "rootBuyer",
          "type": "address",
          "indexed": false,
          "internalType": "address"
        },
        {
          "name": "rootSeller",
          "type": "address",
          "indexed": false,
          "internalType": "address"
        },
        {
          "name": "resolutionPolicyHash",
          "type": "bytes32",
          "indexed": false,
          "internalType": "bytes32"
        },
        {
          "name": "authorityProfileHash",
          "type": "bytes32",
          "indexed": false,
          "internalType": "bytes32"
        },
        {
          "name": "authoritySetHash",
          "type": "bytes32",
          "indexed": false,
          "internalType": "bytes32"
        },
        {
          "name": "caseNonce",
          "type": "uint64",
          "indexed": false,
          "internalType": "uint64"
        },
        {
          "name": "openedAt",
          "type": "uint64",
          "indexed": false,
          "internalType": "uint64"
        },
        {
          "name": "negotiationDeadline",
          "type": "uint64",
          "indexed": false,
          "internalType": "uint64"
        },
        {
          "name": "caseGenesisHash",
          "type": "bytes32",
          "indexed": false,
          "internalType": "bytes32"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "CasePhaseChanged",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "previousPhase",
          "type": "uint8",
          "indexed": true,
          "internalType": "enum IArbitrationCaseManager.CasePhase"
        },
        {
          "name": "nextPhase",
          "type": "uint8",
          "indexed": true,
          "internalType": "enum IArbitrationCaseManager.CasePhase"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "CaseTraceCommitted",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "sequence",
          "type": "uint64",
          "indexed": true,
          "internalType": "uint64"
        },
        {
          "name": "eventKind",
          "type": "uint8",
          "indexed": true,
          "internalType": "enum IArbitrationCaseManager.CaseTraceKind"
        },
        {
          "name": "payloadHash",
          "type": "bytes32",
          "indexed": false,
          "internalType": "bytes32"
        },
        {
          "name": "caseTraceRoot",
          "type": "bytes32",
          "indexed": false,
          "internalType": "bytes32"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "ConsensusDecisionConsumed",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "source",
          "type": "uint8",
          "indexed": true,
          "internalType": "enum IArbitrationCaseManager.DecisionSource"
        },
        {
          "name": "decisionHash",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "evidenceHash",
          "type": "bytes32",
          "indexed": false,
          "internalType": "bytes32"
        },
        {
          "name": "contextHash",
          "type": "bytes32",
          "indexed": false,
          "internalType": "bytes32"
        },
        {
          "name": "firstSigner",
          "type": "address",
          "indexed": false,
          "internalType": "address"
        },
        {
          "name": "secondSigner",
          "type": "address",
          "indexed": false,
          "internalType": "address"
        },
        {
          "name": "submitter",
          "type": "address",
          "indexed": false,
          "internalType": "address"
        },
        {
          "name": "consumedAt",
          "type": "uint64",
          "indexed": false,
          "internalType": "uint64"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "EIP712DomainChanged",
      "inputs": [],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "FilingAttested",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "filingHash",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "proceedingHash",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "caseAuthority",
          "type": "address",
          "indexed": false,
          "internalType": "address"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "FilingNoticeSubmitted",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "root",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "filingHash",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        }
      ],
      "anonymous": false
    },
    {
      "type": "error",
      "name": "AwardNotEligible",
      "inputs": [
        {
          "name": "awardEligibleAt",
          "type": "uint64",
          "internalType": "uint64"
        }
      ]
    },
    {
      "type": "error",
      "name": "CaseAlreadyOpened",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "CaseNotOpened",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "ConsensusRouteClosed",
      "inputs": [
        {
          "name": "route",
          "type": "uint8",
          "internalType": "enum IArbitrationCaseManager.ConsensusRoute"
        },
        {
          "name": "negotiationDeadline",
          "type": "uint64",
          "internalType": "uint64"
        }
      ]
    },
    {
      "type": "error",
      "name": "ContractRequired",
      "inputs": [
        {
          "name": "actor",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "DuplicateSigner",
      "inputs": [
        {
          "name": "signer",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "DurationOverflow",
      "inputs": []
    },
    {
      "type": "error",
      "name": "FilingAlreadyAttested",
      "inputs": [
        {
          "name": "proceedingHash",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "FilingAlreadySubmitted",
      "inputs": [
        {
          "name": "root",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "InvalidAtomId",
      "inputs": []
    },
    {
      "type": "error",
      "name": "InvalidAuthorityProfile",
      "inputs": []
    },
    {
      "type": "error",
      "name": "InvalidAuthoritySet",
      "inputs": []
    },
    {
      "type": "error",
      "name": "InvalidAwardCommittee",
      "inputs": []
    },
    {
      "type": "error",
      "name": "InvalidCasePhase",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "phase",
          "type": "uint8",
          "internalType": "enum IArbitrationCaseManager.CasePhase"
        }
      ]
    },
    {
      "type": "error",
      "name": "InvalidCoalition",
      "inputs": []
    },
    {
      "type": "error",
      "name": "InvalidConsensusRoute",
      "inputs": [
        {
          "name": "route",
          "type": "uint8",
          "internalType": "enum IArbitrationCaseManager.ConsensusRoute"
        }
      ]
    },
    {
      "type": "error",
      "name": "InvalidDecision",
      "inputs": []
    },
    {
      "type": "error",
      "name": "InvalidHash",
      "inputs": []
    },
    {
      "type": "error",
      "name": "InvalidOpenedBy",
      "inputs": [
        {
          "name": "openedBy",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "InvalidResolutionPolicy",
      "inputs": []
    },
    {
      "type": "error",
      "name": "InvalidRootEligibilityProof",
      "inputs": [
        {
          "name": "root",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "InvalidShortString",
      "inputs": []
    },
    {
      "type": "error",
      "name": "InvalidSignature",
      "inputs": [
        {
          "name": "signer",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "InvalidSigner",
      "inputs": [
        {
          "name": "signer",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "NoTransitionAvailable",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "phase",
          "type": "uint8",
          "internalType": "enum IArbitrationCaseManager.CasePhase"
        }
      ]
    },
    {
      "type": "error",
      "name": "ReentrancyGuardReentrantCall",
      "inputs": []
    },
    {
      "type": "error",
      "name": "SignatureExpired",
      "inputs": [
        {
          "name": "validUntil",
          "type": "uint64",
          "internalType": "uint64"
        }
      ]
    },
    {
      "type": "error",
      "name": "StringTooLong",
      "inputs": [
        {
          "name": "str",
          "type": "string",
          "internalType": "string"
        }
      ]
    },
    {
      "type": "error",
      "name": "TraceSequenceOverflow",
      "inputs": []
    },
    {
      "type": "error",
      "name": "UnauthorizedAtomCore",
      "inputs": [
        {
          "name": "caller",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "UnauthorizedCaseAuthority",
      "inputs": [
        {
          "name": "caller",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "UnauthorizedFiler",
      "inputs": [
        {
          "name": "caller",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "UnauthorizedSubmitter",
      "inputs": [
        {
          "name": "submitter",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "UnknownFiling",
      "inputs": [
        {
          "name": "filingHash",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "ZeroAddress",
      "inputs": []
    }
  ],
  "ArbitrationAwardAuthority": [
    {
      "type": "constructor",
      "inputs": [
        {
          "name": "firstMember_",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "secondMember_",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "thirdMember_",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "COMMITTEE_TYPEHASH",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "committeeHash",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "isValidSignature",
      "inputs": [
        {
          "name": "digest",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "proof",
          "type": "bytes",
          "internalType": "bytes"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bytes4",
          "internalType": "bytes4"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "memberAt",
      "inputs": [
        {
          "name": "index",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "memberCount",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "stateMutability": "pure"
    },
    {
      "type": "function",
      "name": "members",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "address[3]",
          "internalType": "address[3]"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "protocolVersion",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "string",
          "internalType": "string"
        }
      ],
      "stateMutability": "pure"
    },
    {
      "type": "function",
      "name": "threshold",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "stateMutability": "pure"
    },
    {
      "type": "error",
      "name": "DuplicateMember",
      "inputs": [
        {
          "name": "member",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "InvalidMemberIndex",
      "inputs": [
        {
          "name": "index",
          "type": "uint256",
          "internalType": "uint256"
        }
      ]
    },
    {
      "type": "error",
      "name": "ZeroMember",
      "inputs": []
    }
  ],
  "TimeExecutor": [
    {
      "type": "constructor",
      "inputs": [
        {
          "name": "atomCore_",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "atomCore",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "address",
          "internalType": "contract IAtomCore"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "execute",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "finalized",
          "type": "bool",
          "internalType": "bool"
        }
      ],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "executeBatch",
      "inputs": [
        {
          "name": "atomIds",
          "type": "bytes32[]",
          "internalType": "bytes32[]"
        }
      ],
      "outputs": [
        {
          "name": "successes",
          "type": "bool[]",
          "internalType": "bool[]"
        },
        {
          "name": "finalizeds",
          "type": "bool[]",
          "internalType": "bool[]"
        }
      ],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "protocolVersion",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "string",
          "internalType": "string"
        }
      ],
      "stateMutability": "pure"
    },
    {
      "type": "event",
      "name": "TimeoutExecutionResult",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "caller",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "success",
          "type": "bool",
          "indexed": false,
          "internalType": "bool"
        },
        {
          "name": "finalized",
          "type": "bool",
          "indexed": false,
          "internalType": "bool"
        },
        {
          "name": "revertData",
          "type": "bytes",
          "indexed": false,
          "internalType": "bytes"
        }
      ],
      "anonymous": false
    },
    {
      "type": "error",
      "name": "ZeroAddress",
      "inputs": []
    }
  ],
  "ATPReceipt": [
    {
      "type": "constructor",
      "inputs": [
        {
          "name": "atomCore_",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "metadataRegistry_",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "SOULBOUND",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bool",
          "internalType": "bool"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "approve",
      "inputs": [
        {
          "name": "to",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "tokenId",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "atomCore",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "address",
          "internalType": "contract IAtomCore"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "atomKey",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "balanceOf",
      "inputs": [
        {
          "name": "owner",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "claim",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "tokenId",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "getApproved",
      "inputs": [
        {
          "name": "tokenId",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "isApprovedForAll",
      "inputs": [
        {
          "name": "owner",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "operator",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bool",
          "internalType": "bool"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "isClaimed",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "claimed",
          "type": "bool",
          "internalType": "bool"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "locked",
      "inputs": [
        {
          "name": "tokenId",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bool",
          "internalType": "bool"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "metadataRegistry",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "address",
          "internalType": "contract IATPMetadataRegistry"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "name",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "string",
          "internalType": "string"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "ownerOf",
      "inputs": [
        {
          "name": "tokenId",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "protocolVersion",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "string",
          "internalType": "string"
        }
      ],
      "stateMutability": "pure"
    },
    {
      "type": "function",
      "name": "receiptOf",
      "inputs": [
        {
          "name": "tokenId",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "tuple",
          "internalType": "struct ATPReceipt.ReceiptRecord",
          "components": [
            {
              "name": "atomId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "configId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "rootBuyer",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "rootSeller",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "objectRef",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "assetId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "quantity",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "openingMode",
              "type": "uint8",
              "internalType": "enum ATPTypes.DisputeOpeningMode"
            },
            {
              "name": "disputeOpened",
              "type": "bool",
              "internalType": "bool"
            },
            {
              "name": "openedBy",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "route",
              "type": "uint8",
              "internalType": "enum IAtomCore.FinalizationRoute"
            },
            {
              "name": "finalizedBy",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "outcome",
              "type": "uint8",
              "internalType": "enum ATPTypes.TerminalOutcome"
            },
            {
              "name": "sellerShareBps",
              "type": "uint16",
              "internalType": "uint16"
            },
            {
              "name": "decisionHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "evidenceHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "resolutionId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "caseNonce",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "finalizedAt",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "caseTraceSequence",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "caseTraceRoot",
              "type": "bytes32",
              "internalType": "bytes32"
            }
          ]
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "safeTransferFrom",
      "inputs": [
        {
          "name": "from",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "to",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "tokenId",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "safeTransferFrom",
      "inputs": [
        {
          "name": "from",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "to",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "tokenId",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "data",
          "type": "bytes",
          "internalType": "bytes"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "setApprovalForAll",
      "inputs": [
        {
          "name": "operator",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "approved",
          "type": "bool",
          "internalType": "bool"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "supportsInterface",
      "inputs": [
        {
          "name": "interfaceId",
          "type": "bytes4",
          "internalType": "bytes4"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bool",
          "internalType": "bool"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "symbol",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "string",
          "internalType": "string"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "tokenIdFor",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "stateMutability": "pure"
    },
    {
      "type": "function",
      "name": "tokenURI",
      "inputs": [
        {
          "name": "tokenId",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "string",
          "internalType": "string"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "transferFrom",
      "inputs": [
        {
          "name": "from",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "to",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "tokenId",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "event",
      "name": "Approval",
      "inputs": [
        {
          "name": "owner",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "approved",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "tokenId",
          "type": "uint256",
          "indexed": true,
          "internalType": "uint256"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "ApprovalForAll",
      "inputs": [
        {
          "name": "owner",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "operator",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "approved",
          "type": "bool",
          "indexed": false,
          "internalType": "bool"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "Locked",
      "inputs": [
        {
          "name": "tokenId",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "ReceiptClaimed",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "tokenId",
          "type": "uint256",
          "indexed": true,
          "internalType": "uint256"
        },
        {
          "name": "rootBuyer",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "claimer",
          "type": "address",
          "indexed": false,
          "internalType": "address"
        },
        {
          "name": "route",
          "type": "uint8",
          "indexed": false,
          "internalType": "enum IAtomCore.FinalizationRoute"
        },
        {
          "name": "outcome",
          "type": "uint8",
          "indexed": false,
          "internalType": "enum ATPTypes.TerminalOutcome"
        },
        {
          "name": "decisionHash",
          "type": "bytes32",
          "indexed": false,
          "internalType": "bytes32"
        },
        {
          "name": "caseTraceRoot",
          "type": "bytes32",
          "indexed": false,
          "internalType": "bytes32"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "Transfer",
      "inputs": [
        {
          "name": "from",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "to",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "tokenId",
          "type": "uint256",
          "indexed": true,
          "internalType": "uint256"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "Unlocked",
      "inputs": [
        {
          "name": "tokenId",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        }
      ],
      "anonymous": false
    },
    {
      "type": "error",
      "name": "AtomNotFinalized",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "ERC721IncorrectOwner",
      "inputs": [
        {
          "name": "sender",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "tokenId",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "owner",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "ERC721InsufficientApproval",
      "inputs": [
        {
          "name": "operator",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "tokenId",
          "type": "uint256",
          "internalType": "uint256"
        }
      ]
    },
    {
      "type": "error",
      "name": "ERC721InvalidApprover",
      "inputs": [
        {
          "name": "approver",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "ERC721InvalidOperator",
      "inputs": [
        {
          "name": "operator",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "ERC721InvalidOwner",
      "inputs": [
        {
          "name": "owner",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "ERC721InvalidReceiver",
      "inputs": [
        {
          "name": "receiver",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "ERC721InvalidSender",
      "inputs": [
        {
          "name": "sender",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "ERC721NonexistentToken",
      "inputs": [
        {
          "name": "tokenId",
          "type": "uint256",
          "internalType": "uint256"
        }
      ]
    },
    {
      "type": "error",
      "name": "InvalidAtomId",
      "inputs": []
    },
    {
      "type": "error",
      "name": "InvalidModule",
      "inputs": [
        {
          "name": "module",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "InvalidReceiptData",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "ReceiptAlreadyClaimed",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "ReceiptIsSoulbound",
      "inputs": [
        {
          "name": "tokenId",
          "type": "uint256",
          "internalType": "uint256"
        }
      ]
    },
    {
      "type": "error",
      "name": "StringsInsufficientHexLength",
      "inputs": [
        {
          "name": "value",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "length",
          "type": "uint256",
          "internalType": "uint256"
        }
      ]
    },
    {
      "type": "error",
      "name": "ZeroAddress",
      "inputs": []
    }
  ],
  "ATPMetadataRegistry": [
    {
      "type": "constructor",
      "inputs": [
        {
          "name": "atomCore_",
          "type": "address",
          "internalType": "address"
        }
      ],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "MAX_PARENT_ATOMS",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "MAX_URI_BYTES",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "atomCore",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "address",
          "internalType": "contract IAtomCore"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "atomKey",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "atomKeyFor",
      "inputs": [
        {
          "name": "chainId",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "core",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "pure"
    },
    {
      "type": "function",
      "name": "latestMetadata",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "publisher",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "tuple",
          "internalType": "struct IATPMetadataRegistry.MetadataRecord",
          "components": [
            {
              "name": "atomKey",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "atomId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "configId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "objectRef",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "assetId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "decisionHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "finalizedAt",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "publisher",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "revision",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "publishedAt",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "schemaVersion",
              "type": "uint32",
              "internalType": "uint32"
            },
            {
              "name": "contentDigest",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "previousContentDigest",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "metadataURI",
              "type": "string",
              "internalType": "string"
            },
            {
              "name": "rwaBinding",
              "type": "tuple",
              "internalType": "struct IATPMetadataRegistry.RWABinding",
              "components": [
                {
                  "name": "chainId",
                  "type": "uint256",
                  "internalType": "uint256"
                },
                {
                  "name": "tokenContract",
                  "type": "address",
                  "internalType": "address"
                },
                {
                  "name": "tokenId",
                  "type": "uint256",
                  "internalType": "uint256"
                },
                {
                  "name": "lotRef",
                  "type": "bytes32",
                  "internalType": "bytes32"
                }
              ]
            },
            {
              "name": "parentAtomKeys",
              "type": "bytes32[]",
              "internalType": "bytes32[]"
            }
          ]
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "latestRevision",
      "inputs": [
        {
          "name": "key",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "publisher",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [
        {
          "name": "revision",
          "type": "uint64",
          "internalType": "uint64"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "metadataAt",
      "inputs": [
        {
          "name": "key",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "publisher",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "revision",
          "type": "uint64",
          "internalType": "uint64"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "tuple",
          "internalType": "struct IATPMetadataRegistry.MetadataRecord",
          "components": [
            {
              "name": "atomKey",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "atomId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "configId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "objectRef",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "assetId",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "decisionHash",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "finalizedAt",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "publisher",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "revision",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "publishedAt",
              "type": "uint64",
              "internalType": "uint64"
            },
            {
              "name": "schemaVersion",
              "type": "uint32",
              "internalType": "uint32"
            },
            {
              "name": "contentDigest",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "previousContentDigest",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "metadataURI",
              "type": "string",
              "internalType": "string"
            },
            {
              "name": "rwaBinding",
              "type": "tuple",
              "internalType": "struct IATPMetadataRegistry.RWABinding",
              "components": [
                {
                  "name": "chainId",
                  "type": "uint256",
                  "internalType": "uint256"
                },
                {
                  "name": "tokenContract",
                  "type": "address",
                  "internalType": "address"
                },
                {
                  "name": "tokenId",
                  "type": "uint256",
                  "internalType": "uint256"
                },
                {
                  "name": "lotRef",
                  "type": "bytes32",
                  "internalType": "bytes32"
                }
              ]
            },
            {
              "name": "parentAtomKeys",
              "type": "bytes32[]",
              "internalType": "bytes32[]"
            }
          ]
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "protocolVersion",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "string",
          "internalType": "string"
        }
      ],
      "stateMutability": "pure"
    },
    {
      "type": "function",
      "name": "publish",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "expectedPreviousRevision",
          "type": "uint64",
          "internalType": "uint64"
        },
        {
          "name": "input",
          "type": "tuple",
          "internalType": "struct IATPMetadataRegistry.MetadataInput",
          "components": [
            {
              "name": "metadataURI",
              "type": "string",
              "internalType": "string"
            },
            {
              "name": "contentDigest",
              "type": "bytes32",
              "internalType": "bytes32"
            },
            {
              "name": "schemaVersion",
              "type": "uint32",
              "internalType": "uint32"
            },
            {
              "name": "rwaBinding",
              "type": "tuple",
              "internalType": "struct IATPMetadataRegistry.RWABinding",
              "components": [
                {
                  "name": "chainId",
                  "type": "uint256",
                  "internalType": "uint256"
                },
                {
                  "name": "tokenContract",
                  "type": "address",
                  "internalType": "address"
                },
                {
                  "name": "tokenId",
                  "type": "uint256",
                  "internalType": "uint256"
                },
                {
                  "name": "lotRef",
                  "type": "bytes32",
                  "internalType": "bytes32"
                }
              ]
            },
            {
              "name": "parentAtomKeys",
              "type": "bytes32[]",
              "internalType": "bytes32[]"
            }
          ]
        }
      ],
      "outputs": [
        {
          "name": "revision",
          "type": "uint64",
          "internalType": "uint64"
        }
      ],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "rwaBindingOf",
      "inputs": [
        {
          "name": "objectRef",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "publisher",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "tuple",
          "internalType": "struct IATPMetadataRegistry.RWABinding",
          "components": [
            {
              "name": "chainId",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "tokenContract",
              "type": "address",
              "internalType": "address"
            },
            {
              "name": "tokenId",
              "type": "uint256",
              "internalType": "uint256"
            },
            {
              "name": "lotRef",
              "type": "bytes32",
              "internalType": "bytes32"
            }
          ]
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "event",
      "name": "MetadataPublished",
      "inputs": [
        {
          "name": "atomKey",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "publisher",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "revision",
          "type": "uint64",
          "indexed": true,
          "internalType": "uint64"
        },
        {
          "name": "atomId",
          "type": "bytes32",
          "indexed": false,
          "internalType": "bytes32"
        },
        {
          "name": "objectRef",
          "type": "bytes32",
          "indexed": false,
          "internalType": "bytes32"
        },
        {
          "name": "contentDigest",
          "type": "bytes32",
          "indexed": false,
          "internalType": "bytes32"
        },
        {
          "name": "previousContentDigest",
          "type": "bytes32",
          "indexed": false,
          "internalType": "bytes32"
        },
        {
          "name": "schemaVersion",
          "type": "uint32",
          "indexed": false,
          "internalType": "uint32"
        },
        {
          "name": "metadataURI",
          "type": "string",
          "indexed": false,
          "internalType": "string"
        },
        {
          "name": "parentAtomKeys",
          "type": "bytes32[]",
          "indexed": false,
          "internalType": "bytes32[]"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "RWAIdentityBound",
      "inputs": [
        {
          "name": "objectRef",
          "type": "bytes32",
          "indexed": true,
          "internalType": "bytes32"
        },
        {
          "name": "publisher",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "rwaChainId",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        },
        {
          "name": "tokenContract",
          "type": "address",
          "indexed": false,
          "internalType": "address"
        },
        {
          "name": "tokenId",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        },
        {
          "name": "lotRef",
          "type": "bytes32",
          "indexed": false,
          "internalType": "bytes32"
        }
      ],
      "anonymous": false
    },
    {
      "type": "error",
      "name": "AtomNotFinalized",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "DuplicateParentAtomKey",
      "inputs": [
        {
          "name": "key",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "ImmutableRWABinding",
      "inputs": [
        {
          "name": "objectRef",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "publisher",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "InvalidAtomId",
      "inputs": []
    },
    {
      "type": "error",
      "name": "InvalidContentDigest",
      "inputs": []
    },
    {
      "type": "error",
      "name": "InvalidCoreProjection",
      "inputs": [
        {
          "name": "atomId",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "InvalidMetadataURI",
      "inputs": [
        {
          "name": "length",
          "type": "uint256",
          "internalType": "uint256"
        }
      ]
    },
    {
      "type": "error",
      "name": "InvalidModule",
      "inputs": [
        {
          "name": "module",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "InvalidParentAtomKey",
      "inputs": [
        {
          "name": "key",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "InvalidRWABinding",
      "inputs": []
    },
    {
      "type": "error",
      "name": "InvalidSchemaVersion",
      "inputs": []
    },
    {
      "type": "error",
      "name": "MetadataNotFound",
      "inputs": [
        {
          "name": "key",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "publisher",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "revision",
          "type": "uint64",
          "internalType": "uint64"
        }
      ]
    },
    {
      "type": "error",
      "name": "RevisionOverflow",
      "inputs": []
    },
    {
      "type": "error",
      "name": "TimestampOverflow",
      "inputs": []
    },
    {
      "type": "error",
      "name": "TooManyParents",
      "inputs": [
        {
          "name": "count",
          "type": "uint256",
          "internalType": "uint256"
        }
      ]
    },
    {
      "type": "error",
      "name": "UnauthorizedPublisher",
      "inputs": [
        {
          "name": "publisher",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "UnexpectedRevision",
      "inputs": [
        {
          "name": "expected",
          "type": "uint64",
          "internalType": "uint64"
        },
        {
          "name": "actual",
          "type": "uint64",
          "internalType": "uint64"
        }
      ]
    },
    {
      "type": "error",
      "name": "ZeroAddress",
      "inputs": []
    }
  ],
  "SIN": [
    {
      "type": "constructor",
      "inputs": [
        {
          "name": "initialHolder",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "initialSupply",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "DOMAIN_SEPARATOR",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "VERSION",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "string",
          "internalType": "string"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "allowance",
      "inputs": [
        {
          "name": "owner",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "spender",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "approve",
      "inputs": [
        {
          "name": "spender",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "value",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bool",
          "internalType": "bool"
        }
      ],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "balanceOf",
      "inputs": [
        {
          "name": "account",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "decimals",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "uint8",
          "internalType": "uint8"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "eip712Domain",
      "inputs": [],
      "outputs": [
        {
          "name": "fields",
          "type": "bytes1",
          "internalType": "bytes1"
        },
        {
          "name": "name",
          "type": "string",
          "internalType": "string"
        },
        {
          "name": "version",
          "type": "string",
          "internalType": "string"
        },
        {
          "name": "chainId",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "verifyingContract",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "salt",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "extensions",
          "type": "uint256[]",
          "internalType": "uint256[]"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "name",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "string",
          "internalType": "string"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "nonces",
      "inputs": [
        {
          "name": "owner",
          "type": "address",
          "internalType": "address"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "permit",
      "inputs": [
        {
          "name": "owner",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "spender",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "value",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "deadline",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "v",
          "type": "uint8",
          "internalType": "uint8"
        },
        {
          "name": "r",
          "type": "bytes32",
          "internalType": "bytes32"
        },
        {
          "name": "s",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ],
      "outputs": [],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "symbol",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "string",
          "internalType": "string"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "totalSupply",
      "inputs": [],
      "outputs": [
        {
          "name": "",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "stateMutability": "view"
    },
    {
      "type": "function",
      "name": "transfer",
      "inputs": [
        {
          "name": "to",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "value",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bool",
          "internalType": "bool"
        }
      ],
      "stateMutability": "nonpayable"
    },
    {
      "type": "function",
      "name": "transferFrom",
      "inputs": [
        {
          "name": "from",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "to",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "value",
          "type": "uint256",
          "internalType": "uint256"
        }
      ],
      "outputs": [
        {
          "name": "",
          "type": "bool",
          "internalType": "bool"
        }
      ],
      "stateMutability": "nonpayable"
    },
    {
      "type": "event",
      "name": "Approval",
      "inputs": [
        {
          "name": "owner",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "spender",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "value",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        }
      ],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "EIP712DomainChanged",
      "inputs": [],
      "anonymous": false
    },
    {
      "type": "event",
      "name": "Transfer",
      "inputs": [
        {
          "name": "from",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "to",
          "type": "address",
          "indexed": true,
          "internalType": "address"
        },
        {
          "name": "value",
          "type": "uint256",
          "indexed": false,
          "internalType": "uint256"
        }
      ],
      "anonymous": false
    },
    {
      "type": "error",
      "name": "ECDSAInvalidSignature",
      "inputs": []
    },
    {
      "type": "error",
      "name": "ECDSAInvalidSignatureLength",
      "inputs": [
        {
          "name": "length",
          "type": "uint256",
          "internalType": "uint256"
        }
      ]
    },
    {
      "type": "error",
      "name": "ECDSAInvalidSignatureS",
      "inputs": [
        {
          "name": "s",
          "type": "bytes32",
          "internalType": "bytes32"
        }
      ]
    },
    {
      "type": "error",
      "name": "ERC20InsufficientAllowance",
      "inputs": [
        {
          "name": "spender",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "allowance",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "needed",
          "type": "uint256",
          "internalType": "uint256"
        }
      ]
    },
    {
      "type": "error",
      "name": "ERC20InsufficientBalance",
      "inputs": [
        {
          "name": "sender",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "balance",
          "type": "uint256",
          "internalType": "uint256"
        },
        {
          "name": "needed",
          "type": "uint256",
          "internalType": "uint256"
        }
      ]
    },
    {
      "type": "error",
      "name": "ERC20InvalidApprover",
      "inputs": [
        {
          "name": "approver",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "ERC20InvalidReceiver",
      "inputs": [
        {
          "name": "receiver",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "ERC20InvalidSender",
      "inputs": [
        {
          "name": "sender",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "ERC20InvalidSpender",
      "inputs": [
        {
          "name": "spender",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "ERC2612ExpiredSignature",
      "inputs": [
        {
          "name": "deadline",
          "type": "uint256",
          "internalType": "uint256"
        }
      ]
    },
    {
      "type": "error",
      "name": "ERC2612InvalidSigner",
      "inputs": [
        {
          "name": "signer",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "owner",
          "type": "address",
          "internalType": "address"
        }
      ]
    },
    {
      "type": "error",
      "name": "InvalidAccountNonce",
      "inputs": [
        {
          "name": "account",
          "type": "address",
          "internalType": "address"
        },
        {
          "name": "currentNonce",
          "type": "uint256",
          "internalType": "uint256"
        }
      ]
    },
    {
      "type": "error",
      "name": "InvalidShortString",
      "inputs": []
    },
    {
      "type": "error",
      "name": "StringTooLong",
      "inputs": [
        {
          "name": "str",
          "type": "string",
          "internalType": "string"
        }
      ]
    },
    {
      "type": "error",
      "name": "ZeroInitialHolder",
      "inputs": []
    },
    {
      "type": "error",
      "name": "ZeroInitialSupply",
      "inputs": []
    }
  ]
} as const;
export const typeStrings = {
  "TimePolicy": "TimePolicy(uint64 acceptanceWindow,uint64 reacceptanceWindow,uint64 executionDuration,uint64 challengeWindow)",
  "AssetPolicy": "AssetPolicy(bytes32 assetId,uint8 releaseDisposition)",
  "AuthorityProfile": "AuthorityProfile(address sineraApprovalAuthority,address sineraExecutionAuthority,address caseAuthority,address awardAuthority,bytes32 awardCommitteeHash)",
  "AuthoritySet": "AuthoritySet(address rootBuyer,address rootSeller,address sineraApprovalAuthority,address sineraExecutionAuthority,address caseAuthority,address awardAuthority,bytes32 awardCommitteeHash)",
  "ResolutionPolicy": "ResolutionPolicy(uint8 openingMode,bytes32 authorityProfileHash,bytes32 arbitrationAgreementHash,uint64 negotiationWindow)",
  "SettlementDecision": "SettlementDecision(uint8 outcome,uint16 sellerShareBps,uint256 entitledToBuyer,uint256 consumedForBuyer,uint256 unlockedToSeller,uint256 burned,bytes32 resolutionId)",
  "FeeSnapshot": "FeeSnapshot(uint8 feeClass,uint16 totalFeeBps,address companyTreasury,address ecosystemTreasury,uint16 disputeFeeBps,uint16 selfSettlementFeeBps,address disputeFeeTreasury)",
  "AtomIntent": "AtomIntent(bytes32 profileId,address rootBuyer,address rootSeller,address payer,address refundBeneficiary,bytes32 objectRef,uint256 quantity,address settlementToken,uint256 grossValue,uint8 acceptanceMode,uint8 completionMode,bytes32 timePolicyHash,bytes32 assetPolicyHash,bytes32 resolutionPolicyHash,bytes32 expectedFeePolicyHash,bytes32 commercialPolicyHash,bytes32 configId,uint64 intentDeadline,uint256 intentSalt)",
  "RevisionTerms": "RevisionTerms(uint8 completionMode,uint64 executionDuration,uint64 challengeWindow,uint64 proposalDeadline)",
  "RootEligibility": "RootEligibility(address atomCore,bytes32 atomId,bytes32 configId,bytes32 intentHash,address rootBuyer,address rootSeller,uint64 validUntil)",
  "DisputeConsensusApproval": "DisputeConsensusApproval(bytes32 atomId,bytes32 configId,uint64 caseNonce,bytes32 caseGenesisHash,uint8 route,bytes32 decisionHash,bytes32 authoritySetHash,bytes32 resolutionPolicyHash,bytes32 evidenceHash,bytes32 contextHash,uint64 validUntil)",
  "ArbitrationAwardCommittee": "ArbitrationAwardCommittee(address firstMember,address secondMember,address thirdMember,uint256 threshold)",
  "DisputeAward": "DisputeAward(address atomCore,bytes32 atomId,bytes32 configId,uint64 caseNonce,bytes32 caseGenesisHash,bytes32 decisionHash,bytes32 authorityProfileHash,bytes32 authoritySetHash,bytes32 resolutionPolicyHash,bytes32 evidenceHash,bytes32 contextHash,uint64 validUntil)"
} as const;
export const schemas = {
  "TimePolicy": [
    {
      "name": "acceptanceWindow",
      "type": "uint64"
    },
    {
      "name": "reacceptanceWindow",
      "type": "uint64"
    },
    {
      "name": "executionDuration",
      "type": "uint64"
    },
    {
      "name": "challengeWindow",
      "type": "uint64"
    }
  ],
  "AssetPolicy": [
    {
      "name": "assetId",
      "type": "bytes32"
    },
    {
      "name": "releaseDisposition",
      "type": "uint8"
    }
  ],
  "AuthorityProfile": [
    {
      "name": "sineraApprovalAuthority",
      "type": "address"
    },
    {
      "name": "sineraExecutionAuthority",
      "type": "address"
    },
    {
      "name": "caseAuthority",
      "type": "address"
    },
    {
      "name": "awardAuthority",
      "type": "address"
    },
    {
      "name": "awardCommitteeHash",
      "type": "bytes32"
    }
  ],
  "AuthoritySet": [
    {
      "name": "rootBuyer",
      "type": "address"
    },
    {
      "name": "rootSeller",
      "type": "address"
    },
    {
      "name": "sineraApprovalAuthority",
      "type": "address"
    },
    {
      "name": "sineraExecutionAuthority",
      "type": "address"
    },
    {
      "name": "caseAuthority",
      "type": "address"
    },
    {
      "name": "awardAuthority",
      "type": "address"
    },
    {
      "name": "awardCommitteeHash",
      "type": "bytes32"
    }
  ],
  "ResolutionPolicy": [
    {
      "name": "openingMode",
      "type": "uint8"
    },
    {
      "name": "authorityProfileHash",
      "type": "bytes32"
    },
    {
      "name": "arbitrationAgreementHash",
      "type": "bytes32"
    },
    {
      "name": "negotiationWindow",
      "type": "uint64"
    }
  ],
  "SettlementDecision": [
    {
      "name": "outcome",
      "type": "uint8"
    },
    {
      "name": "sellerShareBps",
      "type": "uint16"
    },
    {
      "name": "entitledToBuyer",
      "type": "uint256"
    },
    {
      "name": "consumedForBuyer",
      "type": "uint256"
    },
    {
      "name": "unlockedToSeller",
      "type": "uint256"
    },
    {
      "name": "burned",
      "type": "uint256"
    },
    {
      "name": "resolutionId",
      "type": "bytes32"
    }
  ],
  "FeeSnapshot": [
    {
      "name": "feeClass",
      "type": "uint8"
    },
    {
      "name": "totalFeeBps",
      "type": "uint16"
    },
    {
      "name": "companyTreasury",
      "type": "address"
    },
    {
      "name": "ecosystemTreasury",
      "type": "address"
    },
    {
      "name": "disputeFeeBps",
      "type": "uint16"
    },
    {
      "name": "selfSettlementFeeBps",
      "type": "uint16"
    },
    {
      "name": "disputeFeeTreasury",
      "type": "address"
    }
  ],
  "AtomIntent": [
    {
      "name": "profileId",
      "type": "bytes32"
    },
    {
      "name": "rootBuyer",
      "type": "address"
    },
    {
      "name": "rootSeller",
      "type": "address"
    },
    {
      "name": "payer",
      "type": "address"
    },
    {
      "name": "refundBeneficiary",
      "type": "address"
    },
    {
      "name": "objectRef",
      "type": "bytes32"
    },
    {
      "name": "quantity",
      "type": "uint256"
    },
    {
      "name": "settlementToken",
      "type": "address"
    },
    {
      "name": "grossValue",
      "type": "uint256"
    },
    {
      "name": "acceptanceMode",
      "type": "uint8"
    },
    {
      "name": "completionMode",
      "type": "uint8"
    },
    {
      "name": "timePolicyHash",
      "type": "bytes32"
    },
    {
      "name": "assetPolicyHash",
      "type": "bytes32"
    },
    {
      "name": "resolutionPolicyHash",
      "type": "bytes32"
    },
    {
      "name": "expectedFeePolicyHash",
      "type": "bytes32"
    },
    {
      "name": "commercialPolicyHash",
      "type": "bytes32"
    },
    {
      "name": "configId",
      "type": "bytes32"
    },
    {
      "name": "intentDeadline",
      "type": "uint64"
    },
    {
      "name": "intentSalt",
      "type": "uint256"
    }
  ],
  "RevisionTerms": [
    {
      "name": "completionMode",
      "type": "uint8"
    },
    {
      "name": "executionDuration",
      "type": "uint64"
    },
    {
      "name": "challengeWindow",
      "type": "uint64"
    },
    {
      "name": "proposalDeadline",
      "type": "uint64"
    }
  ],
  "RootEligibility": [
    {
      "name": "atomCore",
      "type": "address"
    },
    {
      "name": "atomId",
      "type": "bytes32"
    },
    {
      "name": "configId",
      "type": "bytes32"
    },
    {
      "name": "intentHash",
      "type": "bytes32"
    },
    {
      "name": "rootBuyer",
      "type": "address"
    },
    {
      "name": "rootSeller",
      "type": "address"
    },
    {
      "name": "validUntil",
      "type": "uint64"
    }
  ],
  "DisputeConsensusApproval": [
    {
      "name": "atomId",
      "type": "bytes32"
    },
    {
      "name": "configId",
      "type": "bytes32"
    },
    {
      "name": "caseNonce",
      "type": "uint64"
    },
    {
      "name": "caseGenesisHash",
      "type": "bytes32"
    },
    {
      "name": "route",
      "type": "uint8"
    },
    {
      "name": "decisionHash",
      "type": "bytes32"
    },
    {
      "name": "authoritySetHash",
      "type": "bytes32"
    },
    {
      "name": "resolutionPolicyHash",
      "type": "bytes32"
    },
    {
      "name": "evidenceHash",
      "type": "bytes32"
    },
    {
      "name": "contextHash",
      "type": "bytes32"
    },
    {
      "name": "validUntil",
      "type": "uint64"
    }
  ],
  "ArbitrationAwardCommittee": [
    {
      "name": "firstMember",
      "type": "address"
    },
    {
      "name": "secondMember",
      "type": "address"
    },
    {
      "name": "thirdMember",
      "type": "address"
    },
    {
      "name": "threshold",
      "type": "uint256"
    }
  ],
  "DisputeAward": [
    {
      "name": "atomCore",
      "type": "address"
    },
    {
      "name": "atomId",
      "type": "bytes32"
    },
    {
      "name": "configId",
      "type": "bytes32"
    },
    {
      "name": "caseNonce",
      "type": "uint64"
    },
    {
      "name": "caseGenesisHash",
      "type": "bytes32"
    },
    {
      "name": "decisionHash",
      "type": "bytes32"
    },
    {
      "name": "authorityProfileHash",
      "type": "bytes32"
    },
    {
      "name": "authoritySetHash",
      "type": "bytes32"
    },
    {
      "name": "resolutionPolicyHash",
      "type": "bytes32"
    },
    {
      "name": "evidenceHash",
      "type": "bytes32"
    },
    {
      "name": "contextHash",
      "type": "bytes32"
    },
    {
      "name": "validUntil",
      "type": "uint64"
    }
  ]
} as const;
export const delegationFields = [
  {
    "type": "address",
    "name": "root"
  },
  {
    "type": "address",
    "name": "delegate"
  },
  {
    "type": "bytes32",
    "name": "configId"
  },
  {
    "type": "bytes32",
    "name": "profileScope"
  },
  {
    "type": "address",
    "name": "settlementToken"
  },
  {
    "type": "address",
    "name": "counterpartyScope"
  },
  {
    "type": "bytes32",
    "name": "objectScope"
  },
  {
    "type": "bytes32",
    "name": "assetScope"
  },
  {
    "type": "bytes32",
    "name": "commercialPolicyScope"
  },
  {
    "type": "bytes32",
    "name": "assetPolicyScope"
  },
  {
    "type": "bytes32",
    "name": "resolutionPolicyScope"
  },
  {
    "type": "uint8",
    "name": "completionModeMask"
  },
  {
    "type": "uint64",
    "name": "minAcceptanceWindow"
  },
  {
    "type": "uint64",
    "name": "maxAcceptanceWindow"
  },
  {
    "type": "uint64",
    "name": "minReacceptanceWindow"
  },
  {
    "type": "uint64",
    "name": "maxReacceptanceWindow"
  },
  {
    "type": "uint64",
    "name": "minExecutionDuration"
  },
  {
    "type": "uint64",
    "name": "maxExecutionDuration"
  },
  {
    "type": "uint64",
    "name": "minChallengeWindow"
  },
  {
    "type": "uint64",
    "name": "maxChallengeWindow"
  },
  {
    "type": "uint256",
    "name": "actionMask"
  },
  {
    "type": "uint8",
    "name": "lifetime"
  },
  {
    "type": "uint64",
    "name": "validUntil"
  },
  {
    "type": "uint64",
    "name": "periodSeconds"
  },
  {
    "type": "uint256",
    "name": "maxPerAtom"
  },
  {
    "type": "uint256",
    "name": "maxPerPeriod"
  },
  {
    "type": "uint256",
    "name": "lifetimeCap"
  },
  {
    "type": "uint256",
    "name": "maxQuantity"
  },
  {
    "type": "uint256",
    "name": "minGrossValue"
  },
  {
    "type": "uint256",
    "name": "minUnitPrice"
  },
  {
    "type": "uint256",
    "name": "maxUnitPrice"
  }
] as const;
