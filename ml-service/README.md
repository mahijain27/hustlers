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
| `POST /analyze` | multipart `image` → medicines, doses, interactions, risk score |
| `POST /interactions` | `{"drugs": ["Warfarin","Aspirin"]}` → pairwise severity |

Optional env vars: `ML_API_KEY` (shared secret, sent as `x-api-key`),
`USE_TROCR=true` (also run TrOCR), `MAX_IMAGE_SIDE` (default 1800).

Drug data lives in `data/` (90 generics, ~75 Indian brand names, ~65 known
interactions). It is reference data for a student project, **not** a clinical tool.
