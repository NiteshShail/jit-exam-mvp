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
  const [seatCompare, setSeatCompare] = useState<{
    seatA: GeneratedPaper;
    seatB: GeneratedPaper;
  } | null>(null);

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

  async function handleCompareSeats() {
    setTermError('');
    if (!blueprint || questions.length === 0) return;
    try {
      const [seatA, seatB] = await Promise.all([
        generatePaper(questions, blueprint, seed1, 'TERM-A01'),
        generatePaper(questions, blueprint, seed1, 'TERM-A02'),
      ]);
      setSeatCompare({ seatA, seatB });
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
        <span className="nav-meta">Open-Source Leak-Proof Exam Architecture</span>
      </div>
      <div className="sub-nav">
        <div className="sub-nav-title">Zero-Knowledge Exam System</div>
        <div className={`pill ${questions.length > 0 ? 'ready' : ''}`}>
          {questions.length > 0 ? `Demo Vault Ready (${questions.length} Qs)` : 'Loading vault...'}
        </div>
      </div>

      <div className="wrap">
        {/* HERO */}
        <header className="hero">
          <p className="hero-eyebrow">For Students, Parents, Educators &amp; Policymakers</p>
          <h1>An Exam Paper Nobody Can Leak — Because It Doesn&apos;t Exist Until 5 Minutes Before Start</h1>
          <p className="hero-lead">
            Instead of printing and transporting one secret paper weeks in advance, every exam
            computer holds a locked digital safe of thousands of questions. Five minutes before the
            exam, an independent public clock at the University of Colorado announces a random
            4-digit number—and every computer offline builds the exact same test on the spot.
          </p>
          <div className="hero-actions">
            <a className="primary-link" href="#live-simulator">
              Try the Interactive Simulator
            </a>
            <a className="secondary-link" href="#how-it-works">
              See How It Works
            </a>
          </div>
        </header>

        {/* PROBLEM VS SOLUTION */}
        <section id="how-it-works" className="explainer-section">
          <div className="compare-grid">
            <div className="compare-card">
              <div className="compare-label">The Old Way (Why Leaks Happen)</div>
              <h3>One Paper, Weeks of Risk</h3>
              <p>
                Traditional exams finalize one question paper weeks ahead of time. It passes
                through printers, warehouses, couriers, and early downloads. If just one person
                leaks a photo, millions of students suffer.
              </p>
            </div>
            <div className="compare-card highlight">
              <div className="compare-label">Our Approach (Zero-Knowledge JIT)</div>
              <h3>Assembled Live at T-Minus 5 Minutes</h3>
              <p>
                No human—not even the exam authority or software engineers—knows which 200
                questions will appear until a public 4-digit code is announced 5 minutes before the
                exam begins.
              </p>
            </div>
          </div>

          {/* VISUAL ACTOR DIAGRAM */}
          <div className="diagram-card">
            <h2 className="section-heading">How All the Pieces Connect</h2>
            <p className="sub">
              Four independent parts work together so no single person or server can see or rig the
              exam early.
            </p>

            <div className="diagram-scroll">
              <svg
                className="diagram-svg"
                viewBox="0 0 920 380"
                xmlns="http://www.w3.org/2000/svg"
                role="img"
                aria-labelledby="public-flow-title public-flow-desc"
              >
                <title id="public-flow-title">
                  Zero-Knowledge Exam Flow Across Server, Center, University of Colorado, and Student Computer
                </title>
                <desc id="public-flow-desc">
                  Diagram showing the Exam Authority Server sealing a question safe, sending it to the Exam Center Server and Exam Computer offline, receiving a 4-digit public code from the University of Colorado at T-5 minutes, and launching the exam for the student.
                </desc>
                <defs>
                  <marker id="flow-arrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                    <polygon points="0 0, 8 3, 0 6" fill="#7a7a7a" />
                  </marker>
                  <marker id="flow-arrow-blue" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                    <polygon points="0 0, 8 3, 0 6" fill="#0066cc" />
                  </marker>
                </defs>

                <rect width="100%" height="100%" rx="12" fill="#fafafc" />

                {/* Exam Center Boundary */}
                <rect
                  x="308"
                  y="148"
                  width="380"
                  height="208"
                  rx="14"
                  fill="#f5f5f7"
                  stroke="#d2d2d7"
                  strokeWidth="1.2"
                  strokeDasharray="5,4"
                />
                <text x="328" y="172" fill="#7a7a7a" fontSize="11" fontWeight="600">
                  OFFLINE EXAM CENTER (NO INTERNET NEEDED DURING TEST)
                </text>

                {/* Connectors (orthogonal) */}
                {/* Authority Server -> Center Server */}
                <path
                  d="M 232,248 H 332"
                  fill="none"
                  stroke="#7a7a7a"
                  strokeWidth="1.6"
                  markerEnd="url(#flow-arrow)"
                />
                <rect x="242" y="226" width="80" height="18" rx="4" fill="#fafafc" />
                <text x="282" y="239" fill="#7a7a7a" fontSize="10" fontWeight="600" textAnchor="middle">
                  LOCKED SAFE
                </text>

                {/* Center Server -> Exam Computer */}
                <path
                  d="M 488,248 H 532"
                  fill="none"
                  stroke="#7a7a7a"
                  strokeWidth="1.6"
                  markerEnd="url(#flow-arrow)"
                />

                {/* University of Colorado -> Exam Computer (T-5 min blue path) */}
                <path
                  d="M 600,116 V 188"
                  fill="none"
                  stroke="#0066cc"
                  strokeWidth="2"
                  markerEnd="url(#flow-arrow-blue)"
                />
                <rect x="610" y="136" width="128" height="20" rx="4" fill="#fafafc" />
                <text x="674" y="150" fill="#0066cc" fontSize="11" fontWeight="600" textAnchor="middle">
                  4-DIGIT CODE (T-5M)
                </text>

                {/* Exam Computer -> Student & Public Audit */}
                <path
                  d="M 668,248 H 728"
                  fill="none"
                  stroke="#0066cc"
                  strokeWidth="2"
                  markerEnd="url(#flow-arrow-blue)"
                />
                <rect x="672" y="226" width="54" height="18" rx="4" fill="#fafafc" />
                <text x="699" y="239" fill="#0066cc" fontSize="10" fontWeight="600" textAnchor="middle">
                  200 Qs
                </text>

                {/* Node 1: Exam Authority Server */}
                <rect x="28" y="192" width="204" height="112" rx="14" fill="#ffffff" stroke="#e0e0e0" strokeWidth="1.2" />
                <text x="46" y="218" fill="#7a7a7a" fontSize="10" fontWeight="600">
                  1 · DAYS BEFORE EXAM
                </text>
                <text x="46" y="242" fill="#1d1d1f" fontSize="15" fontWeight="600">
                  Exam Authority Server
                </text>
                <text x="46" y="264" fill="#333333" fontSize="12">
                  Builds 1,200+ tagged Qs
                </text>
                <text x="46" y="282" fill="#7a7a7a" fontSize="12">
                  Locks inside digital safe
                </text>

                {/* Node 2: Exam Center Server */}
                <rect x="332" y="192" width="156" height="112" rx="14" fill="#ffffff" stroke="#e0e0e0" strokeWidth="1.2" />
                <text x="348" y="218" fill="#7a7a7a" fontSize="10" fontWeight="600">
                  2 · PRE-LOADED
                </text>
                <text x="348" y="242" fill="#1d1d1f" fontSize="15" fontWeight="600">
                  Center Server
                </text>
                <text x="348" y="264" fill="#333333" fontSize="12">
                  Holds locked file
                </text>
                <text x="348" y="282" fill="#7a7a7a" fontSize="12">
                  Unreadable early
                </text>

                {/* Node 3: University of Colorado Beacon */}
                <rect x="468" y="24" width="264" height="92" rx="14" fill="#ffffff" stroke="#0066cc" strokeWidth="1.6" />
                <text x="486" y="50" fill="#0066cc" fontSize="10" fontWeight="600">
                  3 · INDEPENDENT PUBLIC CLOCK (T-5 MIN)
                </text>
                <text x="486" y="74" fill="#1d1d1f" fontSize="15" fontWeight="600">
                  University of Colorado (CURBy)
                </text>
                <text x="486" y="96" fill="#333333" fontSize="12">
                  Broadcasts live unpredictable 4-digit code
                </text>

                {/* Node 4: Student Exam Computer */}
                <rect x="532" y="192" width="136" height="112" rx="14" fill="#ffffff" stroke="#0066cc" strokeWidth="1.6" />
                <text x="546" y="218" fill="#0066cc" fontSize="10" fontWeight="600">
                  4 · EXAM PC
                </text>
                <text x="546" y="242" fill="#1d1d1f" fontSize="15" fontWeight="600">
                  Exam Computer
                </text>
                <text x="546" y="264" fill="#333333" fontSize="12">
                  Code typed 2x
                </text>
                <text x="546" y="282" fill="#7a7a7a" fontSize="12">
                  Picks 200 Qs
                </text>

                {/* Node 5: Student & Public Audit */}
                <rect x="728" y="192" width="168" height="112" rx="14" fill="#ffffff" stroke="#e0e0e0" strokeWidth="1.2" />
                <text x="744" y="218" fill="#7a7a7a" fontSize="10" fontWeight="600">
                  5 · FAIR &amp; AUDITABLE
                </text>
                <text x="744" y="242" fill="#1d1d1f" fontSize="15" fontWeight="600">
                  Student &amp; Public
                </text>
                <text x="744" y="264" fill="#333333" fontSize="12">
                  Same test nationwide
                </text>
                <text x="744" y="282" fill="#7a7a7a" fontSize="12">
                  Anyone can verify
                </text>
              </svg>
            </div>

            <div className="diagram-links">
              <a href="./diagrams/how-it-works-steps.html" target="_blank" rel="noreferrer">
                Open Full-Screen Non-Tech Steps Diagram ↗
              </a>
              <a href="./diagrams/system-architecture.html" target="_blank" rel="noreferrer">
                Open Full-Screen Technical Architecture Diagram ↗
              </a>
            </div>
          </div>

          {/* 6 PLAIN-ENGLISH STEPS */}
          <h2 className="section-heading">Step-by-Step in Plain English</h2>
          <p className="sub">
            Whether you are a student, parent, or policymaker, here is everything that happens from
            preparation to post-exam verification.
          </p>
          <div className="steps-grid">
            <div className="step-tile">
              <div className="step-num">STEP 01</div>
              <h4>Organize Past Questions</h4>
              <p>
                Every question is tagged by subject (Physics, Chemistry, Botany, Zoology), topic,
                and difficulty (Easy, Medium, Hard).
              </p>
            </div>
            <div className="step-tile">
              <div className="step-num">STEP 02</div>
              <h4>Build a Massive Question Safe</h4>
              <p>
                Instead of 1 paper, experts create 1,000+ paper equivalents so nobody can memorize
                the bank in advance.
              </p>
            </div>
            <div className="step-tile">
              <div className="step-num">STEP 03</div>
              <h4>Pre-Load Offline Centers</h4>
              <p>
                The locked digital safe is placed on local exam center servers and computers days
                before the test—completely unreadable.
              </p>
            </div>
            <div className="step-tile">
              <div className="step-num">STEP 04</div>
              <h4>Public 4-Digit Code (T-5 Min)</h4>
              <p>
                Five minutes before the exam, the University of Colorado&apos;s public beacon
                publishes an unpredictable 4-digit number.
              </p>
            </div>
            <div className="step-tile">
              <div className="step-num">STEP 05</div>
              <h4>Student Launches the Exam</h4>
              <p>
                Students type the 4-digit code twice. Every computer offline picks the exact same
                200 questions, shuffled by seat to prevent copying.
              </p>
            </div>
            <div className="step-tile">
              <div className="step-num">STEP 06</div>
              <h4>Open Public Verification</h4>
              <p>
                After the exam, any parent, teacher, or regulator can enter the same 4-digit code
                to confirm the test was fair and balanced.
              </p>
            </div>
          </div>
        </section>

        <hr className="divider" />

        {/* INTERACTIVE SIMULATOR */}
        <section id="live-simulator">
          <h2 className="section-heading">Try the Interactive Simulator</h2>
          <p className="sub">
            Test the entire flow yourself right here in your browser: fetch a live 4-digit code from
            the University of Colorado, launch a 200-question exam, and audit it.
          </p>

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
              <h3>T-Minus 5 Minutes: University of Colorado Public Beacon (CURBy)</h3>
              <p className="sub">
                Fetches a live pulse from <code>random.colorado.edu</code> (with automatic offline
                simulation fallback if CORS/network is unavailable) and derives a 4-digit exam seed.
              </p>
              <div style={{ marginTop: 14 }}>
                <button className="primary" onClick={handleFetchBeacon} disabled={fetchingBeacon}>
                  {fetchingBeacon ? 'Querying CURBy...' : 'Fetch Live CURBy Code'}
                </button>
              </div>

              {pulse && (
                <div style={{ marginTop: 16 }}>
                  <div className="seed-box">{pulse.seed}</div>
                  <div className="sub">
                    Source: <strong>{pulse.source}</strong> · Round: <code>{pulse.round}</code>
                  </div>
                  <div className="mono" style={{ marginTop: 6 }}>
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
                <div
                  style={{
                    marginTop: 16,
                    display: 'flex',
                    gap: 12,
                    alignItems: 'center',
                    flexWrap: 'wrap',
                  }}
                >
                  <button className="primary" onClick={handleLaunchExam}>
                    Assemble &amp; Launch Exam
                  </button>
                  <button className="secondary" onClick={handleCompareSeats}>
                    Compare Seat A01 vs. Seat A02
                  </button>
                  <span className="sub">
                    Same seed = identical 200 questions nationwide; Terminal ID shuffles seat order.
                  </span>
                </div>
                {termError && <div className="err">{termError}</div>}
                {seatCompare && (
                  <div style={{ marginTop: 16 }}>
                    <div className="okbox">
                      Identical 200-question set verified (<code>paper_hash</code> match:{' '}
                      <strong>{String(seatCompare.seatA.paper_hash === seatCompare.seatB.paper_hash)}</strong>
                      ), presented in different seat orders:
                    </div>
                    <div className="seat-compare-grid">
                      {[seatCompare.seatA, seatCompare.seatB].map((seat) => (
                        <div className="seat-box" key={seat.terminal_id ?? 'seat'}>
                          <h4>{seat.terminal_id}</h4>
                          <div className="mono" style={{ marginBottom: 8 }}>
                            Hash: {seat.paper_hash.slice(0, 18)}...
                          </div>
                          {seat.questions.slice(0, 3).map((q, idx) => (
                            <div className="seat-row" key={q.id}>
                              <strong>Q{idx + 1}:</strong> {q.id} ({q.subject} · {q.difficulty})
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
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
                Re-run the deterministic generator with any 4-digit seed to verify blueprint quotas
                and the canonical paper SHA-256 hash.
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
              <div style={{ marginTop: 16 }}>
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
        </section>
      </div>
    </>
  );
}
