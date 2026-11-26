import type { Difficulty, ExamBlueprint, GeneratedPaper, Question } from '../types';

const encoder = new TextEncoder();

export async function sha256Bytes(input: string): Promise<Uint8Array> {
  const buf = await crypto.subtle.digest('SHA-256', encoder.encode(input));
  return new Uint8Array(buf);
}

export async function sha256Hex(input: string): Promise<string> {
  const bytes = await sha256Bytes(input);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function validateSeed(seed: string): string {
  const cleaned = seed.trim();
  if (!/^\d{4}$/.test(cleaned)) {
    throw new Error(`Seed must be a 4-digit code (0000-9999), got "${seed}"`);
  }
  return cleaned;
}

class CounterDRBG {
  private counter = 0;
  private readonly seedStr: string;
  constructor(seedStr: string) {
    this.seedStr = seedStr;
  }

  async nextUint32(): Promise<number> {
    const digest = await sha256Bytes(`${this.seedStr}:${this.counter}`);
    this.counter += 1;
    const view = new DataView(digest.buffer, digest.byteOffset, digest.byteLength);
    return view.getUint32(0, false); // big-endian, matches Python int.from_bytes(digest[:4], "big")
  }
}

export async function deterministicShuffle<T extends { id: string }>(
  items: T[],
  seedStr: string
): Promise<T[]> {
  const arr = [...items].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const rng = new CounterDRBG(seedStr);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = (await rng.nextUint32()) % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export async function generatePaper(
  questions: Question[],
  blueprint: ExamBlueprint,
  seed4Digit: string,
  terminalId?: string
): Promise<GeneratedPaper> {
  const seed = validateSeed(seed4Digit);
  const selected: Question[] = [];
  const breakdown: Record<string, { total: number; difficulty: Record<string, number> }> = {};

  for (const subjCfg of blueprint.subjects) {
    const subjSelected: Question[] = [];
    const diffCounts: Record<string, number> = {};

    for (const [difficulty, quota] of Object.entries(subjCfg.difficulty_quotas) as [
      Difficulty,
      number,
    ][]) {
      const pool = questions.filter(
        (q) => q.subject === subjCfg.name && q.difficulty === difficulty
      );
      if (pool.length < quota) {
        throw new Error(
          `Insufficient questions for ${subjCfg.name}/${difficulty}: need ${quota}, found ${pool.length}`
        );
      }
      const shuffled = await deterministicShuffle(
        pool,
        `NEET-PAPER-${seed}-${subjCfg.name}-${difficulty}`
      );
      const chosen = shuffled.slice(0, quota);
      subjSelected.push(...chosen);
      diffCounts[difficulty] = chosen.length;
    }

    subjSelected.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    selected.push(...subjSelected);
    breakdown[subjCfg.name] = {
      total: subjSelected.length,
      difficulty: diffCounts,
    };
  }

  const canonicalIds = selected.map((q) => q.id).sort();
  const paperHash = await sha256Hex(canonicalIds.join(','));

  let orderedQuestions = [...selected];
  let seatShuffled = false;
  const cleanTerm = terminalId?.trim();
  if (cleanTerm) {
    seatShuffled = true;
    orderedQuestions = await deterministicShuffle(
      selected,
      `NEET-SEAT-${seed}-${cleanTerm}`
    );
  }

  return {
    seed,
    terminal_id: cleanTerm || null,
    seat_shuffled: seatShuffled,
    paper_hash: paperHash,
    total_questions: orderedQuestions.length,
    breakdown,
    canonical_ids: canonicalIds,
    questions: orderedQuestions,
  };
}
