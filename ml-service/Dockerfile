# Hugging Face Docker Space for the RxGuard ML service
FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 \
    HOME=/home/user PATH=/home/user/.local/bin:$PATH \
    EASYOCR_MODULE_PATH=/home/user/app/models/ocr_cache \
    USE_TROCR=true TROCR_MODEL=microsoft/trocr-base-handwritten

RUN apt-get update && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

RUN useradd -m -u 1000 user
USER user
WORKDIR /home/user/app

COPY --chown=user requirements.txt .
RUN pip install --no-cache-dir --user -r requirements.txt \
    && python -m spacy download en_core_web_sm

COPY --chown=user . .

# Bake the EasyOCR weights into the image so the first scan is not slow
RUN python -c "import easyocr; easyocr.Reader(['en'], gpu=False, model_storage_directory='./models/ocr_cache')"
# Bake Mahi's TrOCR handwriting model too (read line by line for handwritten prescriptions)
RUN python -c "from transformers import VisionEncoderDecoderModel as M, ViTImageProcessor as P, AutoTokenizer as T; n='microsoft/trocr-base-handwritten'; M.from_pretrained(n); P.from_pretrained(n); T.from_pretrained(n)"

EXPOSE 7860
CMD ["python", "app.py"]
