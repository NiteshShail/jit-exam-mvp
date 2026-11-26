"""Unit tests for deterministic paper generation, blueprint quotas, crypto bank, and CURBy seed derivation."""

from __future__ import annotations

import json
from pathlib import Path
import sys

import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from src.audit import audit_paper
from src.beacon import derive_4digit_seed
from src.crypto_bank import decrypt_bank, encrypt_bank
from src.prng_engine import generate_paper


@pytest.fixture(scope="module")
def blueprint() -> dict:
    return json.loads((ROOT / "data" / "blueprint_neet.json").read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def bank() -> list[dict]:
    return json.loads((ROOT / "data" / "sample_bank.json").read_text(encoding="utf-8"))


def test_deterministic_paper_generation(bank: list[dict], blueprint: dict) -> None:
    p1 = generate_paper(bank, blueprint, "4829")
    p2 = generate_paper(bank, blueprint, "4829")
    p3 = generate_paper(bank, blueprint, "1024")

    assert p1["total_questions"] == 200
    assert p1["paper_hash"] == p2["paper_hash"]
    assert p1["canonical_ids"] == p2["canonical_ids"]
    assert p1["paper_hash"] != p3["paper_hash"]


def test_seat_shuffle_preserves_question_set(bank: list[dict], blueprint: dict) -> None:
    t1 = generate_paper(bank, blueprint, "4829", terminal_id="TERM-A01")
    t2 = generate_paper(bank, blueprint, "4829", terminal_id="TERM-A02")

    assert t1["paper_hash"] == t2["paper_hash"]
    assert t1["canonical_ids"] == t2["canonical_ids"]
    order1 = [q["id"] for q in t1["questions"]]
    order2 = [q["id"] for q in t2["questions"]]
    assert order1 != order2


def test_blueprint_quotas_via_auditor(bank: list[dict], blueprint: dict) -> None:
    paper = generate_paper(bank, blueprint, "4829")
    report = audit_paper(bank, blueprint, "4829", expected_hash=paper["paper_hash"])
    assert report["blueprint_valid"] is True
    assert report["hash_match"] is True
    assert report["total_questions"] == 200


def test_encrypted_bank_roundtrip(bank: list[dict]) -> None:
    subset = bank[:25]
    env = encrypt_bank(subset, "TEST-KEY-2026")
    decrypted = decrypt_bank(env, "TEST-KEY-2026")
    assert decrypted == subset

    with pytest.raises(Exception):
        decrypt_bank(env, "WRONG-KEY")


def test_curby_seed_derivation_is_4_digits() -> None:
    s1 = derive_4digit_seed("curby-pulse-sample-512-bits")
    s2 = derive_4digit_seed("curby-pulse-sample-512-bits")
    assert s1 == s2
    assert len(s1) == 4
    assert s1.isdigit()
