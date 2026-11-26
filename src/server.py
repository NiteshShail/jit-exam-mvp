"""FastAPI backend for the Zero-Knowledge Just-in-Time Exam Generation Demo."""

from __future__ import annotations

import json
from pathlib import Path
import sys
from typing import Any

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from src.audit import audit_paper
from src.beacon import fetch_curby_pulse
from src.crypto_bank import compute_bank_fingerprint, decrypt_bank
from src.prng_engine import generate_paper

DATA_DIR = ROOT / "data"
STATIC_DIR = ROOT / "static"

app = FastAPI(
    title="Zero-Knowledge JIT Exam Generation System",
    version="1.0.0",
    description="Deterministic, offline-capable NEET exam generator seeded by CURBy quantum randomness.",
)

# In-memory center state (simulates air-gapped terminal RAM)
_STATE: dict[str, Any] = {
    "blueprint": json.loads((DATA_DIR / "blueprint_neet.json").read_text(encoding="utf-8")),
    "questions": None,
    "fingerprint": None,
    "unlocked": False,
}


class UnlockRequest(BaseModel):
    passphrase: str


class GenerateRequest(BaseModel):
    seed: str
    seed_confirm: str
    terminal_id: str | None = "TERM-A01"


class AuditRequest(BaseModel):
    seed: str
    expected_hash: str | None = None


def _ensure_bank_loaded() -> list[dict[str, Any]]:
    if _STATE["questions"] is not None:
        return _STATE["questions"]
    raise HTTPException(
        status_code=423,
        detail="Encrypted question bank is locked. Unlock it first with the Center Key.",
    )


@app.get("/")
def serve_index() -> FileResponse:
    return FileResponse(STATIC_DIR / "index.html")


@app.get("/api/status")
def get_status() -> dict[str, Any]:
    enc_path = DATA_DIR / "sample_bank.enc"
    enc_meta = json.loads(enc_path.read_text(encoding="utf-8")) if enc_path.exists() else {}
    return {
        "unlocked": _STATE["unlocked"],
        "question_count": len(_STATE["questions"]) if _STATE["questions"] else enc_meta.get("question_count", 0),
        "fingerprint": _STATE["fingerprint"] or enc_meta.get("fingerprint"),
        "cipher": enc_meta.get("cipher", "AES-256-GCM"),
        "blueprint": _STATE["blueprint"],
    }


@app.post("/api/unlock-bank")
def unlock_bank(req: UnlockRequest) -> dict[str, Any]:
    enc_path = DATA_DIR / "sample_bank.enc"
    if not enc_path.exists():
        raise HTTPException(status_code=404, detail="Encrypted bank file sample_bank.enc not found.")
    envelope = json.loads(enc_path.read_text(encoding="utf-8"))
    try:
        questions = decrypt_bank(envelope, req.passphrase)
    except Exception as exc:
        raise HTTPException(status_code=401, detail="Invalid Center Passphrase or corrupted bank.") from exc

    _STATE["questions"] = questions
    _STATE["fingerprint"] = compute_bank_fingerprint(questions)
    _STATE["unlocked"] = True
    return {
        "unlocked": True,
        "question_count": len(questions),
        "fingerprint": _STATE["fingerprint"],
    }


@app.get("/api/beacon/curby")
def get_curby_beacon(round_id: str | None = None) -> dict[str, Any]:
    return fetch_curby_pulse(round_id=round_id)


@app.post("/api/generate-paper")
def api_generate_paper(req: GenerateRequest) -> dict[str, Any]:
    if req.seed.strip() != req.seed_confirm.strip():
        raise HTTPException(status_code=400, detail="4-digit seed entries do not match.")
    questions = _ensure_bank_loaded()
    try:
        return generate_paper(
            questions=questions,
            blueprint=_STATE["blueprint"],
            seed_4digit=req.seed,
            terminal_id=req.terminal_id,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/audit")
def api_audit(req: AuditRequest) -> dict[str, Any]:
    # Auditor can verify against the public/decrypted bank
    questions = _STATE["questions"]
    if questions is None:
        raw_path = DATA_DIR / "sample_bank.json"
        if not raw_path.exists():
            raise HTTPException(status_code=404, detail="Question bank not available for audit.")
        questions = json.loads(raw_path.read_text(encoding="utf-8"))
    try:
        return audit_paper(
            questions=questions,
            blueprint=_STATE["blueprint"],
            seed_4digit=req.seed,
            expected_hash=req.expected_hash,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


if STATIC_DIR.exists():
    app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")
