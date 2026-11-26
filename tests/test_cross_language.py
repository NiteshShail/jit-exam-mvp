"""Cross-language parity test: Python SHA-256 Counter-DRBG vs. TypeScript WebCrypto PRNG."""

from __future__ import annotations

import json
from pathlib import Path
import shutil
import subprocess
import sys

import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from src.prng_engine import generate_paper


@pytest.mark.skipif(shutil.which("node") is None, reason="Node.js not installed")
def test_python_and_typescript_produce_identical_paper_hash() -> None:
    blueprint = json.loads((ROOT / "data" / "blueprint_neet.json").read_text(encoding="utf-8"))
    bank = json.loads((ROOT / "data" / "sample_bank.json").read_text(encoding="utf-8"))

    py_canonical = generate_paper(bank, blueprint, "4829")
    py_seat = generate_paper(bank, blueprint, "4829", terminal_id="TERM-A01")

    js_script = """
import fs from 'node:fs';
import { generatePaper } from './web/src/lib/prng.ts';

const blueprint = JSON.parse(fs.readFileSync('./data/blueprint_neet.json', 'utf8'));
const bank = JSON.parse(fs.readFileSync('./data/sample_bank.json', 'utf8'));

const canonical = await generatePaper(bank, blueprint, '4829');
const seat = await generatePaper(bank, blueprint, '4829', 'TERM-A01');

console.log(JSON.stringify({
  canonicalHash: canonical.paper_hash,
  canonicalIds: canonical.canonical_ids,
  seatOrder: seat.questions.slice(0, 10).map(q => q.id),
}));
"""
    proc = subprocess.run(
        ["node", "--input-type=module", "-e", js_script],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        check=True,
    )
    ts_out = json.loads(proc.stdout.strip())

    assert py_canonical["paper_hash"] == ts_out["canonicalHash"]
    assert py_canonical["canonical_ids"] == ts_out["canonicalIds"]
    assert [q["id"] for q in py_seat["questions"][:10]] == ts_out["seatOrder"]
