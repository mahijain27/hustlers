#!/bin/bash
# Whole pipeline in the background; progress goes to $LOG (on Google Drive) so a dropped browser connection loses nothing.
set -e
OUTDIR=${OUTDIR:-/content/drive/MyDrive/rxguard}; mkdir -p $OUTDIR; LOG=$OUTDIR/train.log
{
echo "== start $(date)"; nvidia-smi -L
pip -q install easyocr==1.7.2 rapidfuzz jiwer pylance
mkdir -p /content/data && cd /content/data
[ -d rxhandbd ] || { wget -q -O rxhandbd.zip 'https://zenodo.org/records/18478741/files/RxHandBD.zip?download=1' && python -c "import zipfile;zipfile.ZipFile('rxhandbd.zip').extractall('rxhandbd')"; }
cd /content/hustlers/ml-service/notebooks/ft
python -u prep.py
FT_OUT=$OUTDIR/rxguard-trocr python -u train.py
echo "== done $(date)"
} > $LOG 2>&1
