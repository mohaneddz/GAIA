# EIR Roadmap (formerly GAIA)

EIR evolved from a 6-hour hackathon prototype ("GAIA / AI4HEALTH") into a cohesive, model-backed medical AI desktop workspace. Every primary view is backed by real local ONNX inference, logistic risk scoring, synthetic signal math, SQLite persistence, or the server-side Groq assistant.

## Core Principles

- **Unified clinical workspaces.** Five imaging classifiers share one illustrated Medical Imaging hub (`Imaging.tsx` + `ClassifierWorkbench.tsx`); ECG & EEG share one Signal Analysis studio (`Signals.tsx`); Heart & Stroke share one Risk Prediction workspace (`Risk.tsx` + `RiskCalculator.tsx`).
- **Honest evaluation & scientific restraint.** Held-out test metrics, confusion matrices, calibration plots, and per-class weak spots are surfaced explicitly and distinguished from single-case prediction probabilities. Synthetic signals and planned integrations are clearly badged.
- **Local-first privacy.** Vision ONNX models, logistic risk calculators, and patient SQLite records run completely on-device.

## Completed Milestones

1. **Vision models (done):** Five MobileNetV3-Small ONNX classifiers with exact CAM attention attribution (`brain`, `pneumonia`, `breast`, `blood`, `skin`).
2. **Risk models (done):** Heart disease & stroke L2-regularized logistic regression calculators with exact log-odds factor decomposition and test-set calibration curves.
3. **Patients & history (done):** Local SQLite store for patient demographics, clinical notes, and server-verified saved analyses with flagging and JSON backup export.
4. **EIR Rebrand & Complete Redesign (done):** Full transition from GAIA to **EIR — Intelligence for Life** with custom vector emblem, Tauri desktop icons, 14 bespoke WebP anatomical/specialty illustrations, Manrope + Inter typography, Ivory-Indigo-Violet design system (Light + optional Dark mode), `Ctrl+K` Command Palette, contextual EIR Assistant, categorized Settings, and removal of legacy static hackathon stubs.

## Next Milestones

5. **Tauri Python sidecar packaging:** Bundle or launch `server/app.py` automatically from Tauri for one-click standalone desktop distribution.
6. **Clinical report generation:** Export structured PDF summaries from saved patient imaging & risk analyses (with optional EIR Assistant drafting).
7. **Real physiological file parsers:** Add EDF/WFDB importers for real clinical EEG/ECG recordings alongside the existing CSV/TXT inspector.
