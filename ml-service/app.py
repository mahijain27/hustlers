"""
RxGuard ML Service
------------------
Wraps the five prescription models (OCR -> NER -> Correction -> Validation ->
Interaction) behind one HTTP endpoint so the Node backend can call it.

The model files in ./models are used unchanged. This file only:
  * loads them once at start-up,
  * adds light image resizing + a raw-image OCR fallback for phone photos,
  * adds a dictionary pass (generic names + common Indian brands) so medicines
    without an "mg" next to them (e.g. "Tab Dolo 650") are still found,
  * shapes the result as JSON.
"""
import os
import io
import re
import time
import logging
import tempfile
import itertools
from pathlib import Path
from typing import Dict, List

# Model code uses relative paths like ./data/... — run from this folder.
BASE_DIR = Path(__file__).resolve().parent
os.chdir(BASE_DIR)

import cv2
import numpy as np
import pandas as pd
from PIL import Image, ImageOps
from fastapi import FastAPI, File, UploadFile, HTTPException, Header
from fastapi.middleware.cors import CORSMiddleware
from rapidfuzz import fuzz, process

from models.ocr_model import OCRModel
from models.ner_model import MedicineExtractionModel
from models.correction_model import MedicineCorrectionModel
from models.drug_validation_model import DrugValidationModel
from models.drug_interaction_model import DrugInteractionModel

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("rxguard-ml")

USE_TROCR = os.getenv("USE_TROCR", "false").lower() == "true"
API_KEY = os.getenv("ML_API_KEY", "")  # optional shared secret with the Node backend
MAX_SIDE = int(os.getenv("MAX_IMAGE_SIDE", "1800"))

# ---------------------------------------------------------------------------
# Load models once
# ---------------------------------------------------------------------------
t0 = time.time()
DRUG_DB = pd.read_csv("data/drugs_database.csv")
BRANDS = pd.read_csv("data/brand_aliases.csv")
BRAND_MAP: Dict[str, List[str]] = {
    str(r.brand).lower(): str(r.generics).split("|") for r in BRANDS.itertuples()
}

ocr = OCRModel(use_easy_ocr=True, use_transformer_ocr=USE_TROCR)
ner = MedicineExtractionModel()
corrector = MedicineCorrectionModel(medicine_database=DRUG_DB[["name", "category"]])
validator = DrugValidationModel(database_path="data/drugs_database.csv")
interactions = DrugInteractionModel(database_path="data/interactions_database.csv")
train_info = interactions.train_from_database(DRUG_DB)
log.info("Models ready in %.1fs (interaction training: %s)", time.time() - t0, train_info.get("status"))

GENERIC_NAMES = DRUG_DB["name"].tolist()
DICT_TERMS = {n.lower(): [n] for n in GENERIC_NAMES}
DICT_TERMS.update({b: g for b, g in BRAND_MAP.items()})
# Words that look like drugs to a fuzzy matcher but are prescription boilerplate
STOPWORDS = {
    "tab", "tabs", "tablet", "cap", "caps", "capsule", "syp", "syrup", "inj", "injection",
    "after", "before", "food", "meal", "meals", "daily", "days", "once", "twice", "morning",
    "night", "dose", "doctor", "patient", "name", "age", "date", "clinic", "hospital", "sign",
    "signature", "mobile", "address", "regd", "reg", "with", "water", "take", "times", "week",
}


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
def _prepare_image(raw: bytes) -> str:
    """Fix phone rotation, downscale huge photos, save to a temp JPEG path."""
    img = Image.open(io.BytesIO(raw))
    img = ImageOps.exif_transpose(img).convert("RGB")
    w, h = img.size
    scale = min(1.0, MAX_SIDE / max(w, h))
    if scale < 1.0:
        img = img.resize((int(w * scale), int(h * scale)), Image.LANCZOS)
    fd, path = tempfile.mkstemp(suffix=".jpg")
    os.close(fd)
    img.save(path, quality=92)
    return path


def _rows_from_boxes(dets) -> List[str]:
    """Group EasyOCR word boxes into visual lines (same row = overlapping y-centre)."""
    items = []
    for box, txt, conf in dets:
        ys = [p[1] for p in box]; xs = [p[0] for p in box]
        items.append(((min(ys) + max(ys)) / 2, max(ys) - min(ys), min(xs), txt))
    items.sort()
    rows: List[List] = []
    for yc, h, x, txt in items:
        if rows and abs(rows[-1][0][0] - yc) < max(12, 0.6 * h):
            rows[-1].append((yc, h, x, txt))
        else:
            rows.append([(yc, h, x, txt)])
    return [" ".join(t for _, _, _, t in sorted(r, key=lambda i: i[2])) for r in rows]


def _easyocr_rows(img_rgb) -> Dict:
    dets = ocr.easy_ocr_reader.readtext(img_rgb)
    lines = _rows_from_boxes(dets)
    conf = float(np.mean([d[2] for d in dets])) if dets else 0.0
    return {"text": "\n".join(lines), "lines": lines, "confidence": conf}


def _run_ocr(path: str) -> Dict:
    """Mahi's OCR model: her preprocessing + EasyOCR reader (and TrOCR if enabled).
    Word boxes are regrouped into lines so dose/frequency stay with their medicine.
    If her fixed-threshold binarisation wipes out a phone photo, retry on greyscale."""
    enhanced, _colour, pil_image = ocr.preprocess_image(path)
    best = {**_easyocr_rows(enhanced), "method": "EasyOCR"}

    if len(re.sub(r"\W", "", best["text"])) < 25:
        gray = cv2.cvtColor(cv2.imread(path), cv2.COLOR_BGR2GRAY)
        gray = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8)).apply(gray)
        fb = _easyocr_rows(cv2.cvtColor(gray, cv2.COLOR_GRAY2RGB))
        if len(fb["text"]) > len(best["text"]):
            best = {**fb, "method": "EasyOCR (raw image fallback)"}

    if USE_TROCR:
        tr = ocr.extract_text_trocr(pil_image)
        if tr["confidence"] > best["confidence"] and len(tr["text"]) > len(best["text"]):
            best = {"text": tr["text"], "lines": [tr["text"]], "confidence": tr["confidence"], "method": "TrOCR"}
    return best


_UNIT = r"(?:mg|mcg|ml|g|iu)"


def _normalise_ocr(text: str) -> str:
    """Fix the classic OCR digit/letter swaps around doses: 4Omg -> 40mg, Smg -> 5mg, 1Omg -> 10mg."""
    def fix(m):
        num = m.group(1).replace("O", "0").replace("o", "0").replace("S", "5").replace("s", "5") \
                        .replace("l", "1").replace("I", "1").replace("B", "8")
        return f"{num}{m.group(2)}"
    return re.sub(r"\b([0-9OoSsIlB][0-9OoSsIlB.]*)\s*(" + _UNIT + r")\b", fix, text, flags=re.IGNORECASE)


def _line_details(lines: List[str], token: str) -> Dict:
    """Read dose / frequency / duration from the OCR line that mentions the medicine."""
    out = {"dosage": None, "frequency": None, "duration": None, "matched": False}
    low = token.lower()
    for line in lines:
        if low not in line.lower():
            continue
        out["matched"] = True
        after = line[line.lower().index(low) + len(low):]
        d = ner.dosage_pattern.search(after) or ner.dosage_pattern.search(line)
        if d:
            out["dosage"] = d.group(0)
        else:
            bare = re.match(r"\s*[-:]?\s*(\d{2,4})\b", after)  # "Dolo 650"
            if bare:
                out["dosage"] = f"{bare.group(1)} mg"
        f = ner.frequency_pattern.search(line) or re.search(r"\b[01]\s*-\s*[01]\s*-\s*[01]\b|\bSOS\b|\bHS\b|\bOD\b|\bBD\b|\bTDS\b|\b(?:after|before)\s+(?:food|meals?|breakfast|lunch|dinner)\b|\bat\s+night\b|\bmorning\b", line, re.I)
        if f:
            out["frequency"] = f.group(0)
        t = ner.duration_pattern.search(line)
        if t and not re.match(r"\d+\s*(mg|mcg|ml)", t.group(0), re.I):
            out["duration"] = t.group(0)
        break
    return out


def _dictionary_hits(text: str) -> List[Dict]:
    """Find generic or brand names in OCR text, tolerant to OCR spelling errors."""
    hits: Dict[str, Dict] = {}
    tokens = re.findall(r"[A-Za-z][A-Za-z\-]{2,}", text)
    pairs = [" ".join(p) for p in zip(tokens, tokens[1:])]
    keys = list(DICT_TERMS.keys())
    for tok in list(dict.fromkeys(tokens)) + [p for p in pairs if " " in p]:
        low = tok.lower()
        if low in STOPWORDS:
            continue
        match = process.extractOne(low, keys, scorer=fuzz.ratio)
        if not match:
            continue
        key, score, _ = match
        # Short brand names (Pan, Mox, Azee) must match exactly; longer ones may be fuzzy
        need = 100 if len(key) <= 4 else 84
        if score < need:
            continue
        if " " in tok and " " not in key:
            continue  # a two-word window only counts for two-word drug names
        for generic in DICT_TERMS[key]:
            if generic not in hits:
                hits[generic] = {"name": generic, "found_as": tok, "via_brand": key in BRAND_MAP and key != generic.lower()}
    return list(hits.values())


def _pair_details(d1: str, d2: str) -> str:
    db = interactions.interaction_database
    m = db[((db.drug1.str.lower() == d1.lower()) & (db.drug2.str.lower() == d2.lower()))
           | ((db.drug1.str.lower() == d2.lower()) & (db.drug2.str.lower() == d1.lower()))]
    return str(m.iloc[0].interaction_type) if not m.empty else ""


def _clean(v):
    if isinstance(v, (np.floating,)):
        return float(v)
    if isinstance(v, (np.integer,)):
        return int(v)
    if isinstance(v, (np.bool_,)):
        return bool(v)
    if isinstance(v, dict):
        return {k: _clean(x) for k, x in v.items()}
    if isinstance(v, list):
        return [_clean(x) for x in v]
    return v


def analyze_path(path: str) -> Dict:
    started = time.time()
    o = _run_ocr(path)
    o["lines"] = [_normalise_ocr(l) for l in o["lines"]]
    o["text"] = _normalise_ocr(o["text"])
    text = o["text"]

    # Step 2 — NER (Mahi's model) on the OCR text
    ner_meds = ner.extract_medicines("\n".join(o["lines"]))

    # Step 3 — spelling correction (Mahi's model)
    corrected = corrector.correct_extracted_medicines(ner_meds)

    # Merge with dictionary hits so brand-only lines are not missed
    by_name: Dict[str, Dict] = {}
    for m in corrected:
        by_name.setdefault(m["name"].lower(), {**m, "source": "NER"})
    for h in _dictionary_hits(text):
        key = h["name"].lower()
        if key in by_name:
            by_name[key].setdefault("found_as", h["found_as"])
        else:
            by_name[key] = {
                "name": h["name"], "original_name": h["found_as"], "found_as": h["found_as"],
                "dosage": None, "frequency": None, "duration": None,
                "spelling_corrected": h["found_as"].lower() != h["name"].lower(),
                "source": "Brand dictionary" if h["via_brand"] else "Drug dictionary",
            }

    # Step 4 — validation against the drug database (Mahi's model)
    validated = validator.validate_extracted_medicines(list(by_name.values()))
    medicines = []
    for m in validated:
        info = m.get("database_info") or {}
        if not m.get("found_in_database"):
            continue  # drop OCR noise that is not a real drug
        det = _line_details(o["lines"], m.get("found_as") or m.get("original_name") or m["name"])
        if det["matched"]:
            # The medicine's own line is the reliable source; NER's nearest-match can borrow
            # a dose/duration from a neighbouring line, so only keep it as a dosage fallback.
            m["dosage"] = det["dosage"] or m.get("dosage")
            m["frequency"] = det["frequency"]
            m["duration"] = det["duration"]
        medicines.append({
            "name": info.get("name") or m["name"],
            "detectedAs": m.get("found_as") or m.get("original_name") or m["name"],
            "genericName": info.get("generic_name"),
            "category": info.get("category"),
            "dosage": m.get("dosage"),
            "frequency": m.get("frequency"),
            "duration": m.get("duration"),
            "approved": bool(info.get("approved", True)),
            "sideEffects": info.get("side_effects"),
            "confidence": round(float(m.get("validation_confidence", 0)), 2),
            "source": m.get("source"),
        })
    # de-duplicate after validation mapped fuzzy names to the same drug
    seen, uniq = set(), []
    for m in medicines:
        if m["name"].lower() not in seen:
            seen.add(m["name"].lower())
            uniq.append(m)
    medicines = uniq

    # Step 5 — pairwise interactions (Mahi's DB lookup + XGBoost model)
    pairs = []
    for a, b in itertools.combinations([m["name"] for m in medicines], 2):
        p = interactions.predict_interaction(a, b, DRUG_DB)
        pairs.append({
            "drug1": a, "drug2": b,
            "severity": p["severity"],
            "riskScore": round(float(p["risk_score"]), 2),
            "source": p["source"],
            "description": _pair_details(a, b),
        })
    flagged = [p for p in pairs if p["severity"] in ("High", "Moderate")]
    flagged.sort(key=lambda p: -p["riskScore"])

    max_pair = max([p["riskScore"] for p in pairs], default=0.0)
    unapproved = sum(1 for m in medicines if not m["approved"])
    risk = min(100, round(max_pair * 100 + unapproved * 15))
    level = "high" if risk >= 70 else "medium" if risk >= 50 else "low"

    return _clean({
        "ocr": {"text": text, "lines": o["lines"], "confidence": round(o["confidence"], 3), "method": o["method"]},
        "medicines": medicines,
        "interactions": flagged,
        "allPairs": pairs,
        "riskScore": risk,
        "riskLevel": level,
        "processingMs": int((time.time() - started) * 1000),
    })


# ---------------------------------------------------------------------------
# API
# ---------------------------------------------------------------------------
app = FastAPI(title="RxGuard ML Service", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


@app.get("/")
def root():
    return {"service": "rxguard-ml", "status": "ok", "trocr": USE_TROCR,
            "drugs": len(GENERIC_NAMES), "brands": len(BRAND_MAP),
            "knownInteractions": int(len(interactions.interaction_database))}


@app.post("/analyze")
async def analyze(image: UploadFile = File(...), x_api_key: str = Header(default="")):
    if API_KEY and x_api_key != API_KEY:
        raise HTTPException(status_code=401, detail="Invalid API key")
    raw = await image.read()
    if not raw:
        raise HTTPException(status_code=400, detail="Empty image")
    try:
        path = _prepare_image(raw)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Could not read image: {e}")
    try:
        return analyze_path(path)
    finally:
        try:
            os.remove(path)
        except OSError:
            pass


@app.post("/interactions")
def check_pair(body: Dict):
    """Doctor-portal checker: {"drugs": ["Warfarin", "Aspirin"]}"""
    names = []
    for d in body.get("drugs", []):
        c = corrector.correct_medicine_name(str(d))
        names.append(c["corrected"])
    out = []
    for a, b in itertools.combinations(names, 2):
        p = interactions.predict_interaction(a, b, DRUG_DB)
        out.append({"drug1": a, "drug2": b, "severity": p["severity"],
                    "riskScore": round(float(p["risk_score"]), 2), "source": p["source"],
                    "description": _pair_details(a, b)})
    return _clean({"drugs": names, "interactions": out})
