import fs from 'fs/promises';
import logger from '../utils/logger.js';

/**
 * Client for the RxGuard ML service (Mahi's Python models on Hugging Face).
 *   ML_API_URL  e.g. https://<user>-rxguard-ml.hf.space
 *   ML_API_KEY  optional shared secret (sent as x-api-key)
 */
const baseUrl = () => (process.env.ML_API_URL || '').replace(/\/+$/, '');

const headers = () => (process.env.ML_API_KEY ? { 'x-api-key': process.env.ML_API_KEY } : {});

export class MlServiceError extends Error {
    constructor(message, { waking = false } = {}) {
        super(message);
        this.waking = waking;
    }
}

async function call(pathname, init, timeoutMs) {
    if (!baseUrl()) throw new MlServiceError('ML service is not configured (ML_API_URL missing).');
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
        const res = await fetch(`${baseUrl()}${pathname}`, { ...init, signal: ctrl.signal });
        const text = await res.text();
        // A sleeping Hugging Face Space answers with an HTML "building / starting" page
        if (!res.ok || text.trim().startsWith('<')) {
            const waking = res.status === 503 || res.status === 502 || text.includes('Starting') || text.includes('Building');
            throw new MlServiceError(
                waking ? 'The AI engine is waking up. Please try again in about a minute.' : `ML service error ${res.status}: ${text.slice(0, 200)}`,
                { waking }
            );
        }
        return JSON.parse(text);
    } catch (err) {
        if (err.name === 'AbortError') {
            throw new MlServiceError('The AI engine took too long (it may be waking up). Please try again in a minute.', { waking: true });
        }
        if (err instanceof MlServiceError) throw err;
        throw new MlServiceError(`Could not reach the AI engine: ${err.message}`, { waking: true });
    } finally {
        clearTimeout(timer);
    }
}

/** Run OCR -> NER -> correction -> validation -> interactions on an uploaded image. */
export async function analyzePrescriptionImage(filePath, mimetype = 'image/jpeg') {
    const buf = await fs.readFile(filePath);
    const started = Date.now();
    const result = await call(
        '/analyze',
        { method: 'POST', body: buf, headers: { ...headers(), 'Content-Type': mimetype || 'application/octet-stream' } },
        55000
    );
    logger.info(`ML analyze finished in ${Date.now() - started}ms (${result.medicines?.length ?? 0} medicines)`);
    return result;
}

/** Pairwise interaction check for a list of drug names. */
export async function checkDrugList(drugs) {
    return call(
        '/interactions',
        { method: 'POST', body: JSON.stringify({ drugs }), headers: { ...headers(), 'Content-Type': 'application/json' } },
        30000
    );
}

/** Brand + generic name suggestions for the interaction checker / prescription form. */
export async function searchMedicines(q, limit = 8) {
    return call(`/search?q=${encodeURIComponent(q)}&limit=${limit}`, { method: 'GET', headers: headers() }, 15000);
}

/** Cheap ping used to wake a sleeping Space. */
export async function mlHealth() {
    return call('/', { method: 'GET', headers: headers() }, 20000);
}
