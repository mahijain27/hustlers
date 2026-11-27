---
title: RxGuard ML
emoji: 💊
colorFrom: green
colorTo: yellow
sdk: docker
app_port: 7860
pinned: false
---

# RxGuard ML Service

Mahi Jain's five prescription models (OCR → NER → spelling correction → drug
validation → drug interaction) behind one HTTP API, used by the RxGuard backend.

| Endpoint | What it does |
|---|---|
| `GET /` | Health check + database sizes |
| `POST /analyze` | raw image bytes (`Content-Type: image/jpeg`) → medicines, doses, interactions, risk score |
| `GET /search?q=` | brand/generic suggestions |
| `POST /interactions` | `{"drugs": ["Warfarin","Aspirin"]}` → pairwise severity |

Optional env vars: `ML_API_KEY` (shared secret, sent as `x-api-key`),
`USE_TROCR` (default `true` in the Docker image): after EasyOCR finds the text
lines, each line EasyOCR was unsure about is cropped and read again by TrOCR
(`TROCR_MODEL`, default `microsoft/trocr-base-handwritten`). Both readings go
through NER → correction → validation. Tuning: `TROCR_MAX_LINES` (24),
`TROCR_BATCH` (6), `TROCR_BUDGET_S` (18 s), `TROCR_SKIP_CONF` (0.85).
`MAX_IMAGE_SIDE` (default 1600).

Handwriting accuracy is limited by the base TrOCR model, which was trained on
English handwriting, not Indian doctors' prescriptions. It improves once it is
fine-tuned on a large set of labelled handwritten prescriptions. Until then,
pharmacists and doctors can correct the list with **Edit medicines** in the app.

Drug data lives in `data/` (90 generics, ~75 Indian brand names, ~65 known
interactions). It is reference data for a student project, **not** a clinical tool.
