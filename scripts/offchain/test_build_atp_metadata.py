"""Offline end-to-end metadata tests, with actual Ethereum hashes and a strict RPC fixture."""
import copy
from pathlib import Path
import tempfile
import unittest

import build_atp_metadata as m


def address(n):
    return "0x" + f"{n:040x}"


def digest(n):
    return "0x" + f"{n:064x}"


def encode(fields, values):
    return "0x" + b"".join(m.word(kind, values.get(name, False if kind == "bool" else
        m.ZERO_ADDRESS if kind == "address" else m.ZERO_HASH if kind == "bytes32" else 0))
        for name, kind in fields).hex()


class Fixture:
    core, registry, vault, assets, engine = [address(i) for i in range(1, 6)]
    buyer, seller, token, company, ecosystem = [address(i) for i in range(6, 11)]
    atom, config, asset, obj, tx, block_hash, tx_hash = [digest(i) for i in range(21, 28)]

    def __init__(self, hashes):
        self.hashes = hashes
        self.pin = {"blockHash": self.block_hash, "requireCanonical": True}
        self.reads = {}
        self.rpc_calls = []
        self.headers = {"0x64": {"number": "0x64", "hash": self.block_hash, "timestamp": "0x7d0"},
                        "0x5a": {"number": "0x5a", "hash": self.tx_hash, "timestamp": "0x3e8"}}
        self.disposition = {"entitledToBuyer": 10, "consumedForBuyer": 0,
                            "unlockedToSeller": 0, "burned": 0}
        decision = [("uint8", 1), ("uint16", 10000)] + [("uint256", v) for v in self.disposition.values()] + [("bytes32", digest(50))]
        decision_hash = hashes.keccak(bytes.fromhex(hashes.keccak(m.DECISION_TYPE.encode())[2:]) +
                                      b"".join(m.word(k, v) for k, v in decision))
        self.projection = dict(atomId=self.atom, configId=self.config, rootBuyer=self.buyer,
            rootSeller=self.seller, objectRef=self.obj, assetId=self.asset, quantity=10,
            openingMode=1, route=1, finalizedBy=self.buyer, outcome=1, sellerShareBps=10000,
            decisionHash=decision_hash, resolutionId=digest(50), finalizedAt=1000, finalized=True)
        self.put(self.core, "receiptData(bytes32)", [("bytes32", self.atom)], m.RECEIPT_FIELDS, self.projection)
        self.put(self.core, "configRegistry()", [], (("address", "address"),), {"address": self.registry})
        self.put(self.registry, "getConfig(bytes32)", [("bytes32", self.config)], m.CONFIG_FIELDS,
                 dict(escrowVault=self.vault, assetRegistry=self.assets, settlementEngine=self.engine,
                      feePolicy=address(11), delegationManager=address(12), arbitrationCaseManager=address(13),
                      authorityProfileHash=digest(90), status=2))
        for module in (self.registry, self.vault, self.assets, self.engine):
            self.put(module, "atomCore()", [], (("address", "address"),), {"address": self.core})
        for field, module in (("escrowVault", self.vault), ("assetRegistry", self.assets)):
            self.put(self.engine, field + "()", [], (("address", "address"),), {"address": module})
        self.put(self.vault, "escrowOf(bytes32)", [("bytes32", self.atom)], m.ESCROW_FIELDS,
                 dict(configId=self.config, settlementEngine=self.engine, token=self.token,
                      rootBuyer=self.buyer, payer=self.buyer, refundBeneficiary=self.buyer, amount=10000, settled=True))
        self.put(self.assets, "lockOf(bytes32)", [("bytes32", self.atom)], m.LOCK_FIELDS,
                 dict(configId=self.config, assetId=self.asset, settlementEngine=self.engine,
                      seller=self.seller, quantity=10, settled=True))
        self.reads[self.key(self.core, m.DECISION_CALL, decision)] = decision_hash
        for kind, recipient in enumerate((self.company, self.ecosystem, m.ZERO_ADDRESS)):
            values = {} if kind == 2 else dict(configId=self.config, token=self.token, recipient=recipient, amount=75, claimed=kind == 0)
            self.put(self.vault, "feeClaimOf(bytes32,uint8)", [("bytes32", self.atom), ("uint8", kind)], m.CLAIM_FIELDS, values)
        amounts = dict(route=1, finalizedBy=self.buyer, decisionHash=decision_hash,
                       buyerOut=0, sellerOut=9850, companyFee=75, ecosystemFee=75, heldDisputeFee=0)
        self.receipt = dict(transactionHash=self.tx, status="0x1", blockNumber="0x5a", blockHash=self.tx_hash,
            logs=[self.log(self.core, [hashes.keccak(m.FINAL_EVENT.encode()), self.atom, digest(1), digest(50)],
                           encode(m.FINAL_FIELDS, amounts), 1),
                  self.log(self.assets, [hashes.keccak(m.ASSET_EVENT.encode()), self.atom, self.asset,
                                       "0x" + m.word("address", self.buyer).hex()],
                           encode(m.DISPOSITION_FIELDS, self.disposition), 0)])

    def key(self, target, signature, args):
        return (target, self.hashes.selector(signature) + b"".join(m.word(k, v) for k, v in args).hex())

    def put(self, target, signature, args, fields, values):
        self.reads[self.key(target, signature, args)] = encode(fields, values)

    def log(self, emitter, topics, data, index):
        return dict(address=emitter, topics=topics, data=data, logIndex=hex(index), removed=False,
                    transactionHash=self.tx, blockHash=self.tx_hash)

    def call(self, method, params):
        self.rpc_calls.append((method, params))
        if method == "eth_chainId": return "0x61"
        if method == "eth_getBlockByNumber": return copy.deepcopy(self.headers[params[0]])
        if method == "eth_getTransactionReceipt":
            assert params == [self.tx]
            return copy.deepcopy(self.receipt)
        if method == "eth_getCode":
            assert params[1] == self.pin
            return "0x6000"
        if method == "eth_call":
            assert params[1] == self.pin, "All readbacks must bind canonical block hash"
            return self.reads[(params[0]["to"], params[0]["data"])]
        raise AssertionError("Unexpected RPC: " + method)

    def build(self, **kwargs):
        return m.build_metadata(self, self.hashes, self.core, self.atom, self.tx, 100, **kwargs)

    def enable_sin_sale_fee(self, total=151, gross=10000):
        policy, sin = address(11), address(42)
        settle_log = self.receipt["logs"][0]
        amounts = m.decode_struct(settle_log["data"], m.FINAL_FIELDS)
        amounts.update(sellerOut=gross, companyFee=0, ecosystemFee=0)
        args = [("bytes32", self.atom)]
        escrow = m.decode_struct(self.reads[self.key(self.vault, "escrowOf(bytes32)", args)], m.ESCROW_FIELDS)
        escrow["amount"] = gross
        self.put(self.vault, "escrowOf(bytes32)", args, m.ESCROW_FIELDS, escrow)
        settle_log["data"] = encode(m.FINAL_FIELDS, amounts)
        settle_log["logIndex"] = "0x3"
        self.put(self.engine, "feePolicy()", [], (("address", "address"),), {"address": policy})
        self.put(policy, "sinToken()", [], (("address", "address"),), {"address": sin})
        split = {"companyFee": total // 2, "ecosystemFee": total - total // 2}
        for kind, (getter, recipient, amount) in enumerate((
            ("companyTreasury()", self.company, split["companyFee"]),
            ("ecosystemTreasury()", self.ecosystem, split["ecosystemFee"]),
        )):
            self.put(policy, getter, [], (("address", "address"),), {"address": recipient})
            claim = dict(configId=self.config, token=sin, recipient=recipient, amount=amount,
                         claimed=kind == 0) if amount else {}
            self.put(self.vault, "feeClaimOf(bytes32,uint8)", [("bytes32", self.atom), ("uint8", kind)],
                     m.CLAIM_FIELDS, claim)
        self.receipt["logs"].append(self.log(self.engine, [
            self.hashes.keccak(m.SIN_SALE_FEE_EVENT.encode()), self.atom,
            "0x" + m.word("address", self.seller).hex(), "0x" + m.word("address", sin).hex()],
            encode(m.SIN_SALE_FEE_FIELDS, split), 1))
        return sin

    def enable_award(self, amount=10001, seller_share=6000):
        self.manager, self.authority = address(13), address(14)
        self.members = [address(101), address(102), address(103)]
        committee_hash = self.hashes.keccak(m.word("bytes32", self.hashes.keccak(m.COMMITTEE_TYPE.encode()))
            + b"".join(m.word("address", member) for member in self.members) + m.word("uint256", 2))
        finalized_at = 100 + 14 * 86400
        self.headers["0x5a"]["timestamp"] = hex(finalized_at)
        self.headers["0x64"]["timestamp"] = hex(finalized_at + 100)
        outcome = 1 if seller_share == 10000 else 2 if seller_share == 0 else 3
        decision = [("uint8", outcome), ("uint16", seller_share)] + [("uint256", v) for v in self.disposition.values()] + [("bytes32", digest(50))]
        decision_hash = self.hashes.keccak(m.word("bytes32", self.hashes.keccak(m.DECISION_TYPE.encode()))
                                          + b"".join(m.word(k, v) for k, v in decision))
        self.projection.update(route=9, outcome=outcome, openingMode=2, sellerShareBps=seller_share, decisionHash=decision_hash,
            disputeOpened=True, openedBy=self.seller, caseNonce=1, evidenceHash=digest(70),
            caseTraceSequence=3, caseTraceRoot=digest(71), finalizedAt=finalized_at, finalizedBy=address(999))
        self.put(self.core, "receiptData(bytes32)", [("bytes32", self.atom)], m.RECEIPT_FIELDS, self.projection)
        self.reads[self.key(self.core, m.DECISION_CALL, decision)] = decision_hash
        self.put(self.manager, "atomCore()", [], (("address", "address"),), {"address": self.core})
        self.put(self.manager, "authorityProfileHash()", [], (("hash", "bytes32"),), {"hash": digest(90)})
        self.put(self.manager, "awardAuthority()", [], (("address", "address"),), {"address": self.authority})
        self.put(self.manager, "awardCommitteeHash()", [], (("hash", "bytes32"),), {"hash": committee_hash})
        self.put(self.authority, "committeeHash()", [], (("hash", "bytes32"),), {"hash": committee_hash})
        self.put(self.authority, "threshold()", [], (("value", "uint256"),), {"value": 2})
        self.put(self.authority, "memberCount()", [], (("value", "uint256"),), {"value": 3})
        for i, member in enumerate(self.members):
            self.put(self.authority, "memberAt(uint256)", [("uint256", i)], (("member", "address"),), {"member": member})
        self.summary = dict(atomId=self.atom, configId=self.config, resolutionPolicyHash=digest(80),
            authorityProfileHash=digest(90), authoritySetHash=digest(81), caseGenesisHash=digest(82),
            arbitrationAgreementHash=digest(83), caseNonce=1, phase=3, source=4, openedBy=self.seller,
            rootBuyer=self.buyer, rootSeller=self.seller, sineraApprovalAuthority=address(15),
            sineraExecutionAuthority=address(16), caseAuthority=address(17), openedAt=10,
            negotiationDeadline=100, awardEligibleAt=finalized_at, decisionHash=decision_hash,
            evidenceHash=digest(70), contextHash=digest(84), submitter=address(999), consumedAt=finalized_at,
            traceSequence=3, caseTraceRoot=digest(71), awardAuthority=self.authority,
            awardCommitteeHash=committee_hash, awardProofHash=digest(85))
        self.store_award_summary()
        self.put(self.vault, "escrowOf(bytes32)", [("bytes32", self.atom)], m.ESCROW_FIELDS,
            dict(configId=self.config, settlementEngine=self.engine, token=self.token,
                 rootBuyer=self.buyer, payer=self.buyer, refundBeneficiary=self.buyer, amount=amount, settled=True))
        total_fee = amount * 1500 // 10000
        seller_gross = amount * seller_share // 10000
        seller_fee = seller_gross * 1500 // 10000
        self.award_amounts = dict(route=9, finalizedBy=address(999), decisionHash=decision_hash,
            buyerOut=amount - seller_gross - (total_fee - seller_fee), sellerOut=seller_gross - seller_fee,
            companyFee=0, ecosystemFee=0, heldDisputeFee=total_fee)
        self.receipt["logs"][0] = self.log(self.core, [self.hashes.keccak(m.FINAL_EVENT.encode()),
            self.atom, digest(outcome), digest(50)], encode(m.FINAL_FIELDS, self.award_amounts), 2)
        for kind in range(3):
            values = dict(configId=self.config, token=self.token, recipient=self.company,
                          amount=total_fee, claimed=False) if kind == 2 and total_fee else {}
            self.put(self.vault, "feeClaimOf(bytes32,uint8)", [("bytes32", self.atom), ("uint8", kind)],
                     m.CLAIM_FIELDS, values)
        self.receipt["logs"].append(self.log(self.manager, [self.hashes.keccak(m.AWARD_EVENT.encode()),
            self.atom, "0x" + m.word("address", self.authority).hex(), decision_hash],
            encode(m.AWARD_FIELDS, dict(authorityProofHash=digest(85), evidenceHash=digest(70),
                contextHash=digest(84), submitter=address(999), consumedAt=finalized_at)), 0))

    def store_award_summary(self):
        self.put(self.manager, "caseSummary(bytes32)", [("bytes32", self.atom)], m.CASE_FIELDS, self.summary)


class MetadataBuilderTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.hashes = m.CastHashes()

    def setUp(self):
        self.fixture = Fixture(self.hashes)

    def test_real_keccak_is_ethereum_and_hashes_exact_bytes(self):
        self.assertEqual(self.hashes.keccak(b""), "0xc5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470")
        self.assertNotEqual(self.hashes.keccak(b"{}"), self.hashes.keccak(b"{}\n"))

    def test_merges_core_events_fee_status_and_separates_assertions(self):
        document = self.fixture.build(assertions={"claims": {"quantity": "unverified", "issuer": "publisher statement"},
            "rwaBinding": {"chainId": "97", "tokenContract": address(99), "tokenId": "0", "lotRef": digest(99)},
            "parentAtomKeys": [digest(123)]})
        verified = document["coreVerified"]
        expected_key = self.hashes.keccak(m.word("uint256", 97) + m.word("address", self.fixture.core) + m.word("bytes32", self.fixture.atom))
        self.assertEqual(verified["atomKey"], expected_key)
        self.assertEqual(verified["receiptData"]["quantity"], "10")
        self.assertEqual(verified["settlement"]["assetDisposition"]["entitledToBuyer"], "10")
        self.assertEqual([c["status"] for c in verified["settlement"]["feeClaimsAtPinnedBlock"]], ["PAID", "CLAIMABLE", "ABSENT"])
        self.assertEqual(document["publisherAssertions"]["claims"]["quantity"], "unverified")
        self.assertNotIn("rwaBinding", verified)
        self.assertEqual(document["publisherAssertions"]["authentication"], "UNPUBLISHED_REQUIRES_ROOT_PUBLICATION")

    def test_seller_paid_sin_has_its_own_token_amount_and_claims(self):
        f = self.fixture
        sin = f.enable_sin_sale_fee()
        doc = f.build()
        settlement = doc["coreVerified"]["settlement"]
        self.assertEqual(doc["schemaVersion"], 3)
        self.assertEqual(settlement["sellerPaidSin"], dict(token=sin, payer=f.seller, amount="151",
            companyFee="75", ecosystemFee="76", logIndex="1"))
        self.assertEqual(settlement["token"], f.token)
        self.assertEqual(settlement["amounts"]["sellerOut"], "10000")
        self.assertEqual(settlement["amounts"]["companyFee"], "0")
        self.assertEqual([c["status"] for c in settlement["feeClaimsAtPinnedBlock"]],
                         ["PAID", "CLAIMABLE", "ABSENT"])
        with tempfile.TemporaryDirectory() as directory:
            _, sidecar = m.write_metadata(doc, Path(directory) / "sale.json", self.hashes)
            self.assertEqual(sidecar["schemaVersion"], 3)

    def test_sin_sale_evidence_cannot_substitute_a_foreign_fee_token(self):
        f = self.fixture
        f.enable_sin_sale_fee()
        f.receipt["logs"][-1]["topics"][3] = "0x" + m.word("address", f.token).hex()
        with self.assertRaisesRegex(m.MetadataBuildError, "seller or token mismatch"):
            f.build()

    def test_zero_sin_fee_is_proven_by_the_paid_event_with_no_claims(self):
        f = self.fixture
        f.enable_sin_sale_fee(total=0, gross=66)
        doc = f.build()["coreVerified"]["settlement"]
        self.assertEqual(doc["sellerPaidSin"]["amount"], "0")
        self.assertTrue(all(c["status"] == "ABSENT" for c in doc["feeClaimsAtPinnedBlock"]))

    def test_foreign_emitter_cannot_supply_finality(self):
        self.fixture.receipt["logs"][0]["address"] = address(999)
        with self.assertRaisesRegex(m.MetadataBuildError, "AtomFinalized"):
            self.fixture.build()

    def test_duplicate_finalization_logs_are_rejected(self):
        self.fixture.receipt["logs"].append(copy.deepcopy(self.fixture.receipt["logs"][0]))
        with self.assertRaisesRegex(m.MetadataBuildError, "exactly one AtomFinalized"):
            self.fixture.build()

    def test_pending_cancellation_keeps_original_quantity_but_has_zero_asset_disposition(self):
        f = self.fixture
        decision = [("uint8", 4), ("uint16", 0)] + [("uint256", 0)] * 4 + [("bytes32", digest(50))]
        decision_hash = self.hashes.keccak(bytes.fromhex(self.hashes.keccak(m.DECISION_TYPE.encode())[2:])
                                          + b"".join(m.word(k, v) for k, v in decision))
        f.projection.update(route=4, outcome=4, sellerShareBps=0, decisionHash=decision_hash)
        f.put(f.core, "receiptData(bytes32)", [("bytes32", f.atom)], m.RECEIPT_FIELDS, f.projection)
        f.put(f.assets, "lockOf(bytes32)", [("bytes32", f.atom)], m.LOCK_FIELDS, {})
        f.reads[f.key(f.core, m.DECISION_CALL, decision)] = decision_hash
        f.receipt["logs"] = [f.log(f.core, [self.hashes.keccak(m.FINAL_EVENT.encode()), f.atom, digest(4), digest(50)],
            encode(m.FINAL_FIELDS, dict(route=4, finalizedBy=f.buyer, decisionHash=decision_hash,
                                       buyerOut=10000, sellerOut=0)), 0)]
        for kind in range(3):
            f.put(f.vault, "feeClaimOf(bytes32,uint8)", [("bytes32", f.atom), ("uint8", kind)], m.CLAIM_FIELDS, {})
        verified = f.build()["coreVerified"]
        self.assertEqual(verified["receiptData"]["quantity"], "10")
        self.assertEqual(set(verified["settlement"]["assetDisposition"].values()), {"0"})
        self.assertIsNone(verified["finalizationTransaction"]["assetSettledLogIndex"])

    def test_foreign_asset_emitter_cannot_supply_disposition(self):
        self.fixture.receipt["logs"][1]["address"] = address(999)
        with self.assertRaisesRegex(m.MetadataBuildError, "AssetSettled"):
            self.fixture.build()

    def test_tampered_final_event_is_rejected(self):
        self.fixture.receipt["logs"][0]["topics"][2] = digest(2)
        with self.assertRaisesRegex(m.MetadataBuildError, "outcome/resolution"):
            self.fixture.build()

    def test_conserved_but_tampered_disposition_fails_commitment(self):
        self.fixture.receipt["logs"][1]["data"] = encode(m.DISPOSITION_FIELDS,
            dict(entitledToBuyer=9, consumedForBuyer=1, unlockedToSeller=0, burned=0))
        # Supply the hash helper for the altered decision too; local hash must still match the projection.
        original_key = next(k for k in self.fixture.reads if k[1].startswith(self.hashes.selector(m.DECISION_CALL)))
        altered_args = [("uint8", 1), ("uint16", 10000), ("uint256", 9), ("uint256", 1),
                        ("uint256", 0), ("uint256", 0), ("bytes32", digest(50))]
        self.fixture.reads[self.fixture.key(self.fixture.core, m.DECISION_CALL, altered_args)] = self.fixture.reads[original_key]
        with self.assertRaisesRegex(m.MetadataBuildError, "decision"):
            self.fixture.build()

    def test_failed_or_reorged_transaction_is_rejected(self):
        self.fixture.receipt["status"] = "0x0"
        with self.assertRaisesRegex(m.MetadataBuildError, "failed"):
            self.fixture.build()
        self.fixture.receipt["status"] = "0x1"
        self.fixture.headers["0x5a"]["hash"] = digest(444)
        with self.assertRaisesRegex(m.MetadataBuildError, "canonical"):
            self.fixture.build()

    def test_core_projection_and_backlink_must_agree(self):
        self.fixture.put(self.fixture.registry, "atomCore()", [], (("address", "address"),), {"address": address(999)})
        with self.assertRaisesRegex(m.MetadataBuildError, "backlink"):
            self.fixture.build()

    def test_claim_amount_must_match_obligation(self):
        self.fixture.put(self.fixture.vault, "feeClaimOf(bytes32,uint8)", [("bytes32", self.fixture.atom), ("uint8", 0)],
                         m.CLAIM_FIELDS, dict(amount=76))
        with self.assertRaisesRegex(m.MetadataBuildError, "claim amount"):
            self.fixture.build()

    def test_publisher_cannot_override_verified_data_or_poison_lineage(self):
        for assertions in ({"coreVerified": {}}, {"parentAtomKeys": [digest(1), digest(1)]}):
            with self.assertRaises(m.MetadataBuildError):
                self.fixture.build(assertions=assertions)
        with self.assertRaisesRegex(m.MetadataBuildError, "exact Atom root"):
            self.fixture.build(publisher=address(999))

    def test_exact_utf8_sidecar_digest_and_no_overwrite(self):
        document = self.fixture.build(assertions={"claims": {"label": "T\u00e0i s\u1ea3n"}})
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "revision1.json"
            sidecar, values = m.write_metadata(document, path, self.hashes)
            self.assertEqual(values["contentDigest"], self.hashes.keccak(path.read_bytes()))
            self.assertEqual(m.parse_json(sidecar.read_bytes())["atomKey"], document["coreVerified"]["atomKey"])
            self.assertEqual(path.read_bytes(), m.canonical_bytes(document))
            with self.assertRaisesRegex(m.MetadataBuildError, "already exists"):
                m.write_metadata(document, path, self.hashes)

    def test_strict_json_rejects_duplicate_keys_nan_and_noncanonical_abi(self):
        for payload in (b'{"claims":{},"claims":{}}', b'{"claims":{"x":NaN}}', b'\xff'):
            with self.assertRaises(m.MetadataBuildError): m.parse_json(payload)
        with self.assertRaises(m.MetadataBuildError): m.decode_word("bool", (2).to_bytes(32, "big"))

    def test_award_joins_committed_authority_proof_and_fee_without_treating_relayer_as_signer(self):
        self.fixture.enable_award()
        doc = self.fixture.build(assertions={"claims": {"awardAuthority": "publisher claim only"}})
        award = doc["coreVerified"]["arbitrationAward"]
        self.assertEqual(doc["schemaVersion"], 2)
        self.assertEqual(award["decisionSource"], "ARBITRATION_AWARD")
        self.assertEqual(award["committee"]["members"], self.fixture.members)
        self.assertEqual(award["committee"]["threshold"], "2")
        self.assertEqual(award["caseSummary"]["source"], "4")
        self.assertEqual(award["caseSummary"]["firstSigner"], m.ZERO_ADDRESS)
        self.assertEqual(award["caseSummary"]["submitter"], address(999))
        self.assertNotIn(address(999), award["committee"]["members"])
        self.assertEqual(award["authorityProofHash"], digest(85))
        self.assertEqual(doc["coreVerified"]["settlement"]["amounts"], dict(buyerOut="3401",
            sellerOut="5100", companyFee="0", ecosystemFee="0", heldDisputeFee="1500"))
        self.assertEqual(doc["coreVerified"]["settlement"]["feeClaimsAtPinnedBlock"][2]["status"], "CLAIMABLE")
        self.assertEqual(doc["publisherAssertions"]["claims"]["awardAuthority"], "publisher claim only")

    def test_non_award_does_not_infer_award_or_require_authority_reads(self):
        doc = self.fixture.build()
        self.assertIsNone(doc["coreVerified"]["arbitrationAward"])
        self.assertNotIn("awardAuthority", doc["coreVerified"]["runtimeCodeHashes"])

    def test_award_rejects_foreign_event_and_mismatched_proof(self):
        self.fixture.enable_award()
        event = self.fixture.receipt["logs"][-1]
        event["address"] = address(888)
        with self.assertRaisesRegex(m.MetadataBuildError, "AwardDecisionConsumed"):
            self.fixture.build()
        event["address"] = self.fixture.manager
        altered = m.decode_struct(event["data"], m.AWARD_FIELDS)
        altered["authorityProofHash"] = digest(999)
        event["data"] = encode(m.AWARD_FIELDS, altered)
        with self.assertRaisesRegex(m.MetadataBuildError, "proof hash"):
            self.fixture.build()

    def test_award_case_cannot_substitute_consensus_or_another_trace(self):
        self.fixture.enable_award()
        for field, value, expected in (("source", 1, "source/consumption"),
                                       ("caseTraceRoot", digest(999), "caseTraceRoot"),
                                       ("authorityProfileHash", digest(999), "authority profile")):
            old = self.fixture.summary[field]
            self.fixture.summary[field] = value
            self.fixture.store_award_summary()
            with self.assertRaisesRegex(m.MetadataBuildError, expected):
                self.fixture.build()
            self.fixture.summary[field] = old

    def test_award_requires_fixed_14_days_and_two_of_three_committed_members(self):
        self.fixture.enable_award()
        self.fixture.summary["awardEligibleAt"] += 1
        self.fixture.store_award_summary()
        with self.assertRaisesRegex(m.MetadataBuildError, "eligibility"):
            self.fixture.build()
        self.fixture.summary["awardEligibleAt"] -= 1
        self.fixture.store_award_summary()
        self.fixture.put(self.fixture.authority, "threshold()", [], (("value", "uint256"),), {"value": 1})
        with self.assertRaisesRegex(m.MetadataBuildError, "quorum"):
            self.fixture.build()
        self.fixture.put(self.fixture.authority, "threshold()", [], (("value", "uint256"),), {"value": 2})
        self.fixture.put(self.fixture.authority, "memberAt(uint256)", [("uint256", 2)],
                         (("member", "address"),), {"member": address(777)})
        with self.assertRaisesRegex(m.MetadataBuildError, "committee commitment"):
            self.fixture.build()

    def test_award_rejects_conserved_payouts_with_wrong_fee_rounding(self):
        self.fixture.enable_award()
        self.fixture.award_amounts["buyerOut"] += 1
        self.fixture.award_amounts["sellerOut"] -= 1
        self.fixture.receipt["logs"][0]["data"] = encode(m.FINAL_FIELDS, self.fixture.award_amounts)
        with self.assertRaisesRegex(m.MetadataBuildError, "15% fee and rounding"):
            self.fixture.build()

    def test_dust_award_records_zero_fee_claim_as_absent(self):
        self.fixture.enable_award(amount=1, seller_share=10000)
        doc = self.fixture.build()
        self.assertEqual(doc["coreVerified"]["settlement"]["amounts"]["heldDisputeFee"], "0")
        self.assertEqual(doc["coreVerified"]["settlement"]["feeClaimsAtPinnedBlock"][2]["status"], "ABSENT")


if __name__ == "__main__":
    unittest.main()
