# Zero-Knowledge, Just-in-Time Exam Generation System (NEET MVP)

A proof-of-concept demonstrating how high-stakes exams can eliminate pre-exam leaks and human touchpoints by assembling deterministic, blueprint-matched papers **locally at T-minus 5 minutes** using **CURBy** (`random.colorado.edu`) quantum randomness.

Includes **both**:
1. **Python FastAPI + Encrypted Bank Demo** (`src/`) — AES-256-GCM encrypted question bank, SHA-256 Counter-DRBG paper generator, CURBy beacon integration, CLI auditor, and local web UI.
2. **Browser-Only React/TypeScript Demo** (`web/`) — Ready to deploy to **GitHub Pages** with WebCrypto SHA-256 PRNG that produces **bit-for-bit identical** papers to the Python engine.

---

## Architecture

```mermaid
flowchart LR
  A["Step 1-2: Blueprint & Encrypted Bank<br/>(AES-256-GCM, 1,200+ tagged Qs)"] --> B["Step 4: Air-Gapped Center Terminal<br/>(Bank locked until exam morning)"]
  C["Step 5: CURBy Quantum Beacon<br/>(random.colorado.edu @ T-5 min)"] -->|"512-bit pulse -> 4-digit seed"| D["Step 6: Candidate Double-Entry<br/>(e.g. 4829 + Terminal ID)"]
  B --> D
  D --> E["Step 3: Deterministic SHA-256 PRNG<br/>(200 Qs + optional seat shuffle)"]
  E --> F["Post-Exam Public Auditor<br/>(Seed -> exact paper SHA-256 & quotas)"]
```

### Security Model (Why Two-Layer Unlock?)
A 4-digit seed (`0000`–`9999`) has 10,000 combinations. If an offline bank were encrypted *only* by that 4-digit code, physical attackers could brute-force all 10,000 keys.
This MVP models a **two-layer unlock**:
1. **Center/Invigilator Key** (`NEET-CENTER-DEMO-KEY-2026` in the demo) decrypts `data/sample_bank.enc` into terminal memory on exam morning.
2. **CURBy 4-Digit Public Seed** is entered 5 minutes before start time to deterministically select the 200-question exam from the unlocked pool.

---

## 1. Run the Python (FastAPI + Web UI) Demo

```bash
# 1. Create & activate virtual environment
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
source .venv/bin/activate

# 2. Install dependencies
pip install -r requirements.txt

# 3. (Optional) Regenerate synthetic bank (default: 6x = 1,200 questions)
python data/generate_bank.py --multiplier 6

# 4. Start the local server
uvicorn src.server:app --reload --port 8000
```

Open **http://127.0.0.1:8000** in your browser.

### Run the Post-Exam CLI Auditor & Tests
```bash
python src/audit.py --seed 4829
pytest -v
```

---

## 2. Run or Deploy the React/TypeScript GitHub Pages Demo

```bash
cd web
npm install
npm run dev
```

To build for static hosting:
```bash
npm run build
```

When pushed to GitHub (`main` branch), `.github/workflows/deploy-pages.yml` automatically builds `web/` and publishes it to **GitHub Pages** (enable **Settings → Pages → Source: GitHub Actions** in your repo).

---

## Repository Structure

```text
jit-exam-mvp/
├── data/
│   ├── blueprint_neet.json   # Official-style NEET quotas (200 Qs across 4 subjects)
│   ├── generate_bank.py      # Synthetic copyright-safe bank + AES-256-GCM bundler
│   ├── sample_bank.json      # 1,200 tagged synthetic questions
│   └── sample_bank.enc       # AES-256-GCM encrypted bank envelope
├── src/
│   ├── beacon.py             # CURBy (random.colorado.edu) fetcher + offline fallback
│   ├── crypto_bank.py        # PBKDF2 + AES-256-GCM encryption & fingerprinting
│   ├── prng_engine.py        # Deterministic SHA-256 Counter-DRBG + seat shuffler
│   ├── audit.py              # CLI post-exam verifier
│   └── server.py             # FastAPI backend
├── static/index.html         # Python-served 3-tab demo UI
├── web/                      # React + TypeScript + Vite GitHub Pages app
├── tests/test_engine.py      # Pytest suite
└── .github/workflows/        # CI + GitHub Pages deployment
```
