// Vercel Serverless Function: /api/generate-questions
// On-demand grounded AI RAG MCQ generator with strict quote-containment anti-hallucination guard.
import { generateRagQuestions } from './_rag/rag_quiz_handler.js';

const rateLimit = new Map();
const MAX_REQUESTS_PER_MINUTE = 8;
const WINDOW_MS = 60 * 1000;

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

  const ip = req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown';
  const now = Date.now();
  const entry = rateLimit.get(ip);
  if (!entry || now - entry.startTime > WINDOW_MS) {
    rateLimit.set(ip, { count: 1, startTime: now });
  } else if (entry.count >= MAX_REQUESTS_PER_MINUTE) {
    return res.status(429).json({ error: 'Rate limit reached. Please wait a minute before generating more questions.' });
  } else {
    entry.count++;
  }

  const { chapter, count, difficulty, topic, domain, excludeStems } = req.body || {};
  const ch = Number(chapter);
  if (!Number.isInteger(ch) || ch < 1 || ch > 15) {
    return res.status(400).json({ error: 'Valid chapter (1-15) is required' });
  }

  try {
    const result = await generateRagQuestions({
      chapter: ch,
      count: Math.min(10, Math.max(1, Number(count) || 5)),
      difficulty: typeof difficulty === 'string' ? difficulty : 'all',
      topic: typeof topic === 'string' ? topic.slice(0, 120) : '',
      domain: typeof domain === 'string' ? domain.slice(0, 60) : 'Dharma & Ethics',
      excludeStems: Array.isArray(excludeStems) ? excludeStems.slice(-80) : [],
    });
    if (!result.grounded && result.error) {
      return res.status(503).json(result);
    }
    return res.status(200).json(result);
  } catch (e) {
    console.error('[api/generate-questions] Error:', e?.message || e);
    return res.status(500).json({ error: e?.message || 'Failed to generate RAG questions' });
  }
}
