// Vercel serverless entry: reuses the Express app without app.listen().
import mongoose from 'mongoose';
import app from '../src/app.js';
import { env } from '../src/config/env.js';

let conn = null;
async function ensureDB() {
  if (mongoose.connection.readyState === 1) return;
  if (!conn) conn = mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 8000 });
  try { await conn; } catch (e) { conn = null; throw e; }
}

export default async function handler(req, res) {
  try {
    await ensureDB();
  } catch (e) {
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ message: 'Database unavailable', error: e.message }));
  }
  return app(req, res);
}
