import {
  retrieve,
  buildGroundedSystemPrompt,
  validateCitations,
  buildExtractiveFallback,
} from './retriever.js';

const GEMINI_MODELS = [
  'gemini-3.1-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3.5-flash-lite',
  'gemini-3-flash-preview',
];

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

async function callGemini({ keys, systemPrompt, safeHistory, message }) {
  for (const key of keys) {
    for (const model of GEMINI_MODELS) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 18000);
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemPrompt }] },
              contents: [
                ...safeHistory.map(h => ({
                  role: h.role === 'assistant' ? 'model' : h.role,
                  parts: [{ text: h.parts }],
                })),
                { role: 'user', parts: [{ text: message }] },
              ],
              generationConfig: {
                temperature: 0.15,
                maxOutputTokens: 1024,
              },
            }),
          }
        );
        clearTimeout(timer);
        if (!res.ok) {
          const errSnippet = (await res.text().catch(() => '')).slice(0, 160);
          console.warn(`[RAG] Gemini ${model} HTTP ${res.status}: ${errSnippet}`);
          continue;
        }
        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text && text.trim()) {
          return { text: text.trim(), provider: `gemini:${model}` };
        }
      } catch (err) {
        console.warn(`[RAG] Gemini ${model} error:`, err?.message || err);
      }
    }
  }
  return null;
}

async function callOpenAI({ apiKey, systemPrompt, safeHistory, message }) {
  for (const model of ['gpt-4.1-mini', 'gpt-4o-mini']) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 18000);
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model,
          temperature: 0.15,
          max_tokens: 1024,
          messages: [
            { role: 'system', content: systemPrompt },
            ...safeHistory.map(h => ({
              role: h.role === 'model' ? 'assistant' : 'user',
              content: h.parts,
            })),
            { role: 'user', content: message },
          ],
        }),
      });
      clearTimeout(timer);
      if (!res.ok) {
        const errSnippet = (await res.text().catch(() => '')).slice(0, 160);
        console.warn(`[RAG] OpenAI ${model} HTTP ${res.status}: ${errSnippet}`);
        continue;
      }
      const data = await res.json();
      const text = data?.choices?.[0]?.message?.content;
      if (text && text.trim()) {
        return { text: text.trim(), provider: `openai:${model}` };
      }
    } catch (err) {
      console.warn(`[RAG] OpenAI ${model} error:`, err?.message || err);
    }
  }
  return null;
}

export async function runRagChat({ message, history = [], currentChapter = null }) {
  const cleanMsg = String(message || '').trim();
  const safeHistory = (Array.isArray(history) ? history.slice(-8) : []).filter(
    h =>
      h &&
      (h.role === 'user' || h.role === 'model' || h.role === 'assistant') &&
      typeof h.parts === 'string' &&
      h.parts.length > 0 &&
      h.parts.length < 1500
  );

  // Step 1: Retrieve authoritative passages from the indexed book & revision notes
  const retrieval = retrieve(cleanMsg, { topK: 6, currentChapter });

  // Step 2: Confidence gate — refuse out-of-scope queries instead of hallucinating
  if (retrieval.confidence === 'none' || retrieval.results.length === 0) {
    const abstention = buildExtractiveFallback(cleanMsg, retrieval);
    return {
      text: abstention.text,
      grounded: false,
      confidence: 'none',
      mode: 'abstention',
      provider: 'rag-guard',
      coverage: retrieval.coverage,
      citations: [],
      verifiedCitations: [],
      invalidCitationsRemoved: [],
    };
  }

  // Step 3: Build strictly grounded prompt and invoke configured LLM providers
  const systemPrompt = buildGroundedSystemPrompt(retrieval.results);
  const geminiKeys = getGeminiKeys();
  let llmResult = null;

  if (geminiKeys.length > 0) {
    llmResult = await callGemini({ keys: geminiKeys, systemPrompt, safeHistory, message: cleanMsg });
  }
  if (!llmResult && process.env.OPENAI_API_KEY) {
    llmResult = await callOpenAI({
      apiKey: process.env.OPENAI_API_KEY.trim(),
      systemPrompt,
      safeHistory,
      message: cleanMsg,
    });
  }

  const publicCitations = retrieval.results.map(r => ({
    id: r.id,
    source: r.source,
    chapter: r.chapter,
    chapter_title: r.chapter_title,
    book_page: r.book_page,
    book_page_range: r.book_page_range,
    section: r.section,
    citation_label: r.citation_label,
    excerpt: r.excerpt,
    score: r.score,
  }));

  // Step 4: Citation validation on LLM output, or deterministic extractive RAG fallback
  if (llmResult) {
    const validated = validateCitations(llmResult.text, retrieval.results);
    return {
      text: validated.text,
      grounded: true,
      confidence: retrieval.confidence,
      mode: 'rag-llm',
      provider: llmResult.provider,
      coverage: retrieval.coverage,
      citations: publicCitations,
      verifiedCitations: validated.verifiedCitations,
      invalidCitationsRemoved: validated.invalidCitationsRemoved,
    };
  }

  const fallback = buildExtractiveFallback(cleanMsg, retrieval);
  return {
    text: fallback.text,
    grounded: fallback.grounded,
    confidence: retrieval.confidence,
    mode: 'rag-extractive',
    provider: 'local-bm25-rag',
    coverage: retrieval.coverage,
    citations: publicCitations,
    verifiedCitations: publicCitations.slice(0, 4).map(c => c.citation_label),
    invalidCitationsRemoved: [],
  };
}
