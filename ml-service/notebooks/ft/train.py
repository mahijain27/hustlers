# Fine-tune Mahi's TrOCR (microsoft/trocr-base-handwritten) on handwritten prescription words.
# Prints accuracy BEFORE and AFTER on held-out test words.
import os, random, time, math, functools, builtins
print = functools.partial(builtins.print, flush=True)
import pandas as pd, numpy as np, torch
from PIL import Image, ImageFilter
from rapidfuzz import process, fuzz
from transformers import TrOCRProcessor, VisionEncoderDecoderModel
import jiwer

EPOCHS = int(os.getenv('FT_EPOCHS', '6')); BATCH = 16; LR = 3e-5
BASE = 'microsoft/trocr-base-handwritten'; OUT = os.getenv('FT_OUT', '/content/ft/rxguard-trocr')
dev = 'cuda'
data = pd.read_csv('/content/ft/all.csv')
train, test = data[data.split == 'train'].reset_index(drop=True), data[data.split == 'test'].reset_index(drop=True)
VOCAB = sorted(set(data.text))  # closed list of medicine / prescription words (like RxGuard's correction step)
proc = TrOCRProcessor.from_pretrained(BASE)
model = VisionEncoderDecoderModel.from_pretrained(BASE).to(dev)
model.config.decoder_start_token_id = proc.tokenizer.cls_token_id
model.config.pad_token_id = proc.tokenizer.pad_token_id
model.config.eos_token_id = proc.tokenizer.sep_token_id

def load(p, aug=False):
    im = Image.open(p).convert('RGB')
    if aug:
        if random.random() < 0.5: im = im.rotate(random.uniform(-4, 4), fillcolor=(255, 255, 255))
        if random.random() < 0.3: im = im.filter(ImageFilter.GaussianBlur(random.uniform(0.3, 1.0)))
    return im

@torch.no_grad()
def evaluate(tag, n=None):
    model.eval(); df = test if n is None else test.sample(n, random_state=0)
    preds = []
    for i in range(0, len(df), 32):
        ims = [load(p) for p in df.path[i:i + 32]]
        pv = proc(images=ims, return_tensors='pt').pixel_values.to(dev)
        with torch.autocast('cuda', dtype=torch.float16):
            ids = model.generate(pv, max_new_tokens=24, num_beams=4)
        preds += [t.strip() for t in proc.batch_decode(ids, skip_special_tokens=True)]
    gold = list(df.text)
    exact = np.mean([p.lower() == g.lower() for p, g in zip(preds, gold)])
    cer = jiwer.cer([g.lower() for g in gold], [p.lower() or '-' for p in preds])
    fixed = [process.extractOne(p, VOCAB, scorer=fuzz.WRatio)[0] if p else '' for p in preds]
    corrected = np.mean([f.lower() == g.lower() for f, g in zip(fixed, gold)])
    print(f'[{tag}] words={len(df)}  exact={exact:.1%}  CER={cer:.1%}  after RapidFuzz correction={corrected:.1%}')
    for p, f, g in list(zip(preds, fixed, gold))[:8]: print(f'   read "{p}"  -> "{f}"   (truth "{g}")')
    return dict(exact=exact, cer=cer, corrected=corrected)

before = evaluate('BEFORE fine-tune')
opt = torch.optim.AdamW(model.parameters(), lr=LR, weight_decay=0.01)
steps = EPOCHS * math.ceil(len(train) / BATCH)
sched = torch.optim.lr_scheduler.OneCycleLR(opt, max_lr=LR, total_steps=steps, pct_start=0.1)
scaler = torch.cuda.amp.GradScaler()
t0 = time.time()
for ep in range(EPOCHS):
    model.train(); idx = np.random.permutation(len(train)); tot = 0
    for b in range(0, len(idx), BATCH):
        rows = train.iloc[idx[b:b + BATCH]]
        pv = proc(images=[load(p, True) for p in rows.path], return_tensors='pt').pixel_values.to(dev)
        lab = proc.tokenizer(list(rows.text), padding=True, max_length=32, truncation=True, return_tensors='pt').input_ids
        lab[lab == proc.tokenizer.pad_token_id] = -100
        with torch.autocast('cuda', dtype=torch.float16):
            loss = model(pixel_values=pv, labels=lab.to(dev)).loss
        opt.zero_grad(); scaler.scale(loss).backward(); scaler.unscale_(opt)
        torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0); scaler.step(opt); scaler.update(); sched.step()
        tot += loss.item()
    print(f'epoch {ep + 1}/{EPOCHS}  loss={tot / math.ceil(len(idx) / BATCH):.3f}  {(time.time() - t0) / 60:.1f} min')
    evaluate(f'after epoch {ep + 1}', n=300)
after = evaluate('AFTER fine-tune')
model.save_pretrained(OUT); proc.save_pretrained(OUT)
print('\nSUMMARY  exact %.1f%% -> %.1f%% | CER %.1f%% -> %.1f%% | with correction %.1f%% -> %.1f%%' % (
    100 * before['exact'], 100 * after['exact'], 100 * before['cer'], 100 * after['cer'], 100 * before['corrected'], 100 * after['corrected']))
print('saved to', OUT)
