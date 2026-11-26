"""Generate a synthetic, copyright-safe NEET-blueprint question bank and encrypted bundle."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from src.crypto_bank import compute_bank_fingerprint, encrypt_bank

DEFAULT_PASSPHRASE = "NEET-CENTER-DEMO-KEY-2026"

SUBJECT_CODE = {
    "Physics": "PHY",
    "Chemistry": "CHM",
    "Botany": "BOT",
    "Zoology": "ZOO",
}

DIFF_CODE = {"Easy": "E", "Medium": "M", "Hard": "H"}

CONCEPT_TEMPLATES = {
    "Physics": [
        "Calculate the equivalent {concept} when two ideal elements are coupled in series under steady-state conditions.",
        "A particle undergoes uniform motion in {concept}; determine the ratio of instantaneous to average rate of change.",
        "In an experiment studying {concept}, doubling the boundary parameter changes the measured response by what factor?",
    ],
    "Chemistry": [
        "Identify the major product and hybridization state for the reaction involving {concept} at 298 K.",
        "Which statement accurately describes the thermodynamic stability of {concept} in aqueous medium?",
        "Arrange the given species from {concept} in increasing order of their standard electrode/bond parameter.",
    ],
    "Botany": [
        "During {concept}, which enzyme/complex catalyzes the rate-limiting step in C3/C4 vascular plants?",
        "Identify the correct sequence of developmental stages observed in {concept} under optimal light.",
        "A mutation affecting {concept} in angiosperms most directly alters which physiological pathway?",
    ],
    "Zoology": [
        "Which physiological mechanism regulates {concept} during homeostatic adaptation in mammals?",
        "In {concept}, identify the structure responsible for primary signal transduction across the membrane.",
        "Which diagnostic marker best distinguishes normal vs. altered {concept} in vertebrate histology?",
    ],
}


def build_synthetic_bank(blueprint: dict, multiplier: int = 6) -> list[dict]:
    """Build `multiplier` complete paper-equivalents (default 6x = 1,200 questions)."""
    questions: list[dict] = []
    q_types = blueprint["question_types"]

    for subj_cfg in blueprint["subjects"]:
        subj = subj_cfg["name"]
        topics = subj_cfg["topics"]
        templates = CONCEPT_TEMPLATES[subj]
        seq = 1

        for difficulty, quota in subj_cfg["difficulty_quotas"].items():
            total_for_diff = quota * multiplier
            for idx in range(total_for_diff):
                topic = topics[idx % len(topics)]
                q_type = q_types[(idx + seq) % len(q_types)]
                template = templates[idx % len(templates)]

                qid = f"{SUBJECT_CODE[subj]}-{DIFF_CODE[difficulty]}-{seq:04d}"
                if q_type == "assertion-reasoning":
                    stem = (
                        f"[{topic}] Assertion (A): In {topic.lower()}, variation #{seq} "
                        f"follows conservation principles under standard conditions. "
                        f"Reason (R): The governing constant remains invariant across closed boundaries."
                    )
                    options = [
                        "Both A and R are true, and R is the correct explanation of A",
                        "Both A and R are true, but R is NOT the correct explanation of A",
                        "A is true, but R is false",
                        "A is false, but R is true",
                    ]
                elif q_type == "numerical":
                    base_val = ((seq * 7 + idx * 3) % 45) + 5
                    stem = f"[{topic}] {template.format(concept=topic.lower())} (Ref value: {base_val} units, Case #{seq})"
                    options = [
                        f"{base_val * 2} units",
                        f"{base_val + 4} units",
                        f"{base_val * 3} units",
                        f"{max(1, base_val // 2)} units",
                    ]
                else:
                    stem = f"[{topic}] {template.format(concept=topic.lower())} (Item #{seq})"
                    options = [
                        f"Primary mechanism governed by {topic.split('&')[0].strip()} equilibrium",
                        f"Secondary feedback independent of {topic.split('&')[0].strip()}",
                        f"Inverse coupling observed only at threshold potential",
                        f"Null response under standard STP conditions",
                    ]

                questions.append(
                    {
                        "id": qid,
                        "subject": subj,
                        "topic": topic,
                        "difficulty": difficulty,
                        "question_type": q_type,
                        "stem": stem,
                        "options": options,
                        "correct_index": (seq + idx) % 4,
                    }
                )
                seq += 1

    return questions


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate synthetic NEET question bank.")
    parser.add_argument("--multiplier", type=int, default=6, help="Paper equivalents (default: 6 -> 1,200 questions)")
    parser.add_argument("--passphrase", type=str, default=DEFAULT_PASSPHRASE, help="Encryption passphrase")
    args = parser.parse_args()

    blueprint_path = ROOT / "data" / "blueprint_neet.json"
    blueprint = json.loads(blueprint_path.read_text(encoding="utf-8"))

    questions = build_synthetic_bank(blueprint, multiplier=args.multiplier)
    fingerprint = compute_bank_fingerprint(questions)

    bank_path = ROOT / "data" / "sample_bank.json"
    bank_path.write_text(json.dumps(questions, indent=2), encoding="utf-8")

    enc_path = ROOT / "data" / "sample_bank.enc"
    envelope = encrypt_bank(questions, args.passphrase)
    enc_path.write_text(json.dumps(envelope, indent=2), encoding="utf-8")

    # Sync to web/public/data for the browser-only React GitHub Pages demo
    web_data_dir = ROOT / "web" / "public" / "data"
    web_data_dir.mkdir(parents=True, exist_ok=True)
    (web_data_dir / "blueprint_neet.json").write_text(
        blueprint_path.read_text(encoding="utf-8"), encoding="utf-8"
    )
    (web_data_dir / "sample_bank.json").write_text(
        json.dumps(questions), encoding="utf-8"
    )

    print(f"Generated {len(questions)} questions ({args.multiplier}x NEET blueprint).")
    print(f"Bank SHA-256 fingerprint: {fingerprint}")
    print(f"Saved: {bank_path}, {enc_path}, and {web_data_dir}")


if __name__ == "__main__":
    main()
