"""Deterministic SHA-256 Counter-DRBG paper generator and seat-level shuffler.

Designed to be bit-for-bit identical to the TypeScript implementation in web/src/lib/prng.ts.
"""

from __future__ import annotations

import hashlib
import re
from typing import Any

SEED_PATTERN = re.compile(r"^\d{4}$")


def validate_seed(seed: str) -> str:
    """Validate and normalize a 4-digit exam seed."""
    cleaned = str(seed).strip()
    if not SEED_PATTERN.match(cleaned):
        raise ValueError(f"Seed must be a 4-digit string (0000-9999), got: {seed!r}")
    return cleaned


class CounterDRBG:
    """Deterministic counter-mode PRNG backed by SHA-256."""

    def __init__(self, seed_str: str) -> None:
        self.seed_str = seed_str
        self.counter = 0

    def next_uint32(self) -> int:
        payload = f"{self.seed_str}:{self.counter}".encode("utf-8")
        digest = hashlib.sha256(payload).digest()
        self.counter += 1
        return int.from_bytes(digest[:4], "big")


def deterministic_shuffle(items: list[dict[str, Any]], seed_str: str) -> list[dict[str, Any]]:
    """Sort items canonically by `id` and apply Fisher-Yates shuffle via CounterDRBG."""
    arr = sorted(items, key=lambda item: item["id"])
    rng = CounterDRBG(seed_str)
    for i in range(len(arr) - 1, 0, -1):
        j = rng.next_uint32() % (i + 1)
        arr[i], arr[j] = arr[j], arr[i]
    return arr


def generate_paper(
    questions: list[dict[str, Any]],
    blueprint: dict[str, Any],
    seed_4digit: str,
    terminal_id: str | None = None,
) -> dict[str, Any]:
    """Assemble a deterministic blueprint-matched paper and optional seat-shuffled view."""
    seed = validate_seed(seed_4digit)
    selected: list[dict[str, Any]] = []
    breakdown: dict[str, dict[str, Any]] = {}

    for subject_cfg in blueprint["subjects"]:
        subj_name = subject_cfg["name"]
        subj_selected: list[dict[str, Any]] = []
        diff_counts: dict[str, int] = {}

        for difficulty, quota in subject_cfg["difficulty_quotas"].items():
            pool = [
                q
                for q in questions
                if q["subject"] == subj_name and q["difficulty"] == difficulty
            ]
            if len(pool) < quota:
                raise ValueError(
                    f"Insufficient questions for {subj_name}/{difficulty}: "
                    f"need {quota}, found {len(pool)}"
                )
            shuffled_pool = deterministic_shuffle(
                pool, f"NEET-PAPER-{seed}-{subj_name}-{difficulty}"
            )
            chosen = shuffled_pool[:quota]
            subj_selected.extend(chosen)
            diff_counts[difficulty] = len(chosen)

        # Canonical subject-level order before optional seat shuffle
        subj_selected.sort(key=lambda q: q["id"])
        selected.extend(subj_selected)
        breakdown[subj_name] = {
            "total": len(subj_selected),
            "difficulty": diff_counts,
        }

    # Paper hash is computed over canonical sorted IDs so all terminals match
    canonical_ids = sorted(q["id"] for q in selected)
    paper_hash = hashlib.sha256(",".join(canonical_ids).encode("utf-8")).hexdigest()

    # Optional per-terminal seat shuffle (preserves exact same 200 questions)
    ordered_questions = list(selected)
    seat_shuffled = False
    if terminal_id and terminal_id.strip():
        seat_shuffled = True
        ordered_questions = deterministic_shuffle(
            selected, f"NEET-SEAT-{seed}-{terminal_id.strip()}"
        )

    return {
        "seed": seed,
        "terminal_id": terminal_id.strip() if terminal_id else None,
        "seat_shuffled": seat_shuffled,
        "paper_hash": paper_hash,
        "total_questions": len(ordered_questions),
        "breakdown": breakdown,
        "canonical_ids": canonical_ids,
        "questions": ordered_questions,
    }
