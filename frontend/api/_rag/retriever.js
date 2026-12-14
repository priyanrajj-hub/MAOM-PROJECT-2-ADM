import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
let cachedIndex = null;

const STOPWORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'been', 'being', 'but', 'by',
  'can', 'did', 'do', 'does', 'for', 'from', 'had', 'has', 'have', 'he',
  'her', 'here', 'him', 'his', 'how', 'i', 'if', 'in', 'into', 'is', 'it',
  'its', 'may', 'me', 'more', 'most', 'my', 'no', 'not', 'of', 'on', 'one',
  'or', 'other', 'our', 'out', 'she', 'should', 'so', 'some', 'such', 'than',
  'that', 'the', 'their', 'them', 'then', 'there', 'these', 'they', 'this',
  'those', 'to', 'too', 'up', 'us', 'very', 'was', 'we', 'were', 'what',
  'when', 'where', 'which', 'who', 'whom', 'why', 'will', 'with', 'would',
  'you', 'your', 'about', 'also', 'all', 'any', 'because', 'between', 'both',
  'could', 'each', 'even', 'many', 'much', 'only', 'over', 'same', 'still',
  'tell', 'explain', 'describe', 'please', 'give', 'know', 'chapter', 'ch',
  'book', 'lesson', 'page', 'pages', 'mean', 'meaning', 'say', 'says',
]);

const SYNONYM_MAP = {
  bhishma: 'bhisma',
  krishna: 'krsna',
  krisna: 'krsna',
  mahabharata: 'mahabharata',
  shloka: 'sloka',
  shlokas: 'sloka',
  slokas: 'sloka',
  shanti: 'santi',
  ashwatthama: 'asvatthama',
  dhrtarashtra: 'dhrtarastra',
  dhritarashtra: 'dhrtarastra',
  yudhishthira: 'yudhisthira',
  yajnaseni: 'yajnaseni',
  draupadi: 'draupadi',
  dushasana: 'duhsasana',
  dussasana: 'duhsasana',
  shakuni: 'sakuni',
  shishupala: 'sisupala',
  ashoka: 'asoka',
  parashurama: 'parasurama',
  vyadha: 'vyadha',
  kausika: 'kausika',
  kaushika: 'kausika',
  sankara: 'sankara',
  shankara: 'sankara',
  sankaracharya: 'sankaracarya',
  shankaracharya: 'sankaracarya',
  ashram: 'asrama',
  ashrama: 'asrama',
  sanatsujata: 'sanatsujata',
  sanatsujatiya: 'sanatsujatiya',
  moksha: 'moksa',
  purushartha: 'purusartha',
  purusharthas: 'purusartha',
  purusarthas: 'purusartha',
  vishwarupa: 'visvarupa',
  vishvarupa: 'visvarupa',
  pratigna: 'pratijna',
  pandava: 'pandava',
  pandavas: 'pandava',
  kaurava: 'kaurava',
  kauravas: 'kaurava',
  kurukshetra: 'kuruksetra',
  rishis: 'rsi',
  rishi: 'rsi',
  upanishad: 'upanisad',
  upanishads: 'upanisad',
  samskritam: 'samskrta',
  sanskrit: 'samskrta',
  brahmana: 'brahmana',
  brahmin: 'brahmana',
  shastra: 'sastra',
  purana: 'purana',
  puranas: 'purana',
  veda: 'veda',
  vedas: 'veda',
  amritapuri: 'amrtapuri',
  aurobindo: 'aravinda',
  swargarohana: 'svargarohana',
  vow: 'pratijna',
  vows: 'pratijna',
  oath: 'pratijna',
  oaths: 'pratijna',
  butcher: 'vyadha',
  kingship: 'rajadharma',
  polity: 'rajadharma',
  peace: 'peace',
  deathlessness: 'deathlessness',
};

export function foldText(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function tokenize(s) {
  const folded = foldText(s);
  const words = folded.match(/[a-z0-9]+/g) || [];
  const out = [];
  for (let w of words) {
    if (w.length <= 1 || STOPWORDS.has(w)) continue;
    w = SYNONYM_MAP[w] || w;
    if (w.length > 4 && w.endsWith('ies')) {
      w = w.slice(0, -3) + 'y';
    } else if (w.length > 4 && w.endsWith('s') && !w.endsWith('ss')) {
      const cand = w.slice(0, -1);
      w = SYNONYM_MAP[cand] || cand;
    }
    out.push(w);
  }
  return out;
}

export function loadIndex() {
  if (cachedIndex) return cachedIndex;
  const candidates = [
    path.join(__dirname, 'rag_index.json'),
    path.join(process.cwd(), 'api', '_rag', 'rag_index.json'),
    path.join(process.cwd(), 'frontend', 'api', '_rag', 'rag_index.json'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      cachedIndex = JSON.parse(fs.readFileSync(p, 'utf8'));
      return cachedIndex;
    }
  }
  throw new Error('RAG index file (rag_index.json) not found. Run scripts/pipeline/03_build_rag_index.py');
}

export function detectChapterHint(query, currentChapter = null) {
  const m = String(query || '').match(/\b(?:chapter|ch\.?)\s*(\d{1,2})\b/i);
  if (m) {
    const ch = parseInt(m[1], 10);
    if (ch >= 1 && ch <= 15) return { chapter: ch, explicit: true };
  }
  const cur = Number(currentChapter);
  if (Number.isInteger(cur) && cur >= 1 && cur <= 15) {
    return { chapter: cur, explicit: false };
  }
  return { chapter: null, explicit: false };
}

export function retrieve(query, { topK = 6, currentChapter = null } = {}) {
  const idx = loadIndex();
  const qTokens = tokenize(query);
  const uniqueQ = [...new Set(qTokens)];
  const foldedQuery = foldText(query).replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const hint = detectChapterHint(query, currentChapter);

  if (uniqueQ.length === 0) {
    if (hint.chapter) {
      // User just asked e.g. "Explain chapter 7"
      const chChunks = idx.chunks
        .filter(c => c.c === hint.chapter)
        .sort((a, b) => b.s - a.s || (a.p || 999) - (b.p || 999))
        .slice(0, topK);
      return {
        results: chChunks.map((c, i) => formatCitation(c, idx, 6.0 - i * 0.2)),
        confidence: 'high',
        chapterHint: hint.chapter,
        coverage: 1,
        maxScore: 6.0,
      };
    }
    return { results: [], confidence: 'none', chapterHint: null, coverage: 0, maxScore: 0 };
  }

  const k1 = 1.5;
  const b = 0.75;
  const avgDl = idx.avg_dl || 160;
  const idfMap = idx.idf || {};
  const scored = [];

  for (const chunk of idx.chunks) {
    let bm25 = 0;
    let matchedTerms = 0;
    const tfMap = chunk.tf;

    for (const term of uniqueQ) {
      const tf = tfMap[term];
      if (!tf) continue;
      matchedTerms++;
      const idf = idfMap[term] || 1.0;
      const denom = tf + k1 * (1 - b + b * (chunk.dl / avgDl));
      bm25 += idf * ((tf * (k1 + 1)) / denom);
    }

    if (matchedTerms === 0) {
      // Allow explicit chapter overview requests to pull chapter chunks lightly
      if (hint.explicit && chunk.c === hint.chapter && chunk.s === 1) {
        bm25 = 0.8;
      } else {
        continue;
      }
    }

    // Phrase boost if folded query (or 2+ word bigram) appears verbatim
    const foldedBody = foldText(chunk.t);
    if (foldedQuery.length >= 6 && foldedBody.includes(foldedQuery)) {
      bm25 += 4.0;
    } else if (uniqueQ.length >= 2) {
      for (let i = 0; i < qTokens.length - 1; i++) {
        const bg = `${qTokens[i]} ${qTokens[i + 1]}`;
        if (bg.length >= 7 && foldedBody.includes(bg)) {
          bm25 += 1.25;
          break;
        }
      }
    }

    // Source priority: primary verbatim book pages beat supplementary notes slightly
    if (chunk.s === 1) bm25 *= 1.18;

    // Chapter hint boost
    if (hint.chapter && chunk.c === hint.chapter) {
      bm25 *= hint.explicit ? 1.85 : 1.22;
    }

    // Multi-term match reward
    if (uniqueQ.length >= 2 && matchedTerms >= 2) {
      bm25 *= 1 + 0.12 * Math.min(matchedTerms - 1, 4);
    }

    scored.push({ chunk, score: bm25, matchedTerms });
  }

  scored.sort((a, b) => b.score - a.score);

  // Deduplicate near-identical overlapping chunks while keeping diverse pages
  const picked = [];
  const seenKeys = new Set();
  for (const s of scored) {
    if (picked.length >= topK) break;
    const dedupeKey = s.chunk.s === 1 ? `b-${s.chunk.c}-${s.chunk.p}` : s.chunk.id;
    // Allow at most 2 chunks from same page if there are alternatives
    const pageCount = picked.filter(x => x.chunk.s === 1 && x.chunk.c === s.chunk.c && x.chunk.p === s.chunk.p).length;
    if (s.chunk.s === 1 && pageCount >= 2) continue;
    if (seenKeys.has(s.chunk.id)) continue;
    seenKeys.add(dedupeKey + '-' + pageCount);
    picked.push(s);
  }

  const maxScore = picked.length ? picked[0].score : 0;
  const matchedAcrossTop = new Set();
  let maxSingleChunkHits = 0;
  for (const p of picked) {
    let localHits = 0;
    for (const term of uniqueQ) {
      if (p.chunk.tf[term]) {
        matchedAcrossTop.add(term);
        localHits++;
      }
    }
    if (localHits > maxSingleChunkHits) maxSingleChunkHits = localHits;
  }
  const coverage = uniqueQ.length ? matchedAcrossTop.size / uniqueQ.length : 0;
  const oovCount = uniqueQ.filter(t => !(t in idfMap)).length;
  const oovRatio = uniqueQ.length ? oovCount / uniqueQ.length : 0;

  let confidence = 'none';
  if (picked.length > 0) {
    if (hint.explicit && picked.some(p => p.chunk.c === hint.chapter) && oovRatio < 0.7) {
      confidence = maxScore >= 4.0 ? 'high' : 'medium';
    } else if (oovCount >= 2 && oovRatio >= 0.32 && maxSingleChunkHits < 3) {
      // Strongly out-of-domain query (e.g., modern trivia, tech stack, cooking)
      confidence = 'none';
    } else if (uniqueQ.length >= 3 && maxSingleChunkHits < 2) {
      // Only a single isolated generic word matched anywhere
      confidence = 'none';
    } else if (uniqueQ.length >= 2 && coverage < 0.45) {
      confidence = 'none';
    } else if (maxScore >= 5.5 && coverage >= 0.5) {
      confidence = 'high';
    } else if (maxScore >= 3.2 && coverage >= 0.45) {
      confidence = 'medium';
    } else if (maxScore >= 2.5 && uniqueQ.length === 1 && matchedAcrossTop.size === 1) {
      confidence = 'medium';
    } else {
      confidence = 'none';
    }
  }

  return {
    results: picked.map(p => formatCitation(p.chunk, idx, p.score)),
    confidence,
    chapterHint: hint.chapter,
    coverage: Number(coverage.toFixed(2)),
    maxScore: Number(maxScore.toFixed(2)),
  };
}

function formatCitation(chunk, idx, score) {
  const chTitle = (idx.chapters && idx.chapters[String(chunk.c)]) || `Chapter ${chunk.c}`;
  const isBook = chunk.s === 1;
  const pageLabel = isBook
    ? (chunk.p != null ? `p. ${chunk.p}` : 'Book')
    : (chunk.pr ? `pp. ${chunk.pr} Notes` : 'Revision Notes');
  return {
    id: chunk.id,
    source: isBook ? 'book' : 'revision_notes',
    chapter: chunk.c,
    chapter_title: chTitle,
    book_page: chunk.p ?? null,
    book_page_range: chunk.pr ?? null,
    section: chunk.h || chTitle,
    citation_label: `[Ch. ${chunk.c}, ${pageLabel}]`,
    text: chunk.t,
    excerpt: chunk.t.length > 260 ? chunk.t.slice(0, 260).trim() + '…' : chunk.t,
    score: Number(score.toFixed(2)),
  };
}

export function buildGroundedSystemPrompt(results) {
  const contextBlocks = results
    .map((r, i) => `SOURCE ${i + 1} ${r.citation_label} — "${r.chapter_title}" (${r.section}, ${r.source === 'book' ? 'Verbatim Book Page' : 'Structured Revision Notes'}):\n${r.text}`)
    .join('\n\n---\n\n');

  return `You are the strictly grounded AI Tutor for the book "Strategic Lessons from Mahābhārata" (Chapters 1–15, ADM Platform).

STRICT ANTI-HALLUCINATION RULES (MANDATORY):
1. Answer ONLY using facts explicitly stated in the RETRIEVED SOURCES below. Do NOT bring in outside facts, other Mahābhārata retellings, or unverified claims.
2. Every factual point MUST cite its exact source tag copied verbatim from the source headers, e.g. [Ch. 7, p. 84] or [Ch. 4, pp. 43-47 Notes]. NEVER invent a chapter or page number not listed below.
3. If the retrieved sources do NOT actually answer the question (for example, unrelated modern topics or absent details), reply honestly: "That topic or detail is not covered in Strategic Lessons from Mahābhārata (Chapters 1–15)." Never guess, speculate, or pull outside facts.
4. Keep formatting crisp and structured: clear short headings, bullet points, exact Sanskrit terms/ślokas only as they appear in the sources, and a concise takeaway.
5. Complete your answer cleanly without cutting off mid-sentence.

RETRIEVED SOURCES:
${contextBlocks}`;
}

export function validateCitations(answerText, results) {
  const allowedLabels = new Set(results.map(r => r.citation_label.toLowerCase()));
  const allowedChPages = new Set(
    results.map(r => `${r.chapter}:${r.book_page ?? 'notes'}`)
  );
  const found = [];
  const invalid = [];

  const cleaned = String(answerText || '').replace(/\[Ch\.\s*(\d+),\s*([^\]]+)\]/gi, (match, chNum, rest) => {
    const ch = parseInt(chNum, 10);
    const norm = match.toLowerCase().replace(/\s+/g, ' ');
    const pageMatch = rest.match(/p\.\s*(\d+)/i);
    const pageKey = pageMatch ? `${ch}:${parseInt(pageMatch[1], 10)}` : `${ch}:notes`;
    if (allowedLabels.has(norm) || allowedChPages.has(pageKey)) {
      if (!found.includes(match)) found.push(match);
      return match;
    }
    // Check if at least chapter matches one retrieved source without page invention
    invalid.push(match);
    return '';
  });

  return {
    text: cleaned.replace(/[ \t]{2,}/g, ' ').replace(/\s+\./g, '.').trim(),
    verifiedCitations: found,
    invalidCitationsRemoved: invalid,
  };
}

export function buildExtractiveFallback(query, retrieval) {
  const { results, confidence } = retrieval;
  if (!results.length || confidence === 'none') {
    return {
      text: `I could not find passages directly answering **"${String(query).trim()}"** in *Strategic Lessons from Mahābhārata* (Chapters 1–15).\n\nTo avoid hallucinating outside the textbook, I only answer from verified book excerpts. Try asking about a specific chapter, character, śloka, or theme such as:\n- Chapter 1: *pañcama-veda*, Itihāsa vs. myth, the two trees\n- Chapter 4: *Vyādha Gītā*, the ascetic and the crane, Dharmavyādha\n- Chapter 7: *Pratijñā*, Bhīṣma's and Gāndhārī's vows, Śrī Kṛṣṇa's archetype\n- Chapter 8: Karṇa's teachers, curses, charity, and loyalty\n- Chapter 13: *Yājñasenī*, *pañca-kanyā*, Draupadī's management, and *vipatti-dhairya*\n- Chapter 14–15: *Mahāprasthānika Parva*, Yudhiṣṭhira and the dog, wealth & *puruṣārthas*, and *Bhārata Sāvitrī*`,
      grounded: false,
    };
  }

  const lines = [
    `### Verified Excerpts from *Strategic Lessons from Mahābhārata*`,
    `*(Extractive RAG mode — compiled directly from the book without speculation)*`,
    '',
  ];
  for (const r of results.slice(0, 4)) {
    const snippet = r.text.replace(/\s+/g, ' ').trim().slice(0, 420);
    lines.push(`**${r.chapter_title}** — *${r.section}* ${r.citation_label}`);
    lines.push(`> ${snippet}${r.text.length > 420 ? '…' : ''}`);
    lines.push('');
  }
  return {
    text: lines.join('\n').trim(),
    grounded: true,
  };
}
