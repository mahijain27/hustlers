"""
Build the ML service's lookup data from the "A-Z medicines dataset of India"
(253,973 brands, Kaggle). Run once:

    python scripts/build_data.py path/to/A_Z_medicines_dataset_of_India.csv

Writes:
  data/brand_index.csv      brand key -> generic(s), how often, ambiguity
  data/drugs_database.csv   curated 90 drugs + every other generic in the dataset
"""
import re
import sys
import json
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
SRC = Path(sys.argv[1])

# Same molecule, different spellings in the dataset vs our curated DB
SYNONYMS = {
    "amoxycillin": "Amoxicillin", "paracetamol": "Paracetamol", "acetaminophen": "Paracetamol",
    "cholecalciferol": "Vitamin D3", "levothyroxine": "Levothyroxine", "thyroxine": "Levothyroxine",
    "glyceryl trinitrate": "Nitroglycerin", "salbutamol": "Salbutamol", "albuterol": "Salbutamol",
    "acetylsalicylic acid": "Aspirin", "clavulanic acid": "Clavulanic Acid", "esomeprazole": "Esomeprazole",
    "potassium clavulanate": "Clavulanic Acid", "calcium carbonate": "Calcium Carbonate",
}

FORM = re.compile(
    r"\b(tablets?|capsules?|syrup|injection|suspension|drops?|cream|gel|ointment|solution|lotion|powder|"
    r"sachet|infusion|vial|spray|oral|eye|ear|nasal|soft|gelatin|kids?|strip|respules|inhaler|rotacaps?|"
    r"granules|dry|redimix|paediatric|pediatric|junior|forte|plus)\b"
)


def generic(s):
    if not isinstance(s, str) or not s.strip():
        return None
    g = re.sub(r"\s*\(.*?\)", "", s).strip()
    g = re.sub(r"\s+", " ", g)
    return SYNONYMS.get(g.lower(), g.title() if g.isupper() or g.islower() else g)


def keys_for(name):
    """'Pantocid DSR Capsule' -> ['pantocid', 'pantocid dsr']; numbers are dropped."""
    clean = FORM.sub(" ", name.lower())
    toks = re.findall(r"[a-z][a-z\-]*", clean)
    out = []
    if toks:
        out.append(toks[0])
        if len(toks) > 1 and len(toks[1]) <= 6:  # short suffixes: D, DSR, LS, M, Plus, XL…
            out.append(f"{toks[0]} {toks[1]}")
    return out


df = pd.read_csv(SRC)
df = df[df["type"].eq("allopathy")]
df["g1"] = df.short_composition1.map(generic)
df["g2"] = df.short_composition2.map(generic)
df["combo"] = df.apply(lambda r: "|".join([g for g in (r.g1, r.g2) if isinstance(g, str) and g]), axis=1)
df = df[df.combo != ""]

def is_plain(name, key):
    """'Ecosprin 75 Tablet' is the plain product for key 'ecosprin'; 'Ecosprin AV 75' is not."""
    rest = re.sub(r"[\d.]+\s*(mg|mcg|ml|g|iu)?", " ", FORM.sub(" ", name.lower()))
    return re.findall(r"[a-z][a-z\-]*", rest) == key.split()


rows = []
for name, combo, disc in df[["name", "combo", "Is_discontinued"]].itertuples(index=False):
    for k in keys_for(name):
        rows.append((k, combo, bool(disc), is_plain(name, k)))
idx = pd.DataFrame(rows, columns=["key", "combo", "discontinued", "plain"])

agg = (
    idx.groupby(["key", "combo"]).agg(n=("plain", "size"), plain=("plain", "sum")).reset_index()
    # the plain product's composition wins, then the most common one
    .sort_values(["key", "plain", "n"], ascending=[True, False, False])
)
tot = agg.groupby("key")["n"].sum()
top = agg.drop_duplicates("key").set_index("key")
brand = pd.DataFrame({
    "key": top.index,
    "generics": top["combo"].values,
    "products": tot.loc[top.index].values,
    "share": (top["n"] / tot.loc[top.index]).round(2).values,
})
brand = brand[brand.key.str.len() >= 3]
brand.to_csv(ROOT / "data" / "brand_index.csv", index=False)
print(f"brand_index.csv: {len(brand):,} keys")

# ---- generics -> drugs_database.csv --------------------------------------
curated = pd.read_csv(ROOT / "data" / "drugs_database.csv")
curated = curated[curated.drug_id <= 1000]  # keep hand-written rows only (re-runnable)
have = set(curated.name.str.lower())
gens = pd.concat([df.g1, df.g2]).dropna()
counts = gens.value_counts()
strength = {}
for col, gcol in (("short_composition1", "g1"), ("short_composition2", "g2")):
    for comp, g in df[[col, gcol]].dropna().itertuples(index=False):
        m = re.search(r"\((.*?)\)", comp)
        if m:
            strength.setdefault(g, set()).add(m.group(1).strip())
extra = []
next_id = 1001
for g, n in counts.items():
    if g.lower() in have or len(g) < 3:
        continue
    extra.append({
        "drug_id": next_id, "name": g, "generic_name": g, "category": "",
        "strength": json.dumps(sorted(strength.get(g, []))[:8]), "approved": True,
        "side_effects": "",
    })
    next_id += 1
full = pd.concat([curated, pd.DataFrame(extra)], ignore_index=True)
full.to_csv(ROOT / "data" / "drugs_database.csv", index=False)
print(f"drugs_database.csv: {len(curated)} curated + {len(extra):,} from dataset = {len(full):,}")
