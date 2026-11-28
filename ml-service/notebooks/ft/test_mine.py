# Run the full RxGuard pipeline (Mahi's models) with the FINE-TUNED TrOCR on uploaded prescriptions.
# Use in Colab:  up = files.upload()  then  %run -i test_mine.py
import os, sys, time
MODEL = '/content/drive/MyDrive/rxguard/rxguard-trocr'
os.environ.update(USE_TROCR='true', TROCR_MODEL=MODEL, TROCR_UNIT='word', TROCR_BUDGET_S='120', TROCR_MAX_WORDS='150')
os.chdir('/content/hustlers/ml-service'); sys.path.insert(0, os.getcwd())
import app, torch
if torch.cuda.is_available():
    app.ocr.trocr_model.to('cuda')
print('Fine-tuned TrOCR loaded from', MODEL)
for name, raw in up.items():
    print('=' * 70); print(name)
    for trocr in (False, True):
        app.USE_TROCR = trocr
        t = time.time(); r = app.analyze_path(app._prepare_image(raw)); secs = time.time() - t
        label = 'EasyOCR + FINE-TUNED TrOCR' if trocr else 'EasyOCR only             '
        meds = [f"{m['name']} (read as '{m['detectedAs']}')" for m in r['medicines']]
        print(f"\n[{label}] {secs:.0f}s -> {len(meds)} medicine(s): {meds or 'none'}")
        if trocr:
            print('  Lines after TrOCR re-read the unsure words:')
            for line in r['ocr']['handwritingLines']:
                print('    ', line)
        if r['interactions']:
            print('  Interactions:', [f"{i['drug1']}+{i['drug2']} {i['severity']}" for i in r['interactions']])
    print('  Risk level:', r['riskLevel'])
