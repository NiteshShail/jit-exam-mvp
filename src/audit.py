"""Post-exam public auditability CLI and verification helper."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
import sys
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from src.crypto_bank import compute_bank_fingerprint
from src.prng_engine import generate_paper


def audit_paper(
    questions: list[dict[str, Any]],
    blueprint: dict[str, Any],
    seed_4digit: str,
    expected_hash: str | None = None,
) -> dict[str, Any]:
    """Re-run deterministic generation and verify blueprint quotas & paper hash."""
    paper = generate_paper(questions, blueprint, seed_4digit, terminal_id=None)

    quota_checks: list[dict[str, Any]] = []
    all_quotas_valid = True
    for subj_cfg in blueprint["subjects"]:
        subj = subj_cfg["name"]
        actual_subj = paper["breakdown"].get(subj, {})
        for diff, expected_count in subj_cfg["difficulty_quotas"].items():
            actual_count = actual_subj.get("difficulty", {}).get(diff, 0)
            ok = actual_count == expected_count
            if not ok:
                all_quotas_valid = False
            quota_checks.append(
                {
                    "subject": subj,
                    "difficulty": diff,
                    "expected": expected_count,
                    "actual": actual_count,
                    "valid": ok,
                }
            )

    hash_match = True if expected_hash is None else (paper["paper_hash"] == expected_hash.strip())

    return {
        "seed": paper["seed"],
        "bank_fingerprint": compute_bank_fingerprint(questions),
        "paper_hash": paper["paper_hash"],
        "expected_hash": expected_hash,
        "hash_match": hash_match,
        "total_questions": paper["total_questions"],
        "blueprint_valid": all_quotas_valid and paper["total_questions"] == blueprint["total_questions"],
        "quota_checks": quota_checks,
        "sample_ids": paper["canonical_ids"][:10],
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Audit a generated NEET exam paper by 4-digit seed.")
    parser.add_argument("--seed", required=True, help="4-digit exam seed (e.g. 4829)")
    parser.add_argument("--expected-hash", default=None, help="Optional paper SHA-256 hash to verify")
    args = parser.parse_args()

    blueprint = json.loads((ROOT / "data" / "blueprint_neet.json").read_text(encoding="utf-8"))
    questions = json.loads((ROOT / "data" / "sample_bank.json").read_text(encoding="utf-8"))

    report = audit_paper(questions, blueprint, args.seed, args.expected_hash)
    print(json.dumps(report, indent=2))
    if not report["blueprint_valid"] or not report["hash_match"]:
        sys.exit(1)


if __name__ == "__main__":
    main()
