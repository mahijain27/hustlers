# Build train/test lists from RxHandBD (Zenodo) + Doctor's Handwritten Prescription BD (HF mirror)
import os, glob, io, subprocess, random
import pandas as pd
from PIL import Image
os.makedirs('/content/ft', exist_ok=True)
rows = []
# RxHandBD: Train_Set/Test_Set + Train_Label.csv / Test_Labels.csv  (columns Images, Text)
for split, folder, csv in [('train', 'Train_Set', 'Train_Label.csv'), ('test', 'Test_Set', 'Test_Labels.csv')]:
    df = pd.read_csv(f'/content/data/rxhandbd/{csv}')
    for img, txt in zip(df['Images'], df['Text']):
        p = f'/content/data/rxhandbd/{folder}/{img}'
        if isinstance(txt, str) and txt.strip() and os.path.exists(p):
            rows.append(('rxhandbd', split, p, txt.strip()))
# BD words (78 medicines) from the Lance mirror on Hugging Face
subprocess.run('pip -q install pylance', shell=True)
from huggingface_hub import snapshot_download
import lance
root = snapshot_download('lance-format/handwriting-ocr', repo_type='dataset')
os.makedirs('/content/ft/bd', exist_ok=True)
for split in ['train', 'validation', 'test']:
    path = f'{root}/data/{split}.lance'
    if not os.path.exists(path): print('missing', path); continue
    t = lance.dataset(path).to_table(columns=['id', 'image', 'medicine_name']).to_pylist()
    for r in t:
        p = f"/content/ft/bd/{r['id']}.png"
        if not os.path.exists(p):
            open(p, 'wb').write(r['image'])
        rows.append(('bdwords', 'test' if split == 'test' else 'train', p, r['medicine_name'].strip()))
data = pd.DataFrame(rows, columns=['source', 'split', 'path', 'text'])
data.to_csv('/content/ft/all.csv', index=False)
print(data.groupby(['source', 'split']).size())
print('unique labels:', data.text.nunique())
# Show a few images so we can see how words were cropped (stretched vs padded)
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
fig, ax = plt.subplots(2, 6, figsize=(14, 5))
for a, (_, r) in zip(ax.flat, data.groupby('source').sample(6, random_state=1).iterrows()):
    im = Image.open(r.path); a.imshow(im, cmap='gray'); a.set_title(f'{r.text}\n{im.size}', fontsize=8); a.axis('off')
plt.tight_layout(); plt.savefig('/content/ft/samples.png')
