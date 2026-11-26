import { useEffect, useState } from 'react';
import { fetchCurbyPulse } from './lib/curby';
import { generatePaper } from './lib/prng';
import type { BeaconPulse, ExamBlueprint, GeneratedPaper, Question } from './types';

type Tab = 'invigilator' | 'terminal' | 'auditor';

export function App() {
  const [tab, setTab] = useState<Tab>('invigilator');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [blueprint, setBlueprint] = useState<ExamBlueprint | null>(null);
  const [loadError, setLoadError] = useState<string>('');

  const [pulse, setPulse] = useState<BeaconPulse | null>(null);
  const [fetchingBeacon, setFetchingBeacon] = useState(false);

  const [seed1, setSeed1] = useState('4829');
  const [seed2, setSeed2] = useState('4829');
  const [terminalId, setTerminalId] = useState('TERM-A01');
  const [termError, setTermError] = useState('');
  const [paper, setPaper] = useState<GeneratedPaper | null>(null);
  const [subjectFilter, setSubjectFilter] = useState('ALL');
  const [answers, setAnswers] = useState<Record<string, number>>({});

  const [auditSeed, setAuditSeed] = useState('4829');
  const [auditExpectedHash, setAuditExpectedHash] = useState('');
  const [auditResult, setAuditResult] = useState<{
    valid: boolean;
    hashMatch: boolean;
    paperHash: string;
    total: number;
    breakdown: GeneratedPaper['breakdown'];
  } | null>(null);

  useEffect(() => {
    Promise.all([
      fetch('./data/blueprint_neet.json').then((r) => r.json()),
      fetch('./data/sample_bank.json').then((r) => r.json()),
    ])
      .then(([bp, qs]) => {
        setBlueprint(bp);
        setQuestions(qs);
      })
      .catch((err) => setLoadError(String(err)));
  }, []);

  async function handleFetchBeacon() {
    setFetchingBeacon(true);
    const result = await fetchCurbyPulse();
    setPulse(result);
    setSeed1(result.seed);
    setSeed2(result.seed);
    setAuditSeed(result.seed);
    setFetchingBeacon(false);
  }

  async function handleLaunchExam() {
    setTermError('');
    if (!blueprint || questions.length === 0) return;
    if (seed1.trim() !== seed2.trim()) {
      setTermError('4-digit seed entries do not match.');
      return;
    }
    try {
      const assembled = await generatePaper(questions, blueprint, seed1, terminalId);
      setPaper(assembled);
      setAnswers({});
      setSubjectFilter('ALL');
      setAuditSeed(assembled.seed);
      setAuditExpectedHash(assembled.paper_hash);
    } catch (err) {
      setTermError(err instanceof Error ? err.message : String(err));
    }
  }

  async function handleAudit() {
    if (!blueprint || questions.length === 0) return;
    const assembled = await generatePaper(questions, blueprint, auditSeed);
    const hashMatch =
      !auditExpectedHash.trim() || assembled.paper_hash === auditExpectedHash.trim();
    setAuditResult({
      valid: assembled.total_questions === blueprint.total_questions,
      hashMatch,
      paperHash: assembled.paper_hash,
      total: assembled.total_questions,
      breakdown: assembled.breakdown,
    });
  }

  const visibleQuestions =
    paper?.questions.filter((q) => subjectFilter === 'ALL' || q.subject === subjectFilter) ?? [];

  return (
    <>
      <div className="global-nav">
        <span className="brand">JIT Exam · Zero-Knowledge MVP</span>
        <span className="nav-meta">WebCrypto SHA-256 + CURBy-RNG</span>
      </div>
      <div className="sub-nav">
        <div className="sub-nav-title">Exam Terminal</div>
        <div className={`pill ${questions.length > 0 ? 'ready' : ''}`}>
          {questions.length > 0 ? `Bank Ready (${questions.length} Qs)` : 'Loading bank...'}
        </div>
      </div>

      <div className="wrap">
        <header className="hero">
          <h1>Zero-Knowledge Just-in-Time Exam System</h1>
          <p className="sub">
            Browser-Only GitHub Pages Demo · WebCrypto SHA-256 PRNG + CURBy Public Randomness
          </p>
        </header>

      {loadError && <div className="err">Failed to load local bank: {loadError}</div>}

      <div className="tabs">
        <button
          className={`tab ${tab === 'invigilator' ? 'active' : ''}`}
          onClick={() => setTab('invigilator')}
        >
          1. Invigilator &amp; CURBy Beacon
        </button>
        <button
          className={`tab ${tab === 'terminal' ? 'active' : ''}`}
          onClick={() => setTab('terminal')}
        >
          2. Candidate Terminal
        </button>
        <button
          className={`tab ${tab === 'auditor' ? 'active' : ''}`}
          onClick={() => setTab('auditor')}
        >
          3. Post-Exam Auditor
        </button>
      </div>

      {tab === 'invigilator' && (
        <div className="card">
          <h3>T-Minus 5 Minutes: CURBy Quantum Randomness Beacon</h3>
          <p className="sub">
            Fetches a live pulse from <code>random.colorado.edu</code> (with automatic offline
            simulation fallback if CORS/network is unavailable) and derives a 4-digit exam seed.
          </p>
          <button className="primary" onClick={handleFetchBeacon} disabled={fetchingBeacon}>
            {fetchingBeacon ? 'Querying CURBy...' : 'Fetch Live CURBy Pulse'}
          </button>

          {pulse && (
            <div style={{ marginTop: 16 }}>
              <div className="seed-box">{pulse.seed}</div>
              <div className="sub">
                Source: <strong>{pulse.source}</strong> · Round: <code>{pulse.round}</code>
              </div>
              <div className="mono" style={{ marginTop: 6, color: '#9ca3af' }}>
                Pulse SHA-256: {pulse.pulse_hash}
              </div>
              {pulse.fallback_reason && (
                <div className="sub" style={{ marginTop: 6 }}>
                  Note: Live CORS/network fallback triggered ({pulse.fallback_reason}).
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {tab === 'terminal' && (
        <>
          <div className="card">
            <h3>Candidate Seed Verification (Double-Entry)</h3>
            <div className="grid">
              <div>
                <label>Enter 4-Digit Exam Seed</label>
                <input value={seed1} maxLength={4} onChange={(e) => setSeed1(e.target.value)} />
              </div>
              <div>
                <label>Confirm 4-Digit Exam Seed</label>
                <input value={seed2} maxLength={4} onChange={(e) => setSeed2(e.target.value)} />
              </div>
              <div>
                <label>Terminal ID (Seat Shuffle)</label>
                <input
                  value={terminalId}
                  onChange={(e) => setTerminalId(e.target.value)}
                  placeholder="Blank = canonical order"
                />
              </div>
            </div>
            <div style={{ marginTop: 14, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              <button className="primary" onClick={handleLaunchExam}>
                Assemble &amp; Launch Exam
              </button>
              <span className="sub">
                Bit-for-bit identical to the Python engine for any given 4-digit seed.
              </span>
            </div>
            {termError && <div className="err">{termError}</div>}
          </div>

          {paper && (
            <div className="card">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 10,
                  marginBottom: 14,
                }}
              >
                <div>
                  <strong>
                    Seed {paper.seed} · Terminal {paper.terminal_id ?? 'Canonical'} (
                    {paper.total_questions} Questions)
                  </strong>
                  <div className="mono">Paper SHA-256: {paper.paper_hash}</div>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {['ALL', 'Physics', 'Chemistry', 'Botany', 'Zoology'].map((s) => (
                    <button
                      key={s}
                      className="secondary"
                      onClick={() => setSubjectFilter(s)}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              {visibleQuestions.slice(0, 50).map((q, idx) => (
                <div className="q-card" key={q.id}>
                  <div className="q-meta">
                    <span className="badge">#{idx + 1}</span>
                    <span className="badge">{q.id}</span>
                    <span className="badge">{q.subject}</span>
                    <span className="badge">{q.difficulty}</span>
                    <span className="badge">{q.question_type}</span>
                  </div>
                  <div className="q-stem">{q.stem}</div>
                  <div className="opts">
                    {q.options.map((opt, oi) => (
                      <button
                        key={oi}
                        className={`opt ${answers[q.id] === oi ? 'selected' : ''}`}
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: oi }))}
                      >
                        {String.fromCharCode(65 + oi)}. {opt}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              {visibleQuestions.length > 50 && (
                <div className="sub">
                  Showing first 50 of {visibleQuestions.length} questions. Filter by subject to
                  view all 50 per section.
                </div>
              )}
            </div>
          )}
        </>
      )}

      {tab === 'auditor' && (
        <div className="card">
          <h3>Post-Exam Public Auditability</h3>
          <p className="sub">
            Re-run the deterministic generator with any 4-digit seed to verify blueprint quotas and
            the canonical paper SHA-256 hash.
          </p>
          <div className="grid">
            <div>
              <label>4-Digit Seed</label>
              <input
                value={auditSeed}
                maxLength={4}
                onChange={(e) => setAuditSeed(e.target.value)}
              />
            </div>
            <div>
              <label>Expected Paper SHA-256 (Optional)</label>
              <input
                value={auditExpectedHash}
                onChange={(e) => setAuditExpectedHash(e.target.value)}
                placeholder="Paste paper_hash"
              />
            </div>
          </div>
          <div style={{ marginTop: 14 }}>
            <button className="primary" onClick={handleAudit}>
              Verify Paper &amp; Blueprint
            </button>
          </div>
          {auditResult && (
            <div className={auditResult.valid && auditResult.hashMatch ? 'okbox' : 'err'}>
              Blueprint Valid: <strong>{String(auditResult.valid)}</strong> · Hash Match:{' '}
              <strong>{String(auditResult.hashMatch)}</strong> · Total:{' '}
              <strong>{auditResult.total}</strong>
              <div className="mono" style={{ marginTop: 6 }}>
                Paper SHA-256: {auditResult.paperHash}
              </div>
            </div>
          )}
        </div>
      )}
      </div>
    </>
  );
}
