# Hugging Face Docker Space for the RxGuard ML service
FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 \
    HOME=/home/user PATH=/home/user/.local/bin:$PATH \
    EASYOCR_MODULE_PATH=/home/user/app/models/ocr_cache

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

EXPOSE 7860
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "7860", "--workers", "1"]
