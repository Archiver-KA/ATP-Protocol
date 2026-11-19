#!/usr/bin/env python3
"""Build deterministic ATP metadata from pinned, read-only JSON-RPC evidence.

Python standard library only; Ethereum Keccak/selector calculation uses Foundry cast.
This tool never fetches a metadata URI, signs, publishes, or sends a transaction.
"""

from __future__ import annotations

import argparse
import functools
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
from typing import Any
from urllib.parse import urlparse
from urllib.request import HTTPRedirectHandler, Request, build_opener


ZERO_ADDRESS = "0x" + "00" * 20
ZERO_HASH = "0x" + "00" * 32
MAX_ASSERTION_BYTES = 1_048_576
SCHEMA_VERSION = 2
SELLER_PAID_SIN_SCHEMA_VERSION = 3
RECEIPT_FIELDS = (
    ("atomId", "bytes32"), ("configId", "bytes32"), ("rootBuyer", "address"),
    ("rootSeller", "address"), ("objectRef", "bytes32"), ("assetId", "bytes32"),
    ("quantity", "uint256"), ("openingMode", "uint8"), ("disputeOpened", "bool"),
    ("openedBy", "address"), ("route", "uint8"), ("finalizedBy", "address"),
    ("outcome", "uint8"), ("sellerShareBps", "uint16"), ("decisionHash", "bytes32"),
    ("evidenceHash", "bytes32"), ("resolutionId", "bytes32"), ("caseNonce", "uint64"),
    ("finalizedAt", "uint64"), ("caseTraceSequence", "uint64"),
    ("caseTraceRoot", "bytes32"), ("finalized", "bool"),
)
CONFIG_FIELDS = (
    ("escrowVault", "address"), ("assetRegistry", "address"), ("feePolicy", "address"),
    ("settlementEngine", "address"), ("delegationManager", "address"),
    ("arbitrationCaseManager", "address"), ("authorityProfileHash", "bytes32"),
    ("status", "uint8"),
)
ESCROW_FIELDS = (
    ("configId", "bytes32"), ("settlementEngine", "address"), ("token", "address"),
    ("rootBuyer", "address"), ("payer", "address"), ("refundBeneficiary", "address"),
    ("amount", "uint256"), ("settled", "bool"),
)
LOCK_FIELDS = (
    ("configId", "bytes32"), ("assetId", "bytes32"), ("settlementEngine", "address"),
    ("seller", "address"), ("quantity", "uint256"), ("settled", "bool"),
)
CLAIM_FIELDS = (
    ("configId", "bytes32"), ("token", "address"), ("recipient", "address"),
    ("amount", "uint256"), ("claimed", "bool"),
)
CASE_FIELDS = (
    ("atomId", "bytes32"), ("configId", "bytes32"), ("resolutionPolicyHash", "bytes32"),
    ("authorityProfileHash", "bytes32"), ("authoritySetHash", "bytes32"),
    ("caseGenesisHash", "bytes32"), ("arbitrationAgreementHash", "bytes32"),
    ("caseNonce", "uint64"), ("phase", "uint8"), ("source", "uint8"),
    ("openedBy", "address"), ("rootBuyer", "address"), ("rootSeller", "address"),
    ("sineraApprovalAuthority", "address"), ("sineraExecutionAuthority", "address"),
    ("caseAuthority", "address"), ("openedAt", "uint64"),
    ("negotiationDeadline", "uint64"), ("awardEligibleAt", "uint64"),
    ("buyerFilingHash", "bytes32"), ("sellerFilingHash", "bytes32"),
    ("proceedingHash", "bytes32"), ("decisionHash", "bytes32"),
    ("evidenceHash", "bytes32"), ("contextHash", "bytes32"),
    ("firstSigner", "address"), ("secondSigner", "address"), ("submitter", "address"),
    ("consumedAt", "uint64"), ("traceSequence", "uint64"), ("caseTraceRoot", "bytes32"),
    ("awardAuthority", "address"), ("awardCommitteeHash", "bytes32"), ("awardProofHash", "bytes32"),
)
AWARD_EVENT = "AwardDecisionConsumed(bytes32,address,bytes32,bytes32,bytes32,bytes32,address,uint64)"
AWARD_FIELDS = (
    ("authorityProofHash", "bytes32"), ("evidenceHash", "bytes32"),
    ("contextHash", "bytes32"), ("submitter", "address"), ("consumedAt", "uint64"),
)
COMMITTEE_TYPE = (
    "ArbitrationAwardCommittee(address firstMember,address secondMember,address thirdMember,uint256 threshold)"
)
FINAL_EVENT = (
    "AtomFinalized(bytes32,uint8,bytes32,uint8,address,bytes32,"
    "uint256,uint256,uint256,uint256,uint256)"
)
SIN_SALE_FEE_EVENT = "SinSaleFeePaid(bytes32,address,address,uint256,uint256)"
SIN_SALE_FEE_FIELDS = (("companyFee", "uint256"), ("ecosystemFee", "uint256"))
ASSET_EVENT = "AssetSettled(bytes32,bytes32,address,uint256,uint256,uint256,uint256)"
FINAL_FIELDS = (
    ("route", "uint8"), ("finalizedBy", "address"), ("decisionHash", "bytes32"),
    ("buyerOut", "uint256"), ("sellerOut", "uint256"), ("companyFee", "uint256"),
    ("ecosystemFee", "uint256"), ("heldDisputeFee", "uint256"),
)
DISPOSITION_FIELDS = (
    ("entitledToBuyer", "uint256"), ("consumedForBuyer", "uint256"),
    ("unlockedToSeller", "uint256"), ("burned", "uint256"),
)
DECISION_TYPE = (
    "SettlementDecision(uint8 outcome,uint16 sellerShareBps,uint256 entitledToBuyer,"
    "uint256 consumedForBuyer,uint256 unlockedToSeller,uint256 burned,bytes32 resolutionId)"
)
DECISION_CALL = "hashSettlementDecision((uint8,uint16,uint256,uint256,uint256,uint256,bytes32))"


class MetadataBuildError(ValueError):
    """Evidence is unavailable, malformed, or inconsistent; no metadata should be published."""


def require(condition: bool, message: str) -> None:
    if not condition:
        raise MetadataBuildError(message)


def hex_value(value: Any, size: int | None = None) -> str:
    require(isinstance(value, str) and re.fullmatch(r"0x(?:[0-9a-fA-F]{2})*", value) is not None,
            "Expected an even-length 0x-prefixed byte string")
    require(size is None or len(value) == 2 + size * 2, "Unexpected byte-string length")
    return value.lower()


def uint_value(value: Any, bits: int = 256) -> int:
    if isinstance(value, str):
        require(re.fullmatch(r"0|[1-9][0-9]*", value) is not None, "Expected a decimal integer")
        value = int(value)
    require(type(value) is int and 0 <= value < 2 ** bits, f"Invalid uint{bits}")
    return value


def rpc_quantity(value: Any) -> int:
    require(isinstance(value, str) and re.fullmatch(r"0x(?:0|[1-9a-fA-F][0-9a-fA-F]*)", value)
            is not None, "Malformed JSON-RPC quantity")
    return int(value, 16)


def word(kind: str, value: Any) -> bytes:
    if kind == "bytes32":
        return bytes.fromhex(hex_value(value, 32)[2:])
    if kind == "address":
        return b"\0" * 12 + bytes.fromhex(hex_value(value, 20)[2:])
    if kind == "bool":
        require(type(value) is bool, "Expected bool")
        return int(value).to_bytes(32, "big")
    require(kind.startswith("uint"), "Unsupported ABI kind")
    return uint_value(value, int(kind[4:])).to_bytes(32, "big")


def decode_word(kind: str, raw: bytes) -> Any:
    require(len(raw) == 32, "Expected an ABI word")
    if kind == "bytes32":
        return "0x" + raw.hex()
    if kind == "address":
        require(raw[:12] == b"\0" * 12, "Noncanonical ABI address")
        return "0x" + raw[12:].hex()
    value = int.from_bytes(raw, "big")
    if kind == "bool":
        require(value in (0, 1), "Noncanonical ABI bool")
        return bool(value)
    return uint_value(value, int(kind[4:]))


def decode_struct(raw: str, fields: tuple) -> dict:
    data = bytes.fromhex(hex_value(raw)[2:])
    require(len(data) == len(fields) * 32, "ABI layout differs from this pinned schema")
    return {name: decode_word(kind, data[i * 32:(i + 1) * 32])
            for i, (name, kind) in enumerate(fields)}


class CastHashes:
    def __init__(self, executable: str = "cast") -> None:
        self.executable = shutil.which(executable)
        require(self.executable is not None, "Foundry cast was not found")

    def _run(self, args: list[str], stdin: str | None = None) -> str:
        try:
            result = subprocess.run([self.executable, *args], input=stdin, text=True,
                                    encoding="utf-8", capture_output=True, timeout=30, check=False)
        except (OSError, subprocess.TimeoutExpired) as error:
            raise MetadataBuildError("Foundry cast invocation failed") from error
        require(result.returncode == 0, "Foundry cast returned an error")
        return result.stdout.strip()

    @functools.lru_cache(maxsize=128)
    def keccak(self, data: bytes) -> str:
        # stdin avoids Windows command-line length limits and hashes exact bytes, including LF.
        return hex_value(self._run(["keccak"], "0x" + data.hex()), 32)

    @functools.lru_cache(maxsize=64)
    def selector(self, signature: str) -> str:
        return hex_value(self._run(["sig", signature]), 4)


def unique_object(pairs: list[tuple[str, Any]]) -> dict:
    result = {}
    for key, value in pairs:
        require(key not in result, "Duplicate JSON key")
        result[key] = value
    return result


def parse_json(data: bytes) -> Any:
    try:
        return json.loads(data.decode("utf-8"), object_pairs_hook=unique_object,
                          parse_constant=lambda value: (_ for _ in ()).throw(
                              MetadataBuildError(f"Invalid JSON constant: {value}")))
    except (UnicodeError, json.JSONDecodeError) as error:
        raise MetadataBuildError("Expected strict UTF-8 JSON") from error


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, request, fp, code, message, headers, new_url):
        raise MetadataBuildError("RPC redirects are disabled")


class JsonRpcClient:
    def __init__(self, url: str) -> None:
        parsed = urlparse(url)
        require(parsed.scheme in ("http", "https") and bool(parsed.hostname),
                "RPC must be an explicitly supplied HTTP(S) endpoint")
        self.url = url
        self.request_id = 0
        self.opener = build_opener(NoRedirect())

    def call(self, method: str, params: list) -> Any:
        self.request_id += 1
        payload = json.dumps({"jsonrpc": "2.0", "id": self.request_id,
                              "method": method, "params": params}).encode("utf-8")
        request = Request(self.url, data=payload, headers={"Content-Type": "application/json"})
        try:
            with self.opener.open(request, timeout=30) as response:
                raw = response.read(16_777_217)
        except Exception as error:
            raise MetadataBuildError(f"RPC {method} failed; endpoint details suppressed") from error
        require(len(raw) <= 16_777_216, "RPC response exceeds the configured limit")
        document = parse_json(raw)
        require(isinstance(document, dict) and document.get("id") == self.request_id
                and document.get("jsonrpc") == "2.0", "Unexpected RPC response envelope")
        require("error" not in document and "result" in document, f"RPC {method} returned an error")
        return document["result"]


def abi_call(rpc, hashes, address: str, signature: str, args: list[tuple], pin: dict) -> str:
    data = hashes.selector(signature) + b"".join(word(kind, value) for kind, value in args).hex()
    return hex_value(rpc.call("eth_call", [{"to": address, "data": data}, pin]))


def get_struct(rpc, hashes, address, signature, args, pin, fields) -> dict:
    return decode_struct(abi_call(rpc, hashes, address, signature, args, pin), fields)


def get_address(rpc, hashes, address, signature, pin) -> str:
    return get_struct(rpc, hashes, address, signature, [], pin, (("address", "address"),))["address"]


def json_integers_as_strings(value: Any) -> Any:
    if type(value) is int:
        return str(value)
    if isinstance(value, dict):
        return {key: json_integers_as_strings(item) for key, item in value.items()}
    if isinstance(value, list):
        return [json_integers_as_strings(item) for item in value]
    return value


def matching_logs(receipt: dict, emitter: str, topic: str, atom_id: str) -> list[dict]:
    result = []
    for log in receipt.get("logs", []):
        if hex_value(log.get("address"), 20) != emitter:
            continue
        topics = log.get("topics", [])
        if len(topics) >= 2 and hex_value(topics[0], 32) == topic and hex_value(topics[1], 32) == atom_id:
            require(log.get("removed", False) is False, "Removed log cannot establish finality")
            require(log.get("transactionHash", "").lower() == receipt["transactionHash"].lower(),
                    "Log transaction mismatch")
            require(log.get("blockHash", "").lower() == receipt["blockHash"].lower(),
                    "Log block mismatch")
            result.append(log)
    return result


def normalized_assertions(assertions: dict | None, publisher: str, atom_key: str) -> dict:
    assertions = {} if assertions is None else assertions
    require(isinstance(assertions, dict), "Publisher assertions must be an object")
    require(set(assertions) <= {"rwaBinding", "parentAtomKeys", "claims"},
            "Publisher file may only contain rwaBinding, parentAtomKeys, and claims")
    parents = assertions.get("parentAtomKeys", [])
    require(isinstance(parents, list) and len(parents) <= 16, "At most 16 parent Atom keys are allowed")
    parents = [hex_value(parent, 32) for parent in parents]
    require(len(parents) == len(set(parents)) and ZERO_HASH not in parents and atom_key not in parents,
            "Parent keys must be unique, nonzero, and different from this Atom")
    rwa = assertions.get("rwaBinding")
    if rwa is not None:
        require(isinstance(rwa, dict) and set(rwa) == {"chainId", "tokenContract", "tokenId", "lotRef"},
                "RWA assertion requires explicit chainId, tokenContract, tokenId, and lotRef")
        rwa = {"chainId": str(uint_value(rwa["chainId"])),
               "tokenContract": hex_value(rwa["tokenContract"], 20),
               "tokenId": str(uint_value(rwa["tokenId"])), "lotRef": hex_value(rwa["lotRef"], 32)}
        require(rwa["chainId"] != "0" and rwa["tokenContract"] != ZERO_ADDRESS,
                "Use null for an absent RWA binding")
    claims = assertions.get("claims", {})
    require(isinstance(claims, dict), "Publisher claims must be an object")
    return {"publisher": publisher, "authentication": "UNPUBLISHED_REQUIRES_ROOT_PUBLICATION",
            "rwaBinding": rwa, "parentAtomKeys": parents, "claims": claims}


def sin_sale_fee_evidence(rpc, hashes, projection, config, receipt, pin, amounts, escrow):
    """Match the separate SIN debit to the same settlement and its immutable fee policy."""
    engine = config["settlementEngine"]
    logs = matching_logs(receipt, engine, hashes.keccak(SIN_SALE_FEE_EVENT.encode()), projection["atomId"])
    if not logs:
        return None
    require(len(logs) == 1 and len(logs[0]["topics"]) == 4, "Expected one SIN sale fee event")
    require(projection["route"] in (1, 2, 3) and not projection["disputeOpened"]
            and projection["outcome"] == 1 and projection["sellerShareBps"] == 10000
            and amounts["sellerOut"] == escrow["amount"]
            and all(amounts[field] == 0 for field in ("buyerOut", "companyFee", "ecosystemFee", "heldDisputeFee")),
            "SIN sale fee requires full ordinary stablecoin release")
    policy = config["feePolicy"]
    require(policy != ZERO_ADDRESS and get_address(rpc, hashes, engine, "feePolicy()", pin) == policy,
            "SIN fee policy backlink mismatch")
    sin = get_address(rpc, hashes, policy, "sinToken()", pin)
    log = logs[0]
    require(sin not in (ZERO_ADDRESS, escrow["token"])
            and hex_value(log["topics"][2], 32) == "0x" + word("address", projection["rootSeller"]).hex()
            and hex_value(log["topics"][3], 32) == "0x" + word("address", sin).hex(),
            "SIN sale fee seller or token mismatch")
    split = decode_struct(log["data"], SIN_SALE_FEE_FIELDS)
    total = split["companyFee"] + split["ecosystemFee"]
    require(total < 2**256 and split["companyFee"] == total // 2, "Invalid ordinary SIN fee split")
    return {"token": sin, "payer": projection["rootSeller"], "amount": total,
            **split, "logIndex": rpc_quantity(log["logIndex"])}


def award_provenance(rpc, hashes, core_address: str, projection: dict, config: dict,
                     receipt: dict, pin: dict, amounts: dict, escrow_amount: int,
                     code_hashes: dict) -> dict | None:
    """Bind executed award evidence; do not mistake a relayer or publisher for a signer."""
    if projection["route"] != 9:
        return None
    require(projection["disputeOpened"] and projection["openingMode"] == 2
            and projection["caseNonce"] != 0 and projection["caseTraceSequence"] != 0
            and projection["caseTraceRoot"] != ZERO_HASH and projection["outcome"] in (1, 2, 3),
            "Award lacks coherent Core dispute finality")
    manager = config["arbitrationCaseManager"]
    require(manager != ZERO_ADDRESS and get_address(rpc, hashes, manager, "atomCore()", pin) == core_address,
            "Award case manager Core backlink mismatch")
    summary = get_struct(rpc, hashes, manager, "caseSummary(bytes32)",
                         [("bytes32", projection["atomId"])], pin, CASE_FIELDS)
    for field in ("atomId", "configId", "rootBuyer", "rootSeller", "openedBy", "caseNonce",
                  "decisionHash", "evidenceHash", "caseTraceRoot"):
        require(summary[field] == projection[field], f"Award case {field} does not match Core")
    require(summary["phase"] == 3 and summary["source"] == 4
            and summary["consumedAt"] == projection["finalizedAt"]
            and summary["submitter"] == projection["finalizedBy"]
            and summary["submitter"] != ZERO_ADDRESS
            and summary["traceSequence"] == projection["caseTraceSequence"],
            "Award case source/consumption does not match Core")
    require(summary["firstSigner"] == ZERO_ADDRESS and summary["secondSigner"] == ZERO_ADDRESS,
            "Award cannot be labelled as root consensus")
    require(summary["openedBy"] in (projection["rootBuyer"], projection["rootSeller"])
            and 0 < summary["openedAt"] < summary["negotiationDeadline"]
            and summary["awardEligibleAt"] == summary["negotiationDeadline"] + 14 * 86_400
            and summary["consumedAt"] >= summary["awardEligibleAt"], "Award executed before eligibility")
    for field in ("resolutionPolicyHash", "authorityProfileHash", "authoritySetHash", "caseGenesisHash",
                  "arbitrationAgreementHash", "evidenceHash", "contextHash", "awardCommitteeHash", "awardProofHash"):
        require(summary[field] != ZERO_HASH, f"Missing award commitment: {field}")
    profile = get_struct(rpc, hashes, manager, "authorityProfileHash()", [], pin,
                         (("hash", "bytes32"),))["hash"]
    require(profile == summary["authorityProfileHash"] == config["authorityProfileHash"],
            "Award authority profile is not the configured snapshot")
    authority = summary["awardAuthority"]
    require(authority != ZERO_ADDRESS and get_address(rpc, hashes, manager, "awardAuthority()", pin) == authority,
            "Award authority differs from case manager")
    committee_hash = get_struct(rpc, hashes, manager, "awardCommitteeHash()", [], pin,
                                (("hash", "bytes32"),))["hash"]
    authority_hash = get_struct(rpc, hashes, authority, "committeeHash()", [], pin,
                                (("hash", "bytes32"),))["hash"]
    threshold = get_struct(rpc, hashes, authority, "threshold()", [], pin,
                           (("value", "uint256"),))["value"]
    count = get_struct(rpc, hashes, authority, "memberCount()", [], pin,
                       (("value", "uint256"),))["value"]
    require(threshold == 2 and count == 3, "Unsupported award committee quorum")
    members = [get_struct(rpc, hashes, authority, "memberAt(uint256)", [("uint256", i)], pin,
                          (("member", "address"),))["member"] for i in range(3)]
    require(ZERO_ADDRESS not in members and len(set(members)) == 3, "Malformed award committee members")
    local_committee_hash = hashes.keccak(word("bytes32", hashes.keccak(COMMITTEE_TYPE.encode()))
                                        + b"".join(word("address", member) for member in members)
                                        + word("uint256", threshold))
    require(local_committee_hash == authority_hash == committee_hash == summary["awardCommitteeHash"],
            "Award committee commitment mismatch")
    for name, address in (("arbitrationCaseManager", manager), ("awardAuthority", authority)):
        code = hex_value(rpc.call("eth_getCode", [address, pin]))
        require(code != "0x", f"No code at {name}")
        code_hashes[name] = hashes.keccak(bytes.fromhex(code[2:]))

    events = matching_logs(receipt, manager, hashes.keccak(AWARD_EVENT.encode()), projection["atomId"])
    require(len(events) == 1 and len(events[0]["topics"]) == 4,
            "Expected one AwardDecisionConsumed from the configured case manager")
    event = events[0]
    require(decode_word("address", bytes.fromhex(hex_value(event["topics"][2], 32)[2:])) == authority
            and hex_value(event["topics"][3], 32) == projection["decisionHash"],
            "Award event authority/decision mismatch")
    event_data = decode_struct(event["data"], AWARD_FIELDS)
    for field in ("evidenceHash", "contextHash", "submitter", "consumedAt"):
        require(event_data[field] == summary[field], f"Award event {field} mismatch")
    require(event_data["authorityProofHash"] == summary["awardProofHash"], "Award proof hash mismatch")

    total_fee = escrow_amount * 1_500 // 10_000
    seller_gross = escrow_amount * projection["sellerShareBps"] // 10_000
    seller_fee = seller_gross * 1_500 // 10_000
    require(amounts["companyFee"] == 0 and amounts["ecosystemFee"] == 0
            and amounts["heldDisputeFee"] == total_fee
            and amounts["sellerOut"] == seller_gross - seller_fee
            and amounts["buyerOut"] == escrow_amount - seller_gross - (total_fee - seller_fee),
            "Award settlement differs from the 15% fee and rounding rule")
    return {"decisionSource": "ARBITRATION_AWARD", "caseManager": manager,
            "caseSummary": summary, "committee": {"authority": authority, "committeeHash": committee_hash,
                "members": members, "threshold": threshold, "memberCount": count},
            "awardDecisionConsumedLogIndex": rpc_quantity(event["logIndex"]),
            "feeBps": 1_500, "authorityProofHash": summary["awardProofHash"],
            "signatureVerification": "EXECUTION_ACCEPTED_BY_CONFIGURED_AUTHORITY; raw proof is not fetched or revalidated"}


def build_metadata(rpc, hashes, core_address: str, atom_id: str, finalization_tx: str,
                   block_number: int, publisher: str | None = None,
                   assertions: dict | None = None) -> dict:
    core_address, atom_id = hex_value(core_address, 20), hex_value(atom_id, 32)
    finalization_tx = hex_value(finalization_tx, 32)
    require(core_address != ZERO_ADDRESS and atom_id != ZERO_HASH, "Core and Atom must be nonzero")
    block_number = uint_value(block_number, 64)
    chain_id = rpc_quantity(rpc.call("eth_chainId", []))
    require(chain_id != 0, "Invalid chain identity")
    header = rpc.call("eth_getBlockByNumber", [hex(block_number), False])
    require(isinstance(header, dict) and rpc_quantity(header.get("number")) == block_number,
            "Pinned block is unavailable")
    block_hash = hex_value(header.get("hash"), 32)
    pin = {"blockHash": block_hash, "requireCanonical": True}
    atom_key = hashes.keccak(word("uint256", chain_id) + word("address", core_address) + word("bytes32", atom_id))

    projection = get_struct(rpc, hashes, core_address, "receiptData(bytes32)", [("bytes32", atom_id)], pin,
                            RECEIPT_FIELDS)
    require(projection["atomId"] == atom_id and projection["finalized"], "Core Atom is not finalized")
    require(projection["rootBuyer"] != ZERO_ADDRESS and projection["rootSeller"] != ZERO_ADDRESS
            and projection["rootBuyer"] != projection["rootSeller"], "Invalid Core roots")
    require(projection["configId"] != ZERO_HASH and projection["objectRef"] != ZERO_HASH
            and projection["decisionHash"] != ZERO_HASH and projection["resolutionId"] != ZERO_HASH,
            "Incomplete Core identity/finality projection")
    require(1 <= projection["route"] <= 9 and 1 <= projection["outcome"] <= 5
            and projection["sellerShareBps"] <= 10_000, "Unsupported terminal schema")
    publisher = projection["rootBuyer"] if publisher is None else hex_value(publisher, 20)
    require(publisher in (projection["rootBuyer"], projection["rootSeller"]),
            "Publisher must be an exact Atom root")

    config_registry = get_address(rpc, hashes, core_address, "configRegistry()", pin)
    require(config_registry != ZERO_ADDRESS, "Missing Core config registry")
    require(get_address(rpc, hashes, config_registry, "atomCore()", pin) == core_address,
            "Config registry Core backlink mismatch")
    config = get_struct(rpc, hashes, config_registry, "getConfig(bytes32)",
                        [("bytes32", projection["configId"])], pin, CONFIG_FIELDS)
    require(config["status"] in (1, 2, 3), "Unknown configuration status")
    for module in ("escrowVault", "assetRegistry", "settlementEngine"):
        require(config[module] != ZERO_ADDRESS, "Missing configured settlement module")
        require(get_address(rpc, hashes, config[module], "atomCore()", pin) == core_address,
                f"{module} Core backlink mismatch")
    for field in ("escrowVault", "assetRegistry"):
        require(get_address(rpc, hashes, config["settlementEngine"], field + "()", pin) == config[field],
                "Engine module backlink mismatch")
    code_hashes = {}
    for name, address in {"core": core_address, "configRegistry": config_registry,
                          "escrowVault": config["escrowVault"], "assetRegistry": config["assetRegistry"],
                          "settlementEngine": config["settlementEngine"]}.items():
        code = hex_value(rpc.call("eth_getCode", [address, pin]))
        require(code != "0x", f"No code at {name}")
        code_hashes[name] = hashes.keccak(bytes.fromhex(code[2:]))

    receipt = rpc.call("eth_getTransactionReceipt", [finalization_tx])
    require(isinstance(receipt, dict) and hex_value(receipt.get("transactionHash"), 32) == finalization_tx,
            "Finalization transaction receipt is unavailable")
    require(rpc_quantity(receipt.get("status")) == 1, "Finalization transaction failed")
    tx_block = rpc_quantity(receipt.get("blockNumber"))
    require(tx_block <= block_number, "Transaction is after the pinned block")
    tx_header = rpc.call("eth_getBlockByNumber", [hex(tx_block), False])
    require(isinstance(tx_header, dict)
            and hex_value(tx_header.get("hash"), 32) == hex_value(receipt.get("blockHash"), 32),
            "Transaction is not in the observed canonical chain")
    require(rpc_quantity(tx_header.get("timestamp")) == projection["finalizedAt"],
            "Core finalization timestamp does not match the transaction block")
    finals = matching_logs(receipt, core_address, hashes.keccak(FINAL_EVENT.encode()), atom_id)
    require(len(finals) == 1, "Expected exactly one AtomFinalized from the trusted Core")
    finalized_log = finals[0]
    require(len(finalized_log["topics"]) == 4, "Malformed AtomFinalized topics")
    outcome = decode_word("uint8", bytes.fromhex(hex_value(finalized_log["topics"][2], 32)[2:]))
    require(outcome == projection["outcome"]
            and hex_value(finalized_log["topics"][3], 32) == projection["resolutionId"],
            "Finalization event outcome/resolution does not match Core")
    amounts = decode_struct(finalized_log["data"], FINAL_FIELDS)
    for field in ("route", "finalizedBy", "decisionHash"):
        require(amounts[field] == projection[field], f"Finalization event {field} does not match Core")
    escrow = get_struct(rpc, hashes, config["escrowVault"], "escrowOf(bytes32)", [("bytes32", atom_id)],
                        pin, ESCROW_FIELDS)
    require(escrow["settled"] and escrow["configId"] == projection["configId"]
            and escrow["settlementEngine"] == config["settlementEngine"]
            and escrow["rootBuyer"] == projection["rootBuyer"]
            and escrow["refundBeneficiary"] == projection["rootBuyer"]
            and escrow["token"] != ZERO_ADDRESS, "Escrow source does not match the finalized Atom")
    amount_fields = ("buyerOut", "sellerOut", "companyFee", "ecosystemFee", "heldDisputeFee")
    require(sum(amounts[field] for field in amount_fields) == escrow["amount"], "Payout amounts do not conserve escrow")

    lock = get_struct(rpc, hashes, config["assetRegistry"], "lockOf(bytes32)", [("bytes32", atom_id)], pin, LOCK_FIELDS)
    assets = matching_logs(receipt, config["assetRegistry"], hashes.keccak(ASSET_EVENT.encode()), atom_id)
    disposition = {name: 0 for name, _ in DISPOSITION_FIELDS}
    asset_log_index = None
    if lock["assetId"] == ZERO_HASH:
        require(not assets and lock["quantity"] == 0 and not lock["settled"], "Unexpected asset settlement without a lock")
    else:
        require(lock["settled"] and lock["configId"] == projection["configId"]
                and lock["assetId"] == projection["assetId"] and lock["quantity"] == projection["quantity"]
                and lock["seller"] == projection["rootSeller"]
                and lock["settlementEngine"] == config["settlementEngine"], "Asset lock/source mismatch")
        require(len(assets) == 1 and len(assets[0]["topics"]) == 4, "Expected one configured AssetSettled event")
        require(hex_value(assets[0]["topics"][2], 32) == projection["assetId"]
                and decode_word("address", bytes.fromhex(hex_value(assets[0]["topics"][3], 32)[2:]))
                == projection["rootBuyer"], "AssetSettled identity mismatch")
        disposition = decode_struct(assets[0]["data"], DISPOSITION_FIELDS)
        require(sum(disposition.values()) == lock["quantity"], "Asset disposition does not conserve the lock")
        asset_log_index = rpc_quantity(assets[0]["logIndex"])
    decision_args = [("uint8", projection["outcome"]), ("uint16", projection["sellerShareBps"])]
    decision_args += [("uint256", disposition[name]) for name, _ in DISPOSITION_FIELDS]
    decision_args += [("bytes32", projection["resolutionId"])]
    decision_encoded = b"".join(word(kind, value) for kind, value in decision_args)
    local_decision_hash = hashes.keccak(bytes.fromhex(hashes.keccak(DECISION_TYPE.encode())[2:]) + decision_encoded)
    core_decision_hash = abi_call(rpc, hashes, core_address, DECISION_CALL, decision_args, pin)
    require(local_decision_hash == projection["decisionHash"] == hex_value(core_decision_hash, 32),
            "Reconstructed decision does not match the Core commitment")

    sin_fee = sin_sale_fee_evidence(rpc, hashes, projection, config, receipt, pin, amounts, escrow)
    fee_claims = []
    for kind, amount_field in enumerate(("companyFee", "ecosystemFee", "heldDisputeFee")):
        claim = get_struct(rpc, hashes, config["escrowVault"], "feeClaimOf(bytes32,uint8)",
                           [("bytes32", atom_id), ("uint8", kind)], pin, CLAIM_FIELDS)
        separate_fee = sin_fee is not None and kind < 2
        expected_amount = sin_fee[amount_field] if separate_fee else amounts[amount_field]
        expected_token = sin_fee["token"] if separate_fee else escrow["token"]
        require(claim["amount"] == expected_amount, "Fee claim amount does not match finalization")
        if claim["amount"]:
            require(claim["configId"] == projection["configId"] and claim["token"] == expected_token
                    and claim["recipient"] not in (ZERO_ADDRESS, config["escrowVault"]), "Fee claim identity mismatch")
            if separate_fee:
                getter = ("companyTreasury()", "ecosystemTreasury()")[kind]
                require(claim["recipient"] == get_address(rpc, hashes, config["feePolicy"], getter, pin),
                        "SIN fee claim recipient mismatch")
        else:
            require(claim["configId"] == ZERO_HASH and claim["token"] == ZERO_ADDRESS
                    and claim["recipient"] == ZERO_ADDRESS and not claim["claimed"], "Malformed absent fee claim")
        claim.update({"kind": amount_field, "status": "ABSENT" if claim["amount"] == 0 else
                      ("PAID" if claim["claimed"] else "CLAIMABLE")})
        fee_claims.append(claim)

    award = award_provenance(rpc, hashes, core_address, projection, config, receipt, pin,
                             amounts, escrow["amount"], code_hashes)

    require(hex_value(rpc.call("eth_getBlockByNumber", [hex(block_number), False])["hash"], 32) == block_hash,
            "Pinned block changed during collection")
    require(hex_value(rpc.call("eth_getBlockByNumber", [hex(tx_block), False])["hash"], 32)
            == hex_value(receipt["blockHash"], 32), "Transaction block changed during collection")
    verified = {"evidenceClass": "RPC_READBACK_AT_PINNED_BLOCK", "chainId": chain_id,
                "core": core_address, "atomId": atom_id, "atomKey": atom_key,
                "pinnedBlock": {"number": block_number, "hash": block_hash},
                "finalizationTransaction": {"hash": finalization_tx, "blockNumber": tx_block,
                    "blockHash": receipt["blockHash"].lower(), "atomFinalizedLogIndex": rpc_quantity(finalized_log["logIndex"]),
                    "assetSettledLogIndex": asset_log_index},
                "receiptData": projection, "configRegistry": config_registry, "config": config,
                "runtimeCodeHashes": code_hashes, "escrow": escrow, "arbitrationAward": award,
                "settlement": {"unit": "token-smallest-unit", "token": escrow["token"],
                    "amounts": {field: amounts[field] for field in amount_fields},
                    "assetDisposition": disposition, "assetLock": lock, "feeClaimsAtPinnedBlock": fee_claims}}
    if sin_fee is not None:
        verified["settlement"]["sellerPaidSin"] = sin_fee
    return {"schema": "ATP.ProvenanceMetadata", "schemaVersion": SELLER_PAID_SIN_SCHEMA_VERSION if sin_fee is not None else SCHEMA_VERSION,
            "coreVerified": json_integers_as_strings(verified),
            "publisherAssertions": normalized_assertions(assertions, publisher, atom_key),
            "verificationBoundary": {
                "coreVerified": "Readback and event consistency against the explicitly trusted Core and supplied RPC; not independent chain consensus or audit certification.",
                "publisherAssertions": "Unauthenticated until exact-root registry publication; RWA ownership, legal status, issuer statements, and lineage are not verified by Core.",
                "availability": "No referenced URI is fetched; a digest does not guarantee content availability.",
                "feeClaims": ("Settlement amounts describe the escrow token; sellerPaidSin records the separate SIN obligation. Each fee claim identifies its own token and payment status." if sin_fee is not None else
                              "Finalization amounts include fee liabilities; feeClaimsAtPinnedBlock distinguishes unpaid claims from actual fee transfers."),
                "arbitrationAward": "Route 9 is bound to the configured ACM, consumed case, authority committee, proof hash and same-transaction event. finalizedBy is the relayer. No raw signatures, physical facts, legal merits, or publisher assertions are independently verified.",
            }}


def canonical_bytes(document: dict) -> bytes:
    try:
        return (json.dumps(document, ensure_ascii=False, sort_keys=True, separators=(",", ":"),
                           allow_nan=False) + "\n").encode("utf-8")
    except (TypeError, ValueError, UnicodeError) as error:
        raise MetadataBuildError("Document cannot be serialized as strict UTF-8 JSON") from error


def write_metadata(document: dict, output: Path, hashes) -> tuple[Path, dict]:
    payload = canonical_bytes(document)
    digest = hashes.keccak(payload)
    sidecar = {"algorithm": "keccak256", "contentDigest": digest, "byteLength": len(payload),
               "schemaVersion": document["schemaVersion"], "atomKey": document["coreVerified"]["atomKey"],
               "serialization": "UTF-8, lexically sorted keys, compact separators, no ASCII escaping, one final LF; hash exact bytes"}
    sidecar_path = output.with_name(output.name + ".keccak256.json")
    require(not output.exists() and not sidecar_path.exists(), "Output already exists; choose a new revision filename")
    output.parent.mkdir(parents=True, exist_ok=True)
    with output.open("xb") as handle:
        handle.write(payload)
    with sidecar_path.open("xb") as handle:
        handle.write(canonical_bytes(sidecar))
    return sidecar_path, sidecar


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--rpc-url", required=True)
    parser.add_argument("--core", required=True, help="Explicitly trusted AtomCore address")
    parser.add_argument("--atom-id", required=True)
    parser.add_argument("--transaction-hash", required=True, help="Transaction that finalized this Atom")
    parser.add_argument("--block", required=True, type=int, help="Exact observation block number, never latest")
    parser.add_argument("--publisher", help="Exact Buyer/Seller root; defaults to Buyer")
    parser.add_argument("--assertions", type=Path, help="Local JSON containing RWA/lineage/publisher claims")
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--cast", default="cast", help="Foundry cast executable")
    args = parser.parse_args(argv)
    try:
        assertions = None
        if args.assertions is not None:
            require(args.assertions.stat().st_size <= MAX_ASSERTION_BYTES, "Publisher file exceeds 1 MiB")
            assertions = parse_json(args.assertions.read_bytes())
        hashes = CastHashes(args.cast)
        document = build_metadata(JsonRpcClient(args.rpc_url), hashes, args.core, args.atom_id,
                                  args.transaction_hash, args.block, args.publisher, assertions)
        sidecar_path, sidecar = write_metadata(document, args.output, hashes)
        print(json.dumps({"metadata": str(args.output), "digestSidecar": str(sidecar_path),
                          "contentDigest": sidecar["contentDigest"]}, ensure_ascii=False))
        return 0
    except (MetadataBuildError, OSError) as error:
        print(f"Metadata build failed: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
