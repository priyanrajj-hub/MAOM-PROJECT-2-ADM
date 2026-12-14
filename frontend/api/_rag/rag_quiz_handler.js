import { loadIndex, foldText, tokenize } from './retriever.js';

const GEMINI_MODELS = [
  'gemini-3.1-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3.5-flash-lite',
  'gemini-3-flash-preview',
];

const FORBIDDEN_RE = /\bOp\s*[A-D]\b|\(Correct\)|placeholder|lorem ipsum|\bTBD\b|option A represents the correct/i;
const POS_EXPL_RE = /\b(first|second|third|fourth|last)\s+option\b|\boption\s+[A-D]\b/i;

function getGeminiKeys() {
  const keys = [];
  for (const name of ['GEMINI_API_KEY', 'GEMINI_API_KEY_1', 'GEMINI_API_KEY_2', 'GEMINI_API_KEY_FALLBACK']) {
    const val = process.env[name];
    if (val && val.trim() && !keys.includes(val.trim())) {
      keys.push(val.trim());
    }
  }
  return keys;
}

function shuffle(arr) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function extractJson(raw) {
  let s = String(raw || '').trim();
  if (s.startsWith('```')) {
    s = s.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }
  try {
    return JSON.parse(s);
  } catch {
    const m = s.match(/\{[\s\S]*\}/);
    if (m) return JSON.parse(m[0]);
    throw new Error('Invalid JSON from model');
  }
}

function cleanWordSet(text) {
  return new Set(
    foldText(text)
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length >= 3)
  );
}

function selectChapterChunks(chapter, focusTopic = '', maxChunks = 10) {
  const idx = loadIndex();
  const chChunks = idx.chunks.filter(c => c.c === chapter);
  if (chChunks.length === 0) return { chunks: [], chapterTitle: `Chapter ${chapter}` };

  const chapterTitle = (idx.chapters && idx.chapters[String(chapter)]) || `Chapter ${chapter}`;
  const topicTokens = [...new Set(tokenize(focusTopic || ''))];

  let picked = [];
  if (topicTokens.length > 0) {
    // Score chapter chunks against the user's focus topic via TF overlap + book priority
    const scored = chChunks.map(c => {
      let score = 0;
      for (const t of topicTokens) {
        if (c.tf[t]) score += (idx.idf[t] || 1) * (1 + Math.log1p(c.tf[t]));
      }
      if (c.s === 1) score *= 1.2;
      return { c, score };
    });
    scored.sort((a, b) => b.score - a.score);
    picked = scored.filter(x => x.score > 0).slice(0, maxChunks).map(x => x.c);
  }

  // Fill or sample evenly across verbatim book pages for fresh question diversity
  if (picked.length < Math.min(6, maxChunks)) {
    const bookOnly = chChunks.filter(c => c.s === 1);
    const pool = bookOnly.length >= 6 ? bookOnly : chChunks;
    const shuffledPool = shuffle(pool);
    const existingIds = new Set(picked.map(c => c.id));
    for (const c of shuffledPool) {
      if (picked.length >= maxChunks) break;
      if (!existingIds.has(c.id)) {
        picked.push(c);
        existingIds.add(c.id);
      }
    }
  }

  return { chunks: picked, chapterTitle };
}

function verifyGeneratedQuestion(q, corpusWords, validPages, existingNormStems, chapter, domain) {
  const stem = String(q?.stem || '').trim();
  const opts = Array.isArray(q?.options) ? q.options.map(o => String(o || '').trim()) : [];
  let ans = String(q?.answer || '').trim();
  const expl = String(q?.explanation || '').trim();
  const quote = String(q?.source_quote || '').trim();
  const diff = Number(q?.difficulty);

  if (stem.length < 18 || (!stem.includes('?') && !stem.includes(':'))) return null;
  if (opts.length !== 4 || opts.some(o => !o)) return null;
  if (new Set(opts.map(o => foldText(o))).size !== 4) return null;
  if (!opts.includes(ans)) {
    const found = opts.find(o => o.toLowerCase() === ans.toLowerCase());
    if (!found) return null;
    ans = found;
  }
  if (!Number.isInteger(diff) || diff < 1 || diff > 5) return null;
  if (expl.length < 30 || POS_EXPL_RE.test(expl)) return null;
  if (FORBIDDEN_RE.test(JSON.stringify(q))) return null;

  // Dedupe against existing chapter & generated questions
  const normStem = foldText(stem).replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  if (existingNormStems.has(normStem)) return null;
  // Soft Jaccard check
  const sig = new Set(normStem.split(' ').filter(w => w.length >= 4));
  for (const prev of existingNormStems) {
    const psig = new Set(prev.split(' ').filter(w => w.length >= 4));
    if (!psig.size || !sig.size) continue;
    let inter = 0;
    for (const w of sig) if (psig.has(w)) inter++;
    const union = sig.size + psig.size - inter;
    if (union > 0 && inter / union >= 0.72) return null;
  }

  // Anti-hallucination verbatim source_quote containment check!
  const qWords = [...cleanWordSet(quote)];
  if (qWords.length < 4) return null;
  const hits = qWords.filter(w => corpusWords.has(w)).length;
  if (hits / qWords.length < 0.70) return null;

  const bp = Number.isInteger(Number(q?.book_page)) ? Number(q.book_page) : null;
  if (validPages.size > 0 && bp !== null && !validPages.has(bp) && !validPages.has(bp - 1) && !validPages.has(bp + 1)) {
    return null;
  }

  existingNormStems.add(normStem);
  return {
    id: `rag-ch${String(chapter).padStart(2, '0')}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    chapter,
    domain,
    difficulty: diff,
    section: String(q?.section || 'Book Excerpt').slice(0, 120),
    book_page: bp,
    source_quote: quote,
    stem,
    options: shuffle(opts),
    answer: ans,
    explanation: expl,
    verified: true,
    generatedByRag: true,
  };
}

async function callGeminiJson(keys, prompt) {
  for (const key of keys) {
    for (const model of GEMINI_MODELS) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 24000);
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: {
                temperature: 0.45,
                maxOutputTokens: 8192,
                responseMimeType: 'application/json',
              },
            }),
          }
        );
        clearTimeout(timer);
        if (!res.ok) continue;
        const data = await res.json();
        const txt = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (txt) return { parsed: extractJson(txt), provider: `gemini:${model}` };
      } catch {
        // try next model/key
      }
    }
  }
  return null;
}

export async function generateRagQuestions({
  chapter,
  count = 5,
  difficulty = 'all',
  topic = '',
  domain = 'Dharma & Ethics',
  excludeStems = [],
}) {
  const ch = Number(chapter);
  if (!Number.isInteger(ch) || ch < 1 || ch > 15) {
    throw new Error('chapter must be an integer between 1 and 15');
  }
  const safeCount = Math.min(10, Math.max(1, Number(count) || 5));
  const requestCount = Math.min(14, safeCount + 4); // over-request so anti-hallucination filter still hits safeCount

  const { chunks, chapterTitle } = selectChapterChunks(ch, topic, 10);
  if (chunks.length === 0) {
    return {
      questions: [],
      chapter: ch,
      generatedCount: 0,
      rejectedCount: 0,
      grounded: false,
      error: 'No indexed book passages found for this chapter.',
    };
  }

  const keys = getGeminiKeys();
  if (keys.length === 0) {
    return {
      questions: [],
      chapter: ch,
      generatedCount: 0,
      rejectedCount: 0,
      grounded: false,
      error: 'Live AI RAG quiz generation requires GEMINI_API_KEY configured on the server.',
    };
  }

  const diffInstruction =
    difficulty === 'easy'
      ? 'Use difficulties 1–2 (direct recall and key facts).'
      : difficulty === 'mid'
      ? 'Use difficulty 3 (comprehension, comparisons, motives).'
      : difficulty === 'hard'
      ? 'Use difficulties 4–5 (analytical dilemmas, quotes, synthesis, ADM application).'
      : 'Mix difficulties across 1–5 evenly.';

  const avoidList = (Array.isArray(excludeStems) ? excludeStems : [])
    .slice(-50)
    .map(s => `- ${String(s).slice(0, 95)}`)
    .join('\n');

  const sourceBlock = chunks
    .map((c, i) => `PASSAGE ${i + 1} [Ch. ${c.c}, ${c.s === 1 && c.p != null ? `p. ${c.p}` : `pp. ${c.pr || ''} Notes`}] (${c.h}):\n${c.t}`)
    .join('\n\n---\n\n');

  const prompt = `Generate ${requestCount} brand-new, zero-error, strictly grounded MCQs from the RETRIEVED PASSAGES of Chapter ${ch}: "${chapterTitle}" of "Strategic Lessons from Mahābhārata".
${topic ? `Focus especially on: "${String(topic).slice(0, 120)}".` : ''}
${diffInstruction}

STRICT ANTI-HALLUCINATION RULES:
1. EVERY question MUST come strictly from the PASSAGES below. Zero outside trivia!
2. Include ` + '`book_page`' + ` (integer matching the passage header), ` + '`source_quote`' + ` (exact 8–22 word verbatim substring from the passages proving the answer!), and ` + '`section`' + `.
3. Exactly 4 distinct, plausible, balanced-length options (NO "Op A", NO "(Correct)", NO "All/None of the above").
4. ` + '`explanation`' + ` (2–3 sentences) cites ` + '`(p. X)`' + ` and NEVER uses "first option", "second option", or "Option A/B/C/D".
5. Do NOT repeat or closely paraphrase any question below:
${avoidList || '(none)'}

Return ONLY valid JSON:
{
  "questions": [
    {
      "difficulty": 3,
      "section": "<section>",
      "book_page": <int>,
      "source_quote": "<verbatim 8-22 words>",
      "stem": "<clear question ending in ?>",
      "options": ["<opt1>", "<opt2>", "<opt3>", "<opt4>"],
      "answer": "<exact copy of ONE option>",
      "explanation": "<book-cited explanation>"
    }
  ]
}

RETRIEVED PASSAGES:
${sourceBlock}`;

  const llm = await callGeminiJson(keys, prompt);
  if (!llm) {
    return {
      questions: [],
      chapter: ch,
      generatedCount: 0,
      rejectedCount: 0,
      grounded: false,
      error: 'AI provider temporarily unavailable or rate-limited. Please try again in a moment.',
    };
  }

  const corpusWords = cleanWordSet(chunks.map(c => c.t).join(' '));
  const validPages = new Set(chunks.map(c => c.p).filter(p => Number.isInteger(p)));
  const existingNormStems = new Set(
    (Array.isArray(excludeStems) ? excludeStems : []).map(s =>
      foldText(s).replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim()
    )
  );

  const candidates = Array.isArray(llm.parsed?.questions) ? llm.parsed.questions : [];
  const verified = [];
  let rejectedCount = 0;
  for (const q of candidates) {
    const ok = verifyGeneratedQuestion(q, corpusWords, validPages, existingNormStems, ch, domain);
    if (ok && verified.length < safeCount) {
      verified.push(ok);
    } else if (!ok) {
      rejectedCount++;
    }
  }

  return {
    questions: verified,
    chapter: ch,
    chapterTitle,
    generatedCount: verified.length,
    rejectedCount,
    grounded: verified.length > 0,
    provider: llm.provider,
    sourcePages: [...validPages].sort((a, b) => a - b),
  };
}
