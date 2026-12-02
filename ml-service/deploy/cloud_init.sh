#!/bin/bash
# Runs once on the new Oracle server (Ubuntu 22.04, ARM). Installs Docker, gets the code and
# Mahi's fine-tuned TrOCR model, and starts the RxGuard ML service on port 7860.
# Progress: /var/log/rxguard-setup.log   (status line also at http://<ip>:7860/ once running)
exec > /var/log/rxguard-setup.log 2>&1
set -x
BRANCH=ml-test
MODEL_FOLDER_ID=1_HOfWeupcZQC0DvIbw-haLvqHkQS395G

# Oracle's Ubuntu image blocks everything except SSH in iptables: open the ML port
iptables -I INPUT 6 -m state --state NEW -p tcp --dport 7860 -j ACCEPT
netfilter-persistent save || true

export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y docker.io git python3-pip
systemctl enable --now docker
pip3 install -q gdown

mkdir -p /opt/rxguard && cd /opt/rxguard
git clone --depth 1 -b $BRANCH https://github.com/mahijain27/hustlers

# Fine-tuned TrOCR (public Drive folder); retry because Drive sometimes rate-limits big files
for i in 1 2 3 4 5; do
  gdown --folder "https://drive.google.com/drive/folders/$MODEL_FOLDER_ID" -O /opt/rxguard/model && break
  sleep 60
done
MODEL_DIR=$(dirname "$(find /opt/rxguard/model -name config.json | head -1)")
ls -la "$MODEL_DIR"

docker build -t rxguard-ml /opt/rxguard/hustlers/ml-service
EXTRA=""
if [ -f "$MODEL_DIR/model.safetensors" ] || [ -f "$MODEL_DIR/pytorch_model.bin" ]; then
  EXTRA="-v $MODEL_DIR:/model:ro -e TROCR_MODEL=/model -e TROCR_UNIT=word"
else
  echo "Fine-tuned model missing - starting with the base TrOCR"
fi
docker run -d --restart unless-stopped --name rxguard-ml -p 7860:7860 -e USE_TROCR=true $EXTRA rxguard-ml
echo "RXGUARD SETUP DONE $(date)"
