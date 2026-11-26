import type { BeaconPulse } from '../types';
import { sha256Bytes, sha256Hex } from './prng';

export const CURBY_RNG_CHAIN_CID =
  'bafyriqci6f3st2mg7gq733ho4zvvth32zpy2mtiylixwmhoz6d627eo3jfpmbxepe54u2zdvymonq5sp3armtm4rodxsynsirr5g3xsbd3q4s';
export const CURBY_LATEST_URL = `https://random.colorado.edu/api/chains/${CURBY_RNG_CHAIN_CID}/pulses/latest`;

export async function derive4DigitSeed(pulseMaterial: string): Promise<string> {
  const digest = await sha256Bytes(pulseMaterial);
  // Match Python: int.from_bytes(digest, "big") % 10000
  let mod = 0;
  for (const byte of digest) {
    mod = (mod * 256 + byte) % 10_000;
  }
  return mod.toString().padStart(4, '0');
}

export async function fetchCurbyPulse(): Promise<BeaconPulse> {
  try {
    const res = await fetch(CURBY_LATEST_URL, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const raw = await res.json();
    const entry = Array.isArray(raw) && raw.length > 0 ? raw[0] : raw;
    const dataObj = entry?.data ?? entry;
    const content = dataObj?.content ?? dataObj;
    const payload = content?.payload ?? content;
    const round = payload?.round ?? content?.index ?? content?.round ?? 'unknown';
    const timestamp =
      payload?.timestamp ?? content?.timestamp ?? new Date().toISOString();
    const rawCid = entry?.cid ?? '';
    const cid = typeof rawCid === 'object' && rawCid !== null ? (rawCid['/'] ?? '') : String(rawCid);

    const rawBytes = payload?.randomness ?? payload?.salt ?? content?.randomness;
    const pulseMaterial =
      rawBytes !== undefined
        ? typeof rawBytes === 'object'
          ? JSON.stringify(rawBytes)
          : String(rawBytes)
        : JSON.stringify(entry);

    return {
      source: 'curby-live',
      round,
      timestamp,
      cid,
      pulse_hash: await sha256Hex(pulseMaterial),
      seed: await derive4DigitSeed(pulseMaterial),
    };
  } catch (err) {
    const randomBytes = new Uint8Array(64);
    crypto.getRandomValues(randomBytes);
    const hex = Array.from(randomBytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');

    return {
      source: 'offline-simulated',
      round: `sim-${Math.floor(Date.now() / 1000)}`,
      timestamp: new Date().toISOString(),
      cid: '',
      pulse_hash: await sha256Hex(hex),
      seed: await derive4DigitSeed(hex),
      fallback_reason: err instanceof Error ? err.message : 'Network/CORS fallback',
    };
  }
}
