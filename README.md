# Zero-Knowledge, Just-in-Time Exam Generation System (NEET MVP)

> **Live Browser Demo:** [https://niteshshail.github.io/jit-exam-mvp/](https://niteshshail.github.io/jit-exam-mvp/)

---

## The Problem: Why High-Stakes Exams Leak

In national entrance exams like **NEET** (taken by over 2 million students), a single question paper is usually finalized weeks before exam day. From that moment until the exam begins, the paper passes through dozens of human touchpoints—printers, warehouses, transport trucks, regional coordinators, and early digital downloads.

If **even one person** in that chain leaks a photo or file, the entire exam is compromised for millions of honest students.

---

## The Solution: Zero-Knowledge, Just-in-Time Assembly

Instead of creating *one* secret paper ahead of time and trying to guard it across the country, this system flips the model:

1. **No one knows the final exam until 5 minutes before it starts** — not the engineers who built the software, not the administrators, and not the exam centers.
2. **Every computer already holds a locked digital safe** containing thousands of vetted questions across every topic and difficulty level.
3. **At T-minus 5 minutes**, an independent public randomness service (**CURBy**, run by the University of Colorado at `random.colorado.edu`) broadcasts an unpredictable **4-digit number** (for example, `4829`).
4. **Students type that 4-digit code into their terminal twice.** Using a deterministic mathematical formula, every computer offline instantly picks the **exact same 200 questions**—in a different seat order per terminal to prevent copying.

Think of it like a **locked deck of 1,200 cards** sitting on every desk: nobody knows which 200 cards will be played until a public lottery ball drops 5 minutes before the bell rings.

![How a Zero-Knowledge Exam Prevents Leaks](docs/diagrams/how-it-works-steps.svg)

> Interactive HTML version: [how-it-works-steps.html](https://niteshshail.github.io/jit-exam-mvp/diagrams/how-it-works-steps.html)

---

## How It Works (6-Step Lifecycle)

| Step | Stage | What Happens |
|---|---|---|
| **1** | **Historical Tagging** | Past exam papers are analyzed and tagged by Subject (*Physics, Chemistry, Botany, Zoology*), Topic, Difficulty (*Easy, Medium, Hard*), and Type (*conceptual, numerical, assertion-reasoning*). |
| **2** | **Expanded Question Vault** | Using the official difficulty & topic blueprint, a large bank (1,000–5,000+ paper equivalents) is built so no single paper can be memorized in advance. |
| **3** | **Deterministic Engine** | A lightweight offline engine ensures that any 4-digit seed (e.g., `4829`) always selects the **exact same 200 questions** on every computer nationwide. |
| **4** | **Air-Gapped Pre-Load** | The encrypted vault (`AES-256-GCM`) and generator are pre-loaded onto center terminals before exam day—locked and unreadable until exam morning. |
| **5** | **T-Minus 5 Min Beacon** | Five minutes before start time, **CURBy** (`random.colorado.edu`) publishes a live, tamper-evident random pulse, mapped to a 4-digit code. |
| **6** | **Candidate Assembly & Audit** | Invigilators announce the 4-digit code; candidates type it twice to launch the exam. Post-exam, anyone can re-enter the same 4-digit code to verify fairness. |

### Key Benefits
- **Zero Insider Threat:** Even the developers who built the question bank cannot know which 200 questions will be chosen before T-minus 5 minutes.
- **Offline & Low-Bandwidth Resilient:** Centers don't need to download large encrypted papers on exam morning—only a 4-digit number is needed.
- **Open Public Auditability:** Anyone can plug the public 4-digit seed into the open-source auditor to verify the generated paper matches the official blueprint.

---

## Technical Architecture

![Zero-Knowledge Just-in-Time Exam Generation Architecture](docs/diagrams/system-architecture.svg)

> Interactive HTML version: [system-architecture.html](https://niteshshail.github.io/jit-exam-mvp/diagrams/system-architecture.html)

This repository includes **two** implementations that produce **bit-for-bit identical** exam papers for any 4-digit seed:
1. **Python FastAPI + Encrypted Vault (`src/`)** — AES-256-GCM encrypted question bank, SHA-256 Counter-DRBG generator, CURBy-RNG integration, CLI auditor, and local web UI.
2. **Browser-Only React/TypeScript App (`web/`)** — Uses WebCrypto `SHA-256` and deploys directly to **GitHub Pages**.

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
├── docs/diagrams/            # Non-tech Steps & Tech Architecture (HTML + SVG)
├── src/
│   ├── beacon.py             # CURBy-RNG (random.colorado.edu) fetcher + offline fallback
│   ├── crypto_bank.py        # PBKDF2 + AES-256-GCM encryption & fingerprinting
│   ├── prng_engine.py        # Deterministic SHA-256 Counter-DRBG + seat shuffler
│   ├── audit.py              # CLI post-exam verifier
│   └── server.py             # FastAPI backend
├── static/index.html         # Python-served 3-tab demo UI
├── web/                      # React + TypeScript + Vite GitHub Pages app
├── tests/test_engine.py      # Pytest suite
└── .github/workflows/        # CI + GitHub Pages deployment
```
