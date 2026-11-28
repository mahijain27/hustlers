# Exploration: original RxHandBD images, Mendeley file API, HF mirror of the BD words dataset
import os, subprocess, zipfile, glob, json, requests
os.chdir('/content/data')
def get(url, out):
    r = subprocess.run(['wget', '-q', '-O', out, url]); ok = r.returncode == 0 and os.path.getsize(out) > 1000
    print('OK  ' if ok else 'FAIL', out, os.path.getsize(out) if os.path.exists(out) else 0); return ok
if get('https://zenodo.org/records/18478741/files/RxHand%20Original.zip?download=1', 'rxorig.zip'):
    zipfile.ZipFile('rxorig.zip').extractall('rxorig')
    dirs = {}
    for p in glob.glob('rxorig/**/*', recursive=True):
        if p.lower().endswith(('.jpg', '.jpeg', '.png')): dirs[os.path.dirname(p)] = dirs.get(os.path.dirname(p), 0) + 1
    print(dirs)
    for f in glob.glob('rxorig/**/*.csv', recursive=True): print(f, open(f).read(200))
    from PIL import Image
    for p in glob.glob('rxorig/**/*.jpg', recursive=True)[:5]: print(p, Image.open(p).size)
for ds, ver in [('tg2hm7n2bs', 1), ('zjjtptvn6f', 2)]:
    try:
        r = requests.get(f'https://data.mendeley.com/public-api/datasets/{ds}/files?folder_id=root&version={ver}', timeout=30,
                         headers={'Accept': 'application/vnd.mendeley-public-dataset.1+json'})
        print(ds, r.status_code, r.text[:1500])
    except Exception as e: print(ds, 'ERR', e)
try:
    from huggingface_hub import list_repo_files
    print('HF files:', list_repo_files('lance-format/handwriting-ocr', repo_type='dataset')[:40])
except Exception as e: print('HF ERR', e)
