"""AES-256-GCM encryption and integrity verification for the offline question bank."""

from __future__ import annotations

import base64
import hashlib
import json
import os
from typing import Any

from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC

KDF_ITERATIONS = 200_000


def _derive_key(passphrase: str, salt: bytes) -> bytes:
    kdf = PBKDF2HMAC(
        algorithm=hashes.SHA256(),
        length=32,
        salt=salt,
        iterations=KDF_ITERATIONS,
    )
    return kdf.derive(passphrase.encode("utf-8"))


def compute_bank_fingerprint(questions: list[dict[str, Any]]) -> str:
    """Return a canonical SHA-256 hex digest of the question bank."""
    ordered = sorted(questions, key=lambda q: q["id"])
    canonical = json.dumps(ordered, sort_keys=True, separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(canonical).hexdigest()


def encrypt_bank(questions: list[dict[str, Any]], passphrase: str) -> dict[str, Any]:
    """Encrypt a question bank list into an authenticated AES-256-GCM envelope."""
    salt = os.urandom(16)
    nonce = os.urandom(12)
    key = _derive_key(passphrase, salt)
    plaintext = json.dumps(questions, separators=(",", ":")).encode("utf-8")
    ciphertext = AESGCM(key).encrypt(nonce, plaintext, None)
    return {
        "version": 1,
        "cipher": "AES-256-GCM",
        "kdf": "PBKDF2-HMAC-SHA256",
        "iterations": KDF_ITERATIONS,
        "fingerprint": compute_bank_fingerprint(questions),
        "question_count": len(questions),
        "salt": base64.b64encode(salt).decode("ascii"),
        "nonce": base64.b64encode(nonce).decode("ascii"),
        "ciphertext": base64.b64encode(ciphertext).decode("ascii"),
    }


def decrypt_bank(envelope: dict[str, Any], passphrase: str) -> list[dict[str, Any]]:
    """Decrypt an AES-256-GCM question bank envelope and verify its fingerprint."""
    salt = base64.b64decode(envelope["salt"])
    nonce = base64.b64decode(envelope["nonce"])
    ciphertext = base64.b64decode(envelope["ciphertext"])
    key = _derive_key(passphrase, salt)
    plaintext = AESGCM(key).decrypt(nonce, ciphertext, None)
    questions: list[dict[str, Any]] = json.loads(plaintext.decode("utf-8"))
    expected_fp = envelope.get("fingerprint")
    if expected_fp and compute_bank_fingerprint(questions) != expected_fp:
        raise ValueError("Decrypted question bank failed fingerprint verification.")
    return questions
