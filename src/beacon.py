"""CURBy (Colorado University Randomness Beacon) integration & 4-digit seed derivation."""

from __future__ import annotations

from datetime import datetime, timezone
import hashlib
import json
import secrets
from typing import Any

import httpx

CURBY_RNG_CHAIN_CID = "bafyriqci6f3st2mg7gq733ho4zvvth32zpy2mtiylixwmhoz6d627eo3jfpmbxepe54u2zdvymonq5sp3armtm4rodxsynsirr5g3xsbd3q4s"
CURBY_LATEST_URL = f"https://random.colorado.edu/api/chains/{CURBY_RNG_CHAIN_CID}/pulses/latest"
CURBY_ROUND_URL = "https://random.colorado.edu/api/curbyq/round/{round_id}"


def derive_4digit_seed(pulse_material: str) -> str:
    """Deterministically map a CURBy pulse output/payload to a zero-padded 4-digit seed."""
    digest = hashlib.sha256(pulse_material.encode("utf-8")).digest()
    code = int.from_bytes(digest, "big") % 10_000
    return f"{code:04d}"


def _extract_pulse_fields(raw: Any) -> dict[str, Any]:
    """Extract round, timestamp, cid, and randomness material from CURBy DAG-JSON."""
    entry = raw[0] if isinstance(raw, list) and raw else raw
    data_obj = entry.get("data", entry) if isinstance(entry, dict) else {}
    content = data_obj.get("content", data_obj) if isinstance(data_obj, dict) else {}
    payload = content.get("payload", content) if isinstance(content, dict) else {}

    round_num = (
        payload.get("round")
        or content.get("index")
        or content.get("round")
        or "unknown"
    )
    timestamp = (
        payload.get("timestamp")
        or content.get("timestamp")
        or datetime.now(timezone.utc).isoformat()
    )
    raw_cid = entry.get("cid", "") if isinstance(entry, dict) else ""
    cid = raw_cid.get("/", "") if isinstance(raw_cid, dict) else str(raw_cid)

    pulse_bytes = (
        payload.get("randomness")
        or payload.get("salt")
        or content.get("randomness")
    )
    if isinstance(pulse_bytes, dict):
        pulse_material = json.dumps(pulse_bytes, sort_keys=True, separators=(",", ":"))
    elif pulse_bytes is not None:
        pulse_material = str(pulse_bytes)
    else:
        pulse_material = json.dumps(entry, sort_keys=True, separators=(",", ":"))

    return {
        "round": round_num,
        "timestamp": timestamp,
        "cid": cid,
        "pulse_hash": hashlib.sha256(pulse_material.encode("utf-8")).hexdigest(),
        "seed": derive_4digit_seed(pulse_material),
        "raw_preview": json.dumps(entry)[:500],
    }


def fetch_curby_pulse(round_id: int | str | None = None, timeout: float = 6.0) -> dict[str, Any]:
    """Fetch a live quantum randomness pulse from CURBy, with offline simulation fallback."""
    url = (
        CURBY_ROUND_URL.format(round_id=round_id)
        if round_id is not None
        else CURBY_LATEST_URL
    )
    headers = {"User-Agent": "jit-exam-mvp/1.0 (+https://github.com)"}

    try:
        with httpx.Client(timeout=timeout, follow_redirects=True) as client:
            resp = client.get(url, headers=headers)
            resp.raise_for_status()
            raw = resp.json()
        parsed = _extract_pulse_fields(raw)
        parsed["source"] = "curby-live"
        parsed["beacon_url"] = url
        return parsed
    except Exception as exc:
        # Offline / air-gapped fallback for uninterrupted demos
        simulated_bits = secrets.token_hex(64)  # 512-bit simulated quantum pulse
        return {
            "source": "offline-simulated",
            "beacon_url": url,
            "fallback_reason": str(exc),
            "round": f"sim-{int(datetime.now(timezone.utc).timestamp())}",
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "cid": "",
            "pulse_hash": hashlib.sha256(simulated_bits.encode("utf-8")).hexdigest(),
            "seed": derive_4digit_seed(simulated_bits),
            "raw_preview": f'{{"simulated_512bit_pulse": "{simulated_bits[:48]}..."}}',
        }
