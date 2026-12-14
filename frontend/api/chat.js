// Vercel Serverless Function: /api/chat
// Grounded RAG AI Tutor for "Strategic Lessons from Mahābhārata"
// Zero hardcoded secrets — reads GEMINI_API_KEY / GEMINI_API_KEY_1 / GEMINI_API_KEY_2 / OPENAI_API_KEY from env.
// Automatically falls back to deterministic extractive RAG with page citations when keys are absent or rate-limited.
import { runRagChat } from './_rag/rag_handler.js';

const rateLimit = new Map();
const MAX_REQUESTS_PER_MINUTE = 15;
const WINDOW_MS = 60 * 1000;
let globalRequests = 0;
const MAX_GLOBAL_DAILY = 1000;

export default async function handler(req, res) {
  const origin = req.headers.origin || req.headers.referer || '';
  const isLocal = !origin || origin.includes('localhost') || origin.includes('127.0.0.1');
  const isProd =
    origin.includes('maom-project-2-adm.vercel.app') ||
    (origin.includes('maom-project-2') && origin.includes('.vercel.app'));

  if (!isLocal && !isProd && process.env.NODE_ENV === 'production') {
    return res.status(403).json({ error: 'Forbidden origin' });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (globalRequests >= MAX_GLOBAL_DAILY) {
    return res.status(429).json({ error: 'Global daily API budget exceeded.' });
  }

  const ip = req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown';
  const now = Date.now();
  const entry = rateLimit.get(ip);
  if (!entry || now - entry.startTime > WINDOW_MS) {
    rateLimit.set(ip, { count: 1, startTime: now });
  } else if (entry.count >= MAX_REQUESTS_PER_MINUTE) {
    return res.status(429).json({ error: 'Too many requests. Please wait a minute.' });
  } else {
    entry.count++;
  }
  if (Math.random() < 0.05) {
    for (const [k, v] of rateLimit.entries()) {
      if (now - v.startTime > WINDOW_MS) rateLimit.delete(k);
    }
  }

  const { message, history, currentChapter } = req.body || {};
  if (!message || typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ error: 'message is required' });
  }
  if (message.length > 2000) {
    return res.status(400).json({ error: 'message too long (max 2000 chars)' });
  }

  globalRequests++;

  try {
    const result = await runRagChat({
      message: message.trim(),
      history: Array.isArray(history) ? history : [],
      currentChapter: currentChapter ?? null,
    });
    return res.status(200).json(result);
  } catch (e) {
    console.error('[api/chat] Handler error:', e?.message || e);
    return res.status(500).json({ error: 'RAG tutor error: ' + (e?.message || 'Internal error') });
  }
}
