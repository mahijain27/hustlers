"""
RxGuard ML Service
------------------
Wraps Mahi's five prescription models (OCR -> NER -> Correction -> Validation ->
Interaction) behind a small HTTP API for the Node backend.

* The model files in ./models are used unchanged.
* Only the Python standard library is used for the web server (http.server) —
  no extra web framework.
* Medicine names are looked up in the "A-Z medicines dataset of India"
  (data/brand_index.csv, built by scripts/build_data.py) plus a hand-checked
  list of common brands (data/brand_aliases.csv).

Endpoints
  GET  /                      health + data sizes
  POST /analyze               body = raw image bytes (image/jpeg or image/png)
  POST /interactions          {"drugs": ["Warfarin", "Ecosprin"]}
  GET  /search?q=pan&limit=8  medicine name suggestions (brands + generics)
"""
import io
import os
import re
import json
import time
import logging
import tempfile
import itertools
from pathlib import Path
from typing import Dict, List, Optional
from urllib.parse import urlparse, parse_qs
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

BASE_DIR = Path(__file__).resolve().parent
os.chdir(BASE_DIR)  # model code uses relative ./data paths

import cv2
import numpy as np
import torch
import pandas as pd
from PIL import Image, ImageOps
from rapidfuzz import fuzz, process

from models.ocr_model import OCRModel
from utils.config import TRANSFORMER_OCR_CONFIG
from models.ner_model import MedicineExtractionModel
from models.correction_model import MedicineCorrectionModel
from models.drug_validation_model import DrugValidationModel
from models.drug_interaction_model import DrugInteractionModel

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("rxguard-ml")

USE_TROCR = os.getenv("USE_TROCR", "false").lower() == "true"
TROCR_MAX_LINES = int(os.getenv("TROCR_MAX_LINES", "24"))
TROCR_BATCH = int(os.getenv("TROCR_BATCH", "6"))
TROCR_BUDGET_S = float(os.getenv("TROCR_BUDGET_S", "18"))
TROCR_SKIP_CONF = float(os.getenv("TROCR_SKIP_CONF", "0.85"))
# "word": crop each word (matches the fine-tuned RxGuard TrOCR, trained on word images); "line": whole lines
TROCR_UNIT = os.getenv("TROCR_UNIT", "word" if os.getenv("TROCR_MODEL", "").find("rxguard") >= 0 else "line")
TROCR_MAX_WORDS = int(os.getenv("TROCR_MAX_WORDS", "80"))
SUGGEST_MAX_CONF = float(os.getenv("SUGGEST_MAX_CONF", "0.6"))
API_KEY = os.getenv("ML_API_KEY", "")
MAX_SIDE = int(os.getenv("MAX_IMAGE_SIDE", "1600"))
MAX_BODY = 12 * 1024 * 1024
PORT = int(os.getenv("PORT", "7860"))

# ---------------------------------------------------------------------------
# Data + models (loaded once)
# ---------------------------------------------------------------------------
torch.set_num_threads(max(1, os.cpu_count() or 1))
t0 = time.time()
DRUG_DB = pd.read_csv("data/drugs_database.csv")
GENERICS = DRUG_DB["name"].astype(str).tolist()
GENERIC_LOWER = {g.lower(): g for g in GENERICS}

# Hand-checked common brands (always trusted)
_aliases = pd.read_csv("data/brand_aliases.csv")
CURATED: Dict[str, List[str]] = {str(r.brand).lower(): str(r.generics).split("|") for r in _aliases.itertuples()}

# Full Indian brand index (needs Tab/Cap/Syp context or a strength next to it)
_bi = pd.read_csv("data/brand_index.csv", keep_default_na=False)
BRANDS: Dict[str, List[str]] = {k: g.split("|") for k, g in zip(_bi["key"], _bi["generics"])}
BRAND_PRODUCTS: Dict[str, int] = dict(zip(_bi["key"], _bi["products"]))
BRAND_KEYS = list(BRANDS.keys())

# Mahi's config notes the handwritten TrOCR as the alternative; prescriptions are handwritten.
TRANSFORMER_OCR_CONFIG["model_name"] = os.getenv("TROCR_MODEL", "microsoft/trocr-base-handwritten")
ocr = OCRModel(use_easy_ocr=True, use_transformer_ocr=USE_TROCR)
ner = MedicineExtractionModel()
corrector = MedicineCorrectionModel(medicine_database=DRUG_DB[["name", "category"]])
validator = DrugValidationModel(database_path="data/drugs_database.csv")
interactions = DrugInteractionModel(database_path="data/interactions_database.csv")
train_info = interactions.train_from_database(DRUG_DB)
log.info("Ready in %.1fs: %d generics, %d brand keys, %d curated brands, %d known interactions (training: %s)",
         time.time() - t0, len(GENERICS), len(BRANDS), len(CURATED), len(interactions.interaction_database),
         train_info.get("status"))

# Prescription words that are never medicine names
STOPWORDS = {
    "tab", "tabs", "tablet", "tablets", "cap", "caps", "capsule", "syp", "syr", "syrup", "inj", "injection",
    "susp", "drops", "drop", "oint", "after", "before", "food", "meal", "meals", "daily", "days", "once", "twice",
    "morning", "night", "noon", "dose", "doctor", "patient", "name", "age", "date", "clinic", "hospital", "sign",
    "signature", "mobile", "call", "address", "regd", "reg", "with", "water", "take", "times", "week", "weeks",
    "month", "consulting", "physician", "specialist", "medicine", "mbbs", "and", "the", "for", "sos", "stat",
}
# "Tab Dolo", "T. Zifi", "Syp Ascoril", "Cap. Pantocid", "Inj Monocef", "Tb", "Ts"…
MARKER = re.compile(
    r"\b(?:tabs?|tablet|tb|ts|t|caps?|capsule|syp|syr|syrup|susp|inj|injection|oint|gel|drops?|lotion|sachet)\b\.?\s*[:\-]?\s*",
    re.I,
)


# ---------------------------------------------------------------------------
# OCR helpers
# ---------------------------------------------------------------------------
def _prepare_image(raw: bytes) -> str:
    """Fix phone rotation, downscale huge photos, save to a temp JPEG."""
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


def _group_rows(dets) -> List[Dict]:
    """Group EasyOCR word boxes into visual lines (same row = overlapping y-centre).
    Each row keeps its text, mean confidence and bounding box (used to crop it for TrOCR)."""
    items = []
    for box, txt, conf in dets:
        ys = [p[1] for p in box]
        xs = [p[0] for p in box]
        items.append(((min(ys) + max(ys)) / 2, max(ys) - min(ys), min(xs), txt, conf,
                      (min(xs), min(ys), max(xs), max(ys))))
    items.sort(key=lambda i: (i[0], i[2]))
    rows: List[List] = []
    for it in items:
        if rows and abs(rows[-1][0][0] - it[0]) < max(12, 0.6 * it[1]):
            rows[-1].append(it)
        else:
            rows.append([it])
    out = []
    for r in rows:
        r = sorted(r, key=lambda i: i[2])
        out.append({
            "text": " ".join(i[3] for i in r),
            "conf": float(np.mean([i[4] for i in r])),
            "box": (min(i[5][0] for i in r), min(i[5][1] for i in r),
                    max(i[5][2] for i in r), max(i[5][3] for i in r)),
            "words": [{"text": i[3], "conf": float(i[4]), "box": i[5]} for i in r],
        })
    return out


def _rows_from_boxes(dets) -> List[str]:
    return [r["text"] for r in _group_rows(dets)]


def _easyocr_rows(img_rgb) -> Dict:
    dets = ocr.easy_ocr_reader.readtext(img_rgb)
    rows = _group_rows(dets)
    lines = [r["text"] for r in rows]
    conf = float(np.mean([d[2] for d in dets])) if dets else 0.0
    return {"text": "\n".join(lines), "lines": lines, "rows": rows, "confidence": conf,
            "chars": len(re.sub(r"\W", "", " ".join(lines)))}


def _trocr_lines(rgb, rows: List[Dict]) -> List[str]:
    """Handwriting pass: crop each EasyOCR line and read it with Mahi's TrOCR model
    (microsoft/trocr-base-handwritten). TrOCR reads ONE line at a time, so it is fed
    line crops instead of the whole page. Lines EasyOCR already read confidently
    (printed letterhead) are skipped to stay inside the time budget."""
    h, w = rgb.shape[:2]
    picked = [r for r in rows
              if r["conf"] < TROCR_SKIP_CONF
              and (r["box"][2] - r["box"][0]) >= 30 and (r["box"][3] - r["box"][1]) >= 10]
    picked = sorted(picked, key=lambda r: r["conf"])[:TROCR_MAX_LINES]
    picked.sort(key=lambda r: r["box"][1])  # back to reading order
    crops = []
    for r in picked:
        x0, y0, x1, y1 = r["box"]
        pad = int(0.25 * (y1 - y0)) + 4
        crop = rgb[max(0, int(y0) - pad):min(h, int(y1) + pad), max(0, int(x0) - pad):min(w, int(x1) + pad)]
        if crop.size:
            crops.append(Image.fromarray(crop))
    out: List[str] = []
    started = time.time()
    for i in range(0, len(crops), TROCR_BATCH):
        if time.time() - started > TROCR_BUDGET_S:
            log.info("TrOCR budget hit after %d/%d lines", len(out), len(crops))
            break
        batch = crops[i:i + TROCR_BATCH]
        try:
            with torch.no_grad():
                pv = ocr.image_processor(images=batch, return_tensors="pt").pixel_values
                ids = ocr.trocr_model.generate(pv, max_new_tokens=32, num_beams=1)
            out.extend(t.strip() for t in ocr.tokenizer.batch_decode(ids, skip_special_tokens=True))
        except Exception as e:  # never let the handwriting pass break a scan
            log.error("TrOCR line batch failed: %s", e)
            break
    return [t for t in out if len(re.sub(r"\W", "", t)) >= 2]


def _crop(rgb, box):
    h, w = rgb.shape[:2]
    x0, y0, x1, y1 = box
    pad = int(0.15 * (y1 - y0)) + 3
    c = rgb[max(0, int(y0) - pad):min(h, int(y1) + pad), max(0, int(x0) - pad):min(w, int(x1) + pad)]
    return Image.fromarray(c) if c.size else None


def _trocr_read(crops) -> List[str]:
    out: List[str] = []
    started = time.time()
    dev = next(ocr.trocr_model.parameters()).device
    for i in range(0, len(crops), TROCR_BATCH):
        if time.time() - started > TROCR_BUDGET_S:
            log.info("TrOCR budget hit after %d/%d crops", len(out), len(crops))
            break
        try:
            with torch.no_grad():
                pv = ocr.image_processor(images=crops[i:i + TROCR_BATCH], return_tensors="pt").pixel_values.to(dev)
                ids = ocr.trocr_model.generate(pv, max_new_tokens=24, num_beams=1)
            out.extend(t.strip() for t in ocr.tokenizer.batch_decode(ids, skip_special_tokens=True))
        except Exception as e:  # never let the handwriting pass break a scan
            log.error("TrOCR batch failed: %s", e)
            break
    return out


def _trocr_words(rgb, rows: List[Dict]) -> List[str]:
    """Word mode (fine-tuned RxGuard TrOCR): read every unsure word separately, keep the
    confident EasyOCR words, and rebuild each line so 'Tab <name> 40mg' context survives."""
    jobs = []  # (row index, word index, crop)
    for ri, r in enumerate(rows):
        for wi, wd in enumerate(r["words"]):
            x0, y0, x1, y1 = wd["box"]
            if wd["conf"] < TROCR_SKIP_CONF and (x1 - x0) >= 12 and (y1 - y0) >= 8:
                c = _crop(rgb, wd["box"])
                if c is not None:
                    jobs.append((ri, wi, c, wd["conf"]))
    jobs = sorted(jobs, key=lambda j: j[3])[:TROCR_MAX_WORDS]
    reads = _trocr_read([j[2] for j in jobs])
    replaced = {(j[0], j[1]): t for j, t in zip(jobs, reads) if t}
    lines = []
    for ri, r in enumerate(rows):
        if any((ri, wi) in replaced for wi in range(len(r["words"]))):
            lines.append(" ".join(replaced.get((ri, wi), wd["text"]) for wi, wd in enumerate(r["words"])))
    return [t for t in lines if len(re.sub(r"\W", "", t)) >= 2]


def _run_ocr(path: str) -> Dict:
    """Mahi's OCR model: her preprocessing + EasyOCR reader, then (USE_TROCR=true)
    her TrOCR model reads each line again for handwriting.
    Her fixed-threshold binarisation can wipe out phone photos with shadows,
    so the greyscale image is also read and the better result is kept."""
    rgb = cv2.cvtColor(cv2.imread(path), cv2.COLOR_BGR2RGB)
    enhanced = ocr._enhance_for_easyocr(rgb)
    best = {**_easyocr_rows(enhanced), "method": "EasyOCR"}

    # Second pass only when the first one looks weak (shadowed phone photos)
    if best["chars"] < 60 or best["confidence"] < 0.55:
        gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
        gray = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8)).apply(gray)
        alt = _easyocr_rows(cv2.cvtColor(gray, cv2.COLOR_GRAY2RGB))
        if alt["chars"] > best["chars"] * 1.15:
            best = {**alt, "method": "EasyOCR (greyscale)"}

    best["handwritingLines"] = []
    if USE_TROCR and best["rows"]:
        tr = _trocr_words(rgb, best["rows"]) if TROCR_UNIT == "word" else _trocr_lines(rgb, best["rows"])
        if tr:
            best["handwritingLines"] = tr
            best["method"] += f" + TrOCR handwriting ({len(tr)} lines, {TROCR_UNIT} mode)"
    return best


_UNIT = r"(?:mg|mcg|ml|g|iu)"


def _normalise_ocr(text: str) -> str:
    """Fix OCR digit/letter swaps around doses: 4Omg -> 40mg, Smg -> 5mg."""
    def fix(m):
        num = (m.group(1).replace("O", "0").replace("o", "0").replace("S", "5").replace("s", "5")
               .replace("l", "1").replace("I", "1").replace("B", "8"))
        return f"{num}{m.group(2)}"
    return re.sub(r"\b([0-9OoSsIlB][0-9OoSsIlB.]*)\s*(" + _UNIT + r")\b", fix, text, flags=re.IGNORECASE)


FREQ = re.compile(
    r"\b[01]\s*-\s*[01]\s*-\s*[01]\b|\bSOS\b|\bHS\b|\bOD\b|\bBD\b|\bBID\b|\bTDS\b|\bTID\b|\bQID\b|"
    r"\b(?:after|before)\s+(?:food|meals?|breakfast|lunch|dinner)\b|\bat\s+night\b|\bmorning\b", re.I)


def _line_details(lines: List[str], token: str) -> Dict:
    """Dose / frequency / duration from the OCR line that mentions the medicine."""
    out = {"dosage": None, "frequency": None, "duration": None, "matched": False}
    low = (token or "").lower()
    if not low:
        return out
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
        f = ner.frequency_pattern.search(line) or FREQ.search(line)
        if f:
            out["frequency"] = f.group(0)
        t = ner.duration_pattern.search(line)
        if t and not re.match(r"\d+\s*(mg|mcg|ml)", t.group(0), re.I):
            out["duration"] = t.group(0)
        break
    return out


# ---------------------------------------------------------------------------
# Name lookup (generic / curated brand / dataset brand)
# ---------------------------------------------------------------------------
GENERIC_KEYS = list(GENERIC_LOWER.keys())
CURATED_KEYS = list(CURATED.keys())


def _lookup(word: str, nxt: Optional[str], has_context: bool) -> Optional[Dict]:
    """Return {'generics': [...], 'via': 'generic'|'brand'|'dataset brand', 'key': ...} or None."""
    w = word.lower().strip(".-:,")
    if len(w) < 3 or w in STOPWORDS:
        return None
    n = (nxt or "").lower().strip(".-:,")

    # 1. Generic name (anywhere on the page)
    if w in GENERIC_LOWER:
        return {"generics": [GENERIC_LOWER[w]], "via": "generic", "key": w}
    if len(w) >= 6:
        m = process.extractOne(w, GENERIC_KEYS, scorer=fuzz.ratio, score_cutoff=86)
        if m:
            return {"generics": [GENERIC_LOWER[m[0]]], "via": "generic", "key": m[0]}

    # 2. Hand-checked brand list (anywhere; short names must be exact)
    if w in CURATED:
        return {"generics": CURATED[w], "via": "brand", "key": w}
    if len(w) >= 5:
        m = process.extractOne(w, CURATED_KEYS, scorer=fuzz.ratio, score_cutoff=86)
        if m:
            return {"generics": CURATED[m[0]], "via": "brand", "key": m[0]}

    # 3. Full Indian brand dataset — only next to Tab/Cap/Syp or a strength,
    #    because many brand names are also ordinary words ("Take", "Daily", "Once").
    if not has_context:
        return None
    two = f"{w} {n}" if n and n.isalpha() and len(n) <= 6 else None
    if two and two in BRANDS:
        return {"generics": BRANDS[two], "via": "dataset brand", "key": two}
    if w in BRANDS:
        return {"generics": BRANDS[w], "via": "dataset brand", "key": w}
    if len(w) >= 5:
        m = process.extractOne(w, BRAND_KEYS, scorer=fuzz.ratio, score_cutoff=88)
        if m:
            return {"generics": BRANDS[m[0]], "via": "dataset brand", "key": m[0]}
    return None


def _find_medicines(lines: List[str]) -> List[Dict]:
    hits: Dict[str, Dict] = {}
    for line in lines:
        ctx_ends = [m.end() for m in MARKER.finditer(line)]
        words = list(re.finditer(r"[A-Za-z][A-Za-z\-]{2,}", line))
        for i, wm in enumerate(words):
            word = wm.group(0)
            nxt = words[i + 1].group(0) if i + 1 < len(words) else None
            after_marker = any(0 <= wm.start() - e <= 2 for e in ctx_ends)
            has_strength = bool(re.match(r"\s*-?\s*\d{2,4}", line[wm.end():]))
            found = _lookup(word, nxt, after_marker or has_strength)
            if not found:
                continue
            for g in found["generics"]:
                if g not in hits:
                    hits[g] = {"name": g, "found_as": word, "via": found["via"], "brand_key": found["key"]}
    return list(hits.values())


# Words that show up on prescriptions but are not medicines (kept out of suggestions)
NOT_MEDICINE = STOPWORDS | {
    "diet", "dist", "road", "near", "opposite", "nagar", "colony", "timing", "timings", "sunday", "closed",
    "review", "follow", "advice", "advised", "rest", "plenty", "fluids", "avoid", "cold", "fever", "cough",
    "pain", "throat", "nose", "ear", "eye", "lab", "test", "blood", "report", "weight", "height", "pulse",
    "male", "female", "child", "adult", "years", "year", "dear", "dept", "department", "hours", "hour",
    "only", "each", "every", "half", "full", "local", "apply", "gargle", "steam", "saline", "nasal",
    "linic", "multispeciality", "multispecialty", "speciality", "specialty", "centre", "center", "first", "choice",
}


def _suggest(lines: List[str], taken: set, limit: int = 8) -> List[Dict]:
    """'Possible medicines': words that look like a brand/generic but were not accepted
    automatically (in handwriting the Tab/Cap/strength next to a name is often unreadable).
    Each read word gets up to 3 options. Nothing is added by itself: a pharmacist/doctor
    confirms one option (or none)."""
    out: Dict[str, Dict] = {}
    for line in lines:
        for wm in re.finditer(r"[A-Za-z][A-Za-z\-]{3,}", line):
            word = wm.group(0)
            w = word.lower().strip("-")
            if len(w) < 4 or w in NOT_MEDICINE or w in out or w in taken:
                continue
            opts: Dict[str, Dict] = {}
            def add(label, gens, score):
                gens = [g for g in gens if g.lower() not in taken]
                if gens and label.lower() not in taken and (label.lower() not in opts or score > opts[label.lower()]["score"]):
                    opts[label.lower()] = {"name": label, "generics": gens, "score": round(score / 100, 2)}
            if w in GENERIC_LOWER: add(GENERIC_LOWER[w], [GENERIC_LOWER[w]], 100)
            if w in CURATED: add(w.title(), CURATED[w], 100)
            if w in BRANDS and len(w) >= 5: add(w.title(), BRANDS[w], 97)
            for k, sc, _ in process.extract(w, GENERIC_KEYS, scorer=fuzz.ratio, score_cutoff=86, limit=3):
                add(GENERIC_LOWER[k], [GENERIC_LOWER[k]], sc)
            for k, sc, _ in process.extract(w, CURATED_KEYS, scorer=fuzz.ratio, score_cutoff=86, limit=3):
                add(k.title(), CURATED[k], sc)
            if len(w) >= 5:
                for k, sc, _ in process.extract(w, BRAND_KEYS, scorer=fuzz.ratio, score_cutoff=88, limit=3):
                    add(k.title(), BRANDS[k], sc)
            if opts:
                best = sorted(opts.values(), key=lambda o: -o["score"])[:3]
                out[w] = {"readAs": word, "line": line.strip()[:80], "score": best[0]["score"], "options": best}
    return sorted(out.values(), key=lambda x: -x["score"])[:limit]


def search_medicines(q: str, limit: int = 8) -> List[Dict]:
    """Autocomplete for the doctor's interaction checker (generics + brands)."""
    q = q.strip().lower()
    if len(q) < 2:
        return []
    out, seen = [], set()

    def add(label, generics, kind):
        k = label.lower()
        if k in seen:
            return
        seen.add(k)
        out.append({"label": label, "generics": generics, "type": kind})

    for g in GENERICS:
        if g.lower().startswith(q):
            add(g, [g], "generic")
    for b, gens in CURATED.items():
        if b.startswith(q):
            add(b.title(), gens, "brand")
    starts = [k for k in BRAND_KEYS if k.startswith(q)]
    starts.sort(key=lambda k: (-BRAND_PRODUCTS.get(k, 0), len(k)))
    for k in starts[: limit * 2]:
        add(k.title(), BRANDS[k], "brand")
    if len(out) < limit:  # typo-tolerant fallback
        for g, _s, _ in process.extract(q, GENERICS, scorer=fuzz.WRatio, limit=limit, score_cutoff=80):
            add(g, [g], "generic")
    return out[:limit]


def _resolve_name(name: str) -> List[str]:
    """A typed brand or generic name -> list of generics."""
    low = name.strip().lower()
    if not low:
        return []
    if low in GENERIC_LOWER:
        return [GENERIC_LOWER[low]]
    if low in CURATED:
        return CURATED[low]
    if low in BRANDS:
        return BRANDS[low]
    first = low.split()[0]
    if first in CURATED:
        return CURATED[first]
    if first in BRANDS:
        return BRANDS[first]
    return [corrector.correct_medicine_name(name.strip())["corrected"]]


def _pair_details(d1: str, d2: str) -> str:
    db = interactions.interaction_database
    m = db[((db.drug1.str.lower() == d1.lower()) & (db.drug2.str.lower() == d2.lower()))
           | ((db.drug1.str.lower() == d2.lower()) & (db.drug2.str.lower() == d1.lower()))]
    return str(m.iloc[0].interaction_type) if not m.empty else ""


def _pairs(names: List[str]) -> List[Dict]:
    out = []
    for a, b in itertools.combinations(names, 2):
        if a.lower() == b.lower():
            continue
        p = interactions.predict_interaction(a, b, DRUG_DB)
        out.append({"drug1": a, "drug2": b, "severity": p["severity"],
                    "riskScore": round(float(p["risk_score"]), 2), "source": p["source"],
                    "description": _pair_details(a, b)})
    return out


def _clean(v):
    if isinstance(v, np.floating):
        return float(v)
    if isinstance(v, np.integer):
        return int(v)
    if isinstance(v, np.bool_):
        return bool(v)
    if isinstance(v, float) and v != v:  # NaN
        return None
    if isinstance(v, dict):
        return {k: _clean(x) for k, x in v.items()}
    if isinstance(v, list):
        return [_clean(x) for x in v]
    return v


# ---------------------------------------------------------------------------
# Main pipeline
# ---------------------------------------------------------------------------
def analyze_path(path: str) -> Dict:
    started = time.time()
    o = _run_ocr(path)
    hw = [_normalise_ocr(line) for line in o.get("handwritingLines", [])]
    o["lines"] = [_normalise_ocr(line) for line in o["lines"]] + hw
    o["text"] = "\n".join(o["lines"])

    # Step 2 — Mahi's NER model; step 3 — her spelling correction
    ner_meds = [m for m in ner.extract_medicines(o["text"]) if len(m.get("name", "")) >= 5]
    corrected = corrector.correct_extracted_medicines(ner_meds)

    by_name: Dict[str, Dict] = {}
    for m in corrected:
        if m.get("correction_score", 0) >= 0.8:
            by_name.setdefault(m["name"].lower(), {**m, "found_as": m.get("original_name"), "source": "NER"})
    for h in _find_medicines(o["lines"]):
        key = h["name"].lower()
        src = {"generic": "Drug name", "brand": "Brand list", "dataset brand": "Indian brand dataset"}[h["via"]]
        if key not in by_name:
            by_name[key] = {"name": h["name"], "original_name": h["found_as"], "found_as": h["found_as"],
                            "dosage": None, "frequency": None, "duration": None, "source": src,
                            "brand": h["brand_key"].title() if h["via"] != "generic" else None}

    # Step 4 — Mahi's validation model against the drug database
    validated = validator.validate_extracted_medicines(list(by_name.values()))
    medicines, seen = [], set()
    for m in validated:
        info = m.get("database_info") or {}
        if not m.get("found_in_database"):
            continue
        name = info.get("name") or m["name"]
        if name.lower() in seen:
            continue
        seen.add(name.lower())
        det = _line_details(o["lines"], m.get("found_as") or m["name"])
        if det["matched"]:
            m["dosage"] = det["dosage"] or m.get("dosage")
            m["frequency"], m["duration"] = det["frequency"], det["duration"]
        medicines.append({
            "name": name,
            "detectedAs": m.get("found_as") or m["name"],
            "brand": m.get("brand"),
            "genericName": info.get("generic_name"),
            "category": info.get("category") or None,
            "dosage": m.get("dosage"),
            "frequency": m.get("frequency"),
            "duration": m.get("duration"),
            "approved": bool(info.get("approved", True)),
            "sideEffects": info.get("side_effects") or None,
            "confidence": round(float(m.get("validation_confidence", 0)), 2),
            "source": m.get("source"),
        })

    # Step 5 — Mahi's interaction model (DB lookup, then XGBoost)
    pairs = _pairs([m["name"] for m in medicines])
    flagged = sorted([p for p in pairs if p["severity"] in ("High", "Moderate")], key=lambda p: -p["riskScore"])
    max_pair = max([p["riskScore"] for p in pairs], default=0.0)
    unapproved = sum(1 for m in medicines if not m["approved"])
    risk = min(100, round(max_pair * 100 + unapproved * 15))
    level = "high" if risk >= 70 else "medium" if risk >= 50 else "low"

    taken = ({m["name"].lower() for m in medicines} | {str(m.get("brand") or "").lower() for m in medicines}
             | {str(m.get("detectedAs") or "").lower() for m in medicines})
    # Only handwriting-looking lines: printed letterhead (read with high confidence) is full of
    # words that happen to be brand names ("First Choice", "Cardio").
    unsure = [_normalise_ocr(r["text"]) for r in o.get("rows", []) if r["conf"] < SUGGEST_MAX_CONF] + hw
    suggestions = _suggest(unsure, taken)

    return _clean({
        "ocr": {"text": o["text"], "lines": o["lines"], "confidence": round(o["confidence"], 3), "method": o["method"],
                "handwritingLines": hw},
        "medicines": medicines,
        "suggestions": suggestions,
        "interactions": flagged,
        "allPairs": pairs,
        "riskScore": risk,
        "riskLevel": level,
        "processingMs": int((time.time() - started) * 1000),
    })


def check_drugs(drugs: List[str]) -> Dict:
    resolved, labels = [], {}
    for d in drugs:
        for g in _resolve_name(str(d)):
            if g not in resolved:
                resolved.append(g)
                labels[g] = str(d)
    return _clean({"drugs": resolved, "enteredAs": labels, "interactions": _pairs(resolved)})


# ---------------------------------------------------------------------------
# HTTP server (standard library only)
# ---------------------------------------------------------------------------
class Handler(BaseHTTPRequestHandler):
    server_version = "RxGuardML/1.0"

    def _send(self, status: int, payload: Dict):
        body = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(body)

    def _authorised(self) -> bool:
        if API_KEY and self.headers.get("x-api-key", "") != API_KEY:
            self._send(401, {"detail": "Invalid API key"})
            return False
        return True

    def _body(self) -> bytes:
        n = int(self.headers.get("Content-Length") or 0)
        if n <= 0 or n > MAX_BODY:
            raise ValueError("Empty or too large request body")
        return self.rfile.read(n)

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, x-api-key")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.end_headers()

    def do_GET(self):
        url = urlparse(self.path)
        if url.path == "/":
            return self._send(200, {"service": "rxguard-ml", "status": "ok", "trocr": USE_TROCR,
                                    "drugs": len(GENERICS), "brands": len(BRANDS),
                                    "knownInteractions": int(len(interactions.interaction_database))})
        if url.path == "/search":
            if not self._authorised():
                return
            qs = parse_qs(url.query)
            q = (qs.get("q") or [""])[0]
            limit = min(int((qs.get("limit") or ["8"])[0]), 20)
            return self._send(200, {"results": search_medicines(q, limit)})
        self._send(404, {"detail": "Not found"})

    def do_POST(self):
        url = urlparse(self.path)
        if not self._authorised():
            return
        try:
            if url.path == "/analyze":
                raw = self._body()
                try:
                    path = _prepare_image(raw)
                except Exception as e:  # not an image
                    return self._send(400, {"detail": f"Could not read image: {e}"})
                try:
                    return self._send(200, analyze_path(path))
                finally:
                    try:
                        os.remove(path)
                    except OSError:
                        pass
            if url.path == "/interactions":
                body = json.loads(self._body() or b"{}")
                return self._send(200, check_drugs(body.get("drugs", [])[:10]))
            self._send(404, {"detail": "Not found"})
        except ValueError as e:
            self._send(400, {"detail": str(e)})
        except Exception as e:  # never crash the server
            log.exception("Request failed")
            self._send(500, {"detail": f"Analysis error: {e}"})

    def log_message(self, fmt, *args):
        log.info("%s %s", self.address_string(), fmt % args)


if __name__ == "__main__":
    log.info("Listening on :%d", PORT)
    ThreadingHTTPServer(("0.0.0.0", PORT), Handler).serve_forever()
