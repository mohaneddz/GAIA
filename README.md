![GAIA cover](screenshots/cover.avif)

<h1 style="font-family: Manrope, Inter, Arial, sans-serif; font-size: 36px; color: #4349DF; display: flex; align-items: center; gap: 12px; border-bottom: 3px solid #7C5CFF; padding-bottom: 10px;">
  <img src="public/assets/eir/eir-app-icon.png" alt="EIR Icon" style="height: 54px; width: 54px; object-fit: contain; border-radius: 12px;">
  EIR | Intelligence for Life
</h1>

**EIR** (formerly GAIA) is a local-first medical AI desktop workspace built with **Tauri 2 + React + TypeScript + Vite** and a **Python / Flask / ONNX Runtime** local inference server. Named after the Norse figure associated with healing, EIR unifies patient records, multi-modality medical image classification, cardiovascular risk scoring, physiological signal inspection, and a conversational clinical assistant inside one cohesive clinical interface.

> **Research Prototype Disclaimer:** EIR is an AI-assisted medical research and decision-support prototype. It is **not** a clinically validated autonomous diagnostic system and is not FDA-cleared, CE-marked, or HIPAA-certified.

---

## Tech Stack

![Tauri](https://img.shields.io/badge/Tauri_2-24C8DB?style=for-the-badge&logo=tauri&logoColor=white)
![React](https://img.shields.io/badge/React_18-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Vite](https://img.shields.io/badge/Vite_6-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)
![Flask](https://img.shields.io/badge/Flask-000000?style=for-the-badge&logo=flask)
![ONNX Runtime](https://img.shields.io/badge/ONNX_Runtime-005CED?style=for-the-badge&logo=onnx&logoColor=white)

---

## Application Architecture

```text
React + Tauri 2 Workspace (Vite, port 1420)      Flask Local Server (server/, port 5600)
  Dashboard (/) ────────────────────────────────► GET  /api/stats, /api/analyses, /api/patients
  Patient Management (/patients) ───────────────► CRUD /api/patients, /api/analyses (SQLite)
  Signal Analysis (/signals) ───────────────────► GET  /api/ecg, /api/eeg (synthetic + CSV viewer)
  Medical Imaging (/imaging) ───────────────────► POST /api/models/<id>/predict (ONNX + CAM)
  Risk Prediction (/risk) ──────────────────────► POST /api/risk/<id>/predict (logistic log-odds)
  EIR Assistant (/assistant) ───────────────────► POST /api/chat (Groq proxy w/ optional context)
  Model Registry (/models) ─────────────────────► GET  /api/models, /api/risk (cards & matrices)
  Reports & History (/history) ─────────────────► GET/DELETE /api/analyses
  Settings (/settings) ─────────────────────────► Local profile, appearance, server health, JSON export
```

### Directory Layout

```text
src/
  components/eir/       EIR design-system primitives (AppShell, EirLogo, HeroBanner, StatCard, StatusBadge, CommandPalette)
  components/vision/    Shared ClassifierWorkbench (upload, side-by-side CAM heatmap, metrics) & ConfusionMatrix
  components/risk/      Shared RiskCalculator (arc gauge, log-odds factor decomposition, calibration plot)
  components/records/   PatientForm, AnalysisList, SaveAnalysis
  context/              EirContext (persisted clinician profile, Light/Dark/System theme, accent, density, live server health)
  routes/               Home, Patients, Signals, Imaging, Risk, Chat (EIR Assistant), Models, History, Settings
  lib/                  Typed API clients for vision, risk, signals, and SQLite records
public/assets/eir/      Optimized WebP anatomical & specialty illustrations + EIR SVG/PNG brand marks
server/                 Flask API, ONNX inference, logistic risk scoring, synthetic ECG/EEG generators, SQLite store, pytest suite
server/models/          5 trained MobileNetV3-Small ONNX models + model cards + held-out test samples + 2 JSON risk models
src-tauri/              Tauri v2 desktop shell, custom frameless window controls, EIR icons
```

---

## Visual Identity & Illustration Library

- **Theme:** Light mode primary (`Ivory #F6F8FF`, `Lilac #C7C9FF`, frosted translucent surfaces) with dark deep-indigo (`Abyss #0B0F24`, `Indigo #2B31A8`, `Violet #7C5CFF`, `Azure #4DA8FF`) reserved for illustrated hero banners and feature portals; optional Dark & System themes in Settings.
- **Typography:** `Manrope` for display headings, metrics, and brand wordmark + `Inter` for clinical UI copy and tables.
- **Bespoke Assets (`public/assets/eir/`):** 14 optimized WebP illustrations (`hero-anatomy-heart`, `hero-signals`, `hero-imaging`, `hero-models`, `hero-settings`, `card-ecg`, `card-eeg`, `card-lungs`, `card-assistant-wave`, `modality-mri`, `modality-xray`, `modality-ultrasound`, `modality-blood`, `modality-skin`), vector `eir-logo.svg`, and full Tauri desktop icon bundle in `src-tauri/icons/`.

---

## Implemented Models & Honest Evaluation Metrics

### Imaging Classifiers (MobileNetV3-Small, ONNX + Exact CAM)

Each classifier runs locally via `onnxruntime` (~3.7 MB per model) with a global-average-pool linear head producing exact Class Activation Maps (CAM) as spatial **model attention attribution** visualizations (not confirmed lesion segmentation).

| Modality | Dataset | Classes | Test Images | Accuracy | Balanced Acc. | ROC AUC |
| --- | --- | --- | --- | --- | --- | --- |
| **Brain MRI** | Brain Tumor Classification (MRI) | 4 | 394 | 83.5% | 83.8% | 0.951 |
| **Chest X-ray** | PneumoniaMNIST (128 px) | 2 | 624 | 93.8% | 91.8% | 0.990 |
| **Breast Ultrasound** | BreastMNIST (128 px) | 2 | 156 | 87.8% | 83.4% | 0.897 |
| **Blood Cell** | BloodMNIST (28 px) | 8 | 3,421 | 97.7% | 97.6% | 0.998 |
| **Skin Lesion** | DermaMNIST (64 px, HAM10000) | 7 | 2,005 | 82.2% | 77.3% | 0.936 |

All metrics are measured on each dataset's held-out test split. Known per-class caveats (e.g., Brain MRI glioma recall 36% on the separately collected test folder, paediatric-only chest X-ray training cohort, HAM10000 melanoma recall 66%, 28 px blood cell resolution) are documented directly in each modality's **Use & Limits** tab.

### Risk Prediction Models (L2-Regularized Logistic Regression)

| Model | Dataset | Inputs | Test Patients | ROC AUC | Brier | Sensitivity / Specificity |
| --- | --- | --- | --- | --- | --- | --- |
| **Heart Disease Risk** | Heart Failure Prediction (918 patients) | 11 | 184 | 0.948 | 0.098 | 87% / 85% at 43.0% |
| **Stroke Risk** | Stroke Prediction Dataset (5,110 records) | 7 | 1,022 | 0.800 | 0.043 | 66% / 75% at 5.5% |

Both models run directly from exported JSON coefficients without scikit-learn and report exact per-feature log-odds contributions relative to the dataset average patient, alongside held-out calibration scatter plots.

### Signals, Records, and EIR Assistant

- **Signal Analysis (`/signals`):** Streams 9-lead synthetic ECG and 12-channel synthetic EEG windows from `/api/ecg` & `/api/eeg` with interactive generator parameters (`hr`, `hrv`, `duration`), measured R-peak vitals (`heartRate`, `rrMeanMs`, `rrStdMs`, `beatCount`), Hann-windowed FFT spectral band powers (Delta-Gamma), session snapshots, and an in-browser CSV/TXT waveform inspector, clearly badged as synthetic rather than clinical diagnosis.
- **Patients & History (`/patients`, `/history`):** Stored locally in SQLite (`server/data/eir.sqlite3` or existing `gaia.sqlite3`; override with `EIR_DB` / `GAIA_DB`). Server-side summary derivation and attention flagging.
- **EIR Assistant (`/assistant`):** Server-side Groq chat proxy (`POST /api/chat`) supporting optional linked patient demographics, notes, and saved analysis results as context.

---

## Remaining Limitations

- **Server lifecycle:** The Tauri shell does not spawn the Python Flask process automatically; run `python server/app.py` alongside `pnpm dev` / `pnpm start`.
- **Synthetic signals:** `/api/ecg` and `/api/eeg` use synthetic generators (adapted from AI4health); hardware bedside monitor streaming is not implemented.
- **Clinical connectors:** EHR/FHIR and PACS/DICOM integrations shown in Settings are roadmap placeholders and explicitly badged as *Planned*.
- **Regulatory scope:** Not validated for autonomous clinical diagnosis or PHI storage without institutional controls.

---

## Getting Started

### 1. Start the Local Inference Server

```bash
cd server
python -m venv .venv
source .venv/Scripts/activate   # Windows Git Bash (.venv/bin/activate on macOS/Linux)
pip install -r requirements.txt
python app.py                   # listens on http://127.0.0.1:5600
```

To enable **EIR Assistant**, add a Groq key to `server/.env`:

```env
GROQ_API_KEY=your-key
```

### 2. Start the EIR Frontend / Desktop App

```bash
pnpm install
pnpm dev          # web preview at http://localhost:1420
pnpm start        # Tauri desktop app (pnpm tauri dev)
```

### 3. Run Verification Checks

```bash
pnpm build                      # TypeScript + Vite production build
cd server && python -m pytest   # 85 backend API & model tests
```
